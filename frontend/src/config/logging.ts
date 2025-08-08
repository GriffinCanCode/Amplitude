/**
 * Logging Configuration for Different Environments
 * 
 * Provides environment-specific logging configurations
 * following 2025 best practices for frontend logging
 */

import type { LoggerConfig } from '@/services/logger';

// Base configuration
const baseConfig: Partial<LoggerConfig> = {
  version: '1.0.0',
  maxBreadcrumbs: 50,
  sampleRate: 1.0,
};

// Development configuration
export const developmentConfig: Partial<LoggerConfig> = {
  ...baseConfig,
  level: 'debug',
  enableConsole: true,
  enableRemote: false,
  enableBreadcrumbs: true,
  enablePerformance: true,
  environment: 'development',
  sampleRate: 1.0, // Log everything in development
};

// Production configuration
export const productionConfig: Partial<LoggerConfig> = {
  ...baseConfig,
  level: 'warn',
  enableConsole: false, // Disable console logs in production
  enableRemote: true,
  enableBreadcrumbs: true,
  enablePerformance: true,
  environment: 'production',
  sampleRate: 0.1, // Sample 10% of logs in production
  remoteEndpoint: '/api/logs', // Your logging endpoint
  // apiKey: process.env.VITE_LOGGING_API_KEY, // Set via environment variable
};

// Test configuration
export const testConfig: Partial<LoggerConfig> = {
  ...baseConfig,
  level: 'error',
  enableConsole: false,
  enableRemote: false,
  enableBreadcrumbs: false,
  enablePerformance: false,
  environment: 'test',
  sampleRate: 1.0,
};

// Get configuration based on environment
export function getLoggingConfig(): Partial<LoggerConfig> {
  const env = import.meta.env.MODE;
  
  switch (env) {
    case 'development':
      return developmentConfig;
    case 'production':
      return productionConfig;
    case 'test':
      return testConfig;
    default:
      return developmentConfig;
  }
}

// Feature flags for logging
export const loggingFeatures = {
  enableApiLogging: true,
  enableUserActionTracking: true,
  enablePerformanceMonitoring: true,
  enableErrorBoundary: true,
  enableRouteTracking: true,
  enableComponentLifecycle: import.meta.env.DEV,
  enableMemoryMonitoring: import.meta.env.DEV,
  enableNetworkMonitoring: true,
};
