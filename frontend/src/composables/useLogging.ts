/**
 * Vue Composable for Logging
 * 
 * Provides easy-to-use logging functionality within Vue components
 * with automatic context tracking and component-specific features
 */

import { inject, getCurrentInstance, onMounted, onUnmounted, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { logger, Logger, type LogMetadata } from '@/services/logger';

export interface UseLoggingOptions {
  componentName?: string;
  trackLifecycle?: boolean;
  trackProps?: boolean;
  trackRouteChanges?: boolean;
  autoContext?: boolean;
}

export interface ComponentLogger extends Logger {
  // Component-specific logging methods
  logComponentEvent(event: string, metadata?: LogMetadata): void;
  logComponentError(error: Error, context?: string, metadata?: LogMetadata): void;
  logUserInteraction(interaction: string, element?: string, metadata?: LogMetadata): void;
  logApiCall(method: string, url: string, status: number, duration: number, metadata?: LogMetadata): void;
  
  // Performance logging
  measureComponent<T>(label: string, fn: () => T): T;
  measureComponentAsync<T>(label: string, fn: () => Promise<T>): Promise<T>;
  
  // State tracking
  trackReactiveState<T>(ref: Ref<T>, label: string): void;
}

/**
 * Main logging composable
 */
export function useLogging(options: UseLoggingOptions = {}): ComponentLogger {
  const instance = getCurrentInstance();
  const route = useRoute();
  
  // Try to inject logger from plugin, fallback to default
  const injectedLogger = inject<Logger>('logger', logger);
  
  // Get component name
  const componentName = options.componentName 
    || instance?.type?.name 
    || instance?.type?.__name 
    || 'UnknownComponent';

  // Create child logger with component context
  const componentLogger = injectedLogger.child({
    component: componentName,
    route: route.path,
  });

  // Enhanced logger with component-specific methods
  const enhancedLogger = Object.assign(componentLogger, {
    logComponentEvent(event: string, metadata: LogMetadata = {}) {
      componentLogger.info(`Component event: ${event}`, {
        event,
        component: componentName,
        route: route.path,
        ...metadata,
      });
      
      componentLogger.addBreadcrumb('user', `${componentName}: ${event}`, 'info', {
        component: componentName,
        event,
        ...metadata,
      });
    },

    logComponentError(error: Error, context = 'Unknown', metadata: LogMetadata = {}) {
      componentLogger.error(`Component error in ${componentName}`, {
        context,
        component: componentName,
        route: route.path,
        ...metadata,
      }, error);
    },

    logUserInteraction(interaction: string, element?: string, metadata: LogMetadata = {}) {
      // const message = element ? `User ${interaction} on ${element}` : `User ${interaction}`; // Reserved for future use
      
      componentLogger.logUserAction(interaction, element, {
        component: componentName,
        route: route.path,
        ...metadata,
      });
    },

    logApiCall(method: string, url: string, status: number, duration: number, metadata: LogMetadata = {}) {
      componentLogger.logApiCall(method, url, status, duration, {
        component: componentName,
        route: route.path,
        ...metadata,
      });
    },

    measureComponent<T>(label: string, fn: () => T): T {
      const startTime = performance.now();
      try {
        const result = fn();
        const duration = performance.now() - startTime;
        componentLogger.debug(`${componentName} - ${label}`, { 
          duration, 
          component: componentName,
          measurementType: 'sync',
        });
        return result;
      } catch (error) {
        const duration = performance.now() - startTime;
        componentLogger.error(`${componentName} - ${label} failed`, { 
          duration, 
          component: componentName,
          measurementType: 'sync',
        }, error as Error);
        throw error;
      }
    },

    async measureComponentAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
      const startTime = performance.now();
      try {
        const result = await fn();
        const duration = performance.now() - startTime;
        componentLogger.debug(`${componentName} - ${label}`, { 
          duration, 
          component: componentName,
          measurementType: 'async',
        });
        return result;
      } catch (error) {
        const duration = performance.now() - startTime;
        componentLogger.error(`${componentName} - ${label} failed`, { 
          duration, 
          component: componentName,
          measurementType: 'async',
        }, error as Error);
        throw error;
      }
    },

    trackReactiveState<T>(ref: Ref<T>, label: string) {
      watch(ref, (newValue, oldValue) => {
        componentLogger.debug(`State change: ${label}`, {
          component: componentName,
          label,
          newValue: typeof newValue === 'object' ? '[Object]' : newValue,
          oldValue: typeof oldValue === 'object' ? '[Object]' : oldValue,
          stateType: typeof newValue,
        });
      }, { deep: true });
    },
  });

  // Track component lifecycle if enabled
  if (options.trackLifecycle !== false) {
    onMounted(() => {
      enhancedLogger.debug(`Component mounted: ${componentName}`);
      enhancedLogger.addBreadcrumb('system', `${componentName} mounted`, 'debug');
    });

    onUnmounted(() => {
      enhancedLogger.debug(`Component unmounted: ${componentName}`);
      enhancedLogger.addBreadcrumb('system', `${componentName} unmounted`, 'debug');
    });
  }

  // Track route changes if enabled
  if (options.trackRouteChanges !== false) {
    watch(() => route.path, (newPath, oldPath) => {
      if (oldPath && newPath !== oldPath) {
        enhancedLogger.updateContext('route', newPath);
        enhancedLogger.debug(`Route changed in ${componentName}`, {
          from: oldPath,
          to: newPath,
          component: componentName,
        });
      }
    });
  }

  // Auto-update context if enabled
  if (options.autoContext !== false) {
    watch(() => route.path, (newPath) => {
      enhancedLogger.updateContext('route', newPath);
    }, { immediate: true });
  }

  return enhancedLogger;
}

