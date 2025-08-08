/**
 * Vue.js Logger Plugin
 * 
 * Integrates the logging system with Vue.js application
 * - Provides global logger access via app.config.globalProperties
 * - Automatically tracks Vue component context
 * - Hooks into Vue's error handling system
 * - Tracks route changes and component lifecycle
 */

import type { App } from 'vue';
import type { Router } from 'vue-router';
import { logger, Logger, type LoggerConfig } from '@/services/logger';

declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $logger: Logger;
  }
}

export interface LoggerPluginOptions extends Partial<LoggerConfig> {
  router?: Router;
  trackRouteChanges?: boolean;
  trackComponentLifecycle?: boolean;
  enableVueDevtools?: boolean;
}

export const LoggerPlugin = {
  install(app: App, options: LoggerPluginOptions = {}) {
    // Configure the logger with provided options
    const loggerInstance = new Logger(options);

    // Set initial context
    loggerInstance.setContext({
      // framework: 'Vue.js', // Removed - not part of LogContext interface
      version: app.version,
    });

    // Make logger available globally
    app.config.globalProperties.$logger = loggerInstance;
    app.provide('logger', loggerInstance);

    // Hook into Vue's global error handler
    const originalErrorHandler = app.config.errorHandler;
    app.config.errorHandler = (err: any, instance: any, info: string) => {
      // Get component context
      const componentName = instance?.$options?.name || instance?.$options?.__name || 'Unknown';
      const route = instance?.$route?.path || 'Unknown';

      loggerInstance.error('Vue error caught', {
        component: componentName,
        route,
        errorInfo: info,
        vueVersion: app.version,
      }, err);

      // Call original error handler if it exists
      if (originalErrorHandler) {
        originalErrorHandler(err, instance, info);
      }
    };

    // Track route changes if router is provided
    if (options.router && options.trackRouteChanges !== false) {
      let previousRoute: string | null = null;

      options.router.beforeEach((to, from) => {
        const fromPath = from.path || '/';
        const toPath = to.path;

        // Update logger context with current route
        loggerInstance.updateContext('route', toPath);
        
        // Log navigation
        if (previousRoute !== null && fromPath !== toPath) {
          loggerInstance.logNavigation(fromPath, toPath, {
            routeName: to.name?.toString(),
            params: to.params,
            query: to.query,
          });
        }
        
        previousRoute = toPath;
      });
    }

    // Track component lifecycle if enabled
    if (options.trackComponentLifecycle) {
      app.mixin({
        beforeCreate() {
          const componentName = this.$options.name || this.$options.__name;
          if (componentName) {
            loggerInstance.debug(`Component lifecycle: ${componentName} created`);
          }
        },
        beforeUnmount() {
          const componentName = this.$options.name || this.$options.__name;
          if (componentName) {
            loggerInstance.debug(`Component lifecycle: ${componentName} destroyed`);
          }
        },
      });
    }

    // Hook into performance observer if available
    if (options.enablePerformance && 'PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry) => {
            if (entry.entryType === 'navigation') {
              loggerInstance.info('Page load performance', {
                loadTime: (entry as any).loadEventEnd - (entry as any).loadEventStart,
                domContentLoaded: (entry as any).domContentLoadedEventEnd - (entry as any).domContentLoadedEventStart,
                firstPaint: (entry as any).responseEnd - (entry as any).requestStart,
                entryType: entry.entryType,
              });
            } else if (entry.entryType === 'measure') {
              loggerInstance.debug('Performance measure', {
                name: entry.name,
                duration: entry.duration,
                startTime: entry.startTime,
              });
            }
          });
        });

        observer.observe({ entryTypes: ['navigation', 'measure'] });
      } catch (e) {
        // Performance observer not supported or failed to initialize
        loggerInstance.debug('Performance observer not available');
      }
    }

    // Add Vue devtools integration if enabled
    if (options.enableVueDevtools && import.meta.env.DEV) {
      app.config.globalProperties.$logger.debug('Vue Logger Plugin initialized', {
        options: {
          level: options.level,
          enableConsole: options.enableConsole,
          enableRemote: options.enableRemote,
          enableBreadcrumbs: options.enableBreadcrumbs,
          trackRouteChanges: options.trackRouteChanges,
          trackComponentLifecycle: options.trackComponentLifecycle,
        },
      });
    }
  },
};

// Composable for use in setup() functions
export function useLogger(): Logger {
  return logger;
}

// Helper function to create component-scoped logger
export function useComponentLogger(componentName: string): Logger {
  return logger.child({ component: componentName });
}
