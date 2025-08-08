import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import routes from './router';

import './assets/main.css';

// Import logging system
import { LoggerPlugin } from '@/plugins/logger';
import { getLoggingConfig, loggingFeatures } from '@/config/logging';
import { Logger } from '@/services/logger';

// Import cache system
import { initializeCacheSystem } from '@/services/cache';

const app = createApp(App);

// Pinia store
const pinia = createPinia();
app.use(pinia);

// Vue Router
const router = createRouter({
  history: createWebHistory(),
  routes,
});
app.use(router);

// Configure and install logging plugin
const loggingConfig = getLoggingConfig();
const globalLogger = new Logger(loggingConfig);

app.use(LoggerPlugin, {
  ...loggingConfig,
  router,
  trackRouteChanges: loggingFeatures.enableRouteTracking,
  trackComponentLifecycle: loggingFeatures.enableComponentLifecycle,
  enableVueDevtools: import.meta.env.DEV,
});

// Enhanced global error handler with better context capture
app.config.errorHandler = (err, instance, info) => {
  // The LoggerPlugin already handles basic logging, but we enhance it here
  // with additional context and error recovery strategies
  
  try {
    const errorContext = {
      errorType: (err as any)?.name || 'Unknown',
      errorMessage: (err as any)?.message || 'No message',
      componentName: instance?.$options?.name || instance?.$options?.__name || 'Unknown',
      componentInfo: info,
      route: (instance as any)?.$route?.path || 'Unknown',
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      stack: (err as any)?.stack,
      // Add performance context if available
      memory: (performance as any)?.memory ? {
        usedJSHeapSize: (performance as any).memory.usedJSHeapSize,
        totalJSHeapSize: (performance as any).memory.totalJSHeapSize,
      } : undefined,
    };

    // Log with enhanced context using our logging system
    globalLogger.error('Global Vue error caught', errorContext, err as Error);
    
    // Also log to console in development for immediate visibility
    if (import.meta.env.DEV) {
      console.group(`🚨 Global Error Handler - ${errorContext.errorType}`);
      console.error('Error:', err);
      console.log('Context:', errorContext);
      console.log('Component Instance:', instance);
      console.groupEnd();
    }

    // Store error in session storage for debugging
    if (import.meta.env.DEV) {
      const recentErrors = JSON.parse(sessionStorage.getItem('app_errors') || '[]');
      recentErrors.push({
        ...errorContext,
        stack: (err as any)?.stack,
      });
      // Keep only last 10 errors
      if (recentErrors.length > 10) {
        recentErrors.shift();
      }
      sessionStorage.setItem('app_errors', JSON.stringify(recentErrors));
    }

    // Error recovery strategies
    if ((err as any)?.name === 'ChunkLoadError' || (err as any)?.message?.includes('Loading chunk')) {
      // Handle chunk loading errors (common in SPAs)
      globalLogger.warn('Chunk loading error detected', { errorType: 'ChunkLoadError', recovery: 'Consider implementing chunk retry logic' });
    } else if ((err as any)?.name === 'NetworkError') {
      // Handle network errors
      globalLogger.warn('Network error detected', { errorType: 'NetworkError', recovery: 'Consider implementing offline fallback' });
    }

  } catch (handlerError) {
    // Fallback if our enhanced error handler fails
    globalLogger.fatal('Error handler failed', { originalError: (err as any)?.message, handlerError: (handlerError as any)?.message }, handlerError as Error);
    // Also log to console as absolute fallback
    console.error('Error handler failed:', handlerError);
    console.error('Original error:', err);
  }

  // Final fallback logging
  if (import.meta.env.DEV) {
    console.error('Global error (fallback):', err, info);
  }
};

// Initialize cache system
initializeCacheSystem().catch(error => {
  globalLogger.error('Failed to initialize cache system', { component: 'CacheSystem', phase: 'initialization' }, error);
  if (import.meta.env.DEV) {
    console.error('Failed to initialize cache system:', error);
  }
});

// Mount app
app.mount('#app');