/**
 * Composable for error boundary functionality
 */
export function useErrorLogging() {
  const componentLogger = useLogging({ componentName: 'ErrorBoundary' });

  const logError = (error: Error, errorInfo?: any) => {
    componentLogger.logComponentError(error, 'ErrorBoundary', {
      errorInfo,
      timestamp: new Date().toISOString(),
    });
  };

  const logWarning = (warning: string, context?: any) => {
    componentLogger.warn(`Error boundary warning: ${warning}`, {
      context,
      component: 'ErrorBoundary',
    });
  };

  return {
    logError,
    logWarning,
  };
}

/**
 * Composable for performance monitoring
 */
export function usePerformanceLogging() {
  const componentLogger = useLogging({ componentName: 'Performance' });

  const measureRender = (componentName: string) => {
    const startTime = performance.now();
    
    onMounted(() => {
      const renderTime = performance.now() - startTime;
      componentLogger.info(`Component render time: ${componentName}`, {
        renderTime,
        component: componentName,
        metric: 'render_time',
      });
    });
  };

  const measureAsyncOperation = async <T>(
    operationName: string,
    operation: () => Promise<T>,
    metadata?: LogMetadata
  ): Promise<T> => {
    return componentLogger.timeAsync(operationName, operation, metadata);
  };

  const trackMemoryUsage = (label: string) => {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      componentLogger.debug(`Memory usage: ${label}`, {
        usedJSHeapSize: memory.usedJSHeapSize,
        totalJSHeapSize: memory.totalJSHeapSize,
        jsHeapSizeLimit: memory.jsHeapSizeLimit,
        label,
        metric: 'memory_usage',
      });
    }
  };

  return {
    measureRender,
    measureAsyncOperation,
    trackMemoryUsage,
  };
}

/**
 * Composable for user interaction logging
 */
export function useUserInteractionLogging() {
  const componentLogger = useLogging({ componentName: 'UserInteraction' });

  const logClick = (element: string, metadata?: LogMetadata) => {
    componentLogger.logUserInteraction('click', element, metadata);
  };

  const logFormSubmit = (formName: string, metadata?: LogMetadata) => {
    componentLogger.logUserInteraction('form_submit', formName, metadata);
  };

  const logFormInput = (fieldName: string, metadata?: LogMetadata) => {
    componentLogger.logUserInteraction('form_input', fieldName, metadata);
  };

  const logNavigation = (destination: string, metadata?: LogMetadata) => {
    componentLogger.logUserInteraction('navigate', destination, metadata);
  };

  const logSearch = (query: string, metadata?: LogMetadata) => {
    componentLogger.logUserInteraction('search', undefined, {
      query: query.length > 100 ? query.substring(0, 100) + '...' : query,
      queryLength: query.length,
      ...metadata,
    });
  };

  return {
    logClick,
    logFormSubmit,
    logFormInput,
    logNavigation,
    logSearch,
  };
}
