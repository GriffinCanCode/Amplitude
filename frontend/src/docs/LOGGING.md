# Frontend Logging Guide

## Overview

The Amplitude frontend uses a comprehensive, production-ready logging system designed for modern web applications. Our logging strategy follows 2025 best practices and provides structured, contextual logging with performance monitoring, error tracking, and user interaction analytics.

## Features

### 🚀 **Modern Architecture**
- **Structured JSON logging** with consistent metadata
- **Component-scoped loggers** with automatic context
- **Performance monitoring** integration
- **User interaction tracking**
- **Breadcrumb trail** for debugging
- **Error boundary integration**

### 📊 **Multi-Level Logging**
- `trace` - Detailed execution flow
- `debug` - Development debugging information
- `info` - General application information
- `warn` - Warning conditions
- `error` - Error conditions requiring attention
- `fatal` - Critical errors causing failures

### 🔍 **Context Awareness**
- **Route tracking** - Current page/route context
- **Component context** - Which component generated the log
- **User session** - Session and user identification
- **Performance metrics** - Memory usage and timing
- **Error correlation** - Link related errors and events

## Quick Start

### Basic Component Logging

```vue
<template>
  <div>
    <button @click="handleClick">Click me</button>
  </div>
</template>

<script setup lang="ts">
import { useLogging, useUserInteractionLogging } from '@/composables/useLogging';

// Setup component logger
const componentLogger = useLogging({ 
  componentName: 'MyComponent',
  trackLifecycle: true 
});

const userInteractionLogger = useUserInteractionLogging();

const handleClick = () => {
  // Log user interaction
  userInteractionLogger.logClick('my-button', { 
    buttonType: 'primary',
    context: 'header' 
  });
  
  // Log component event
  componentLogger.logComponentEvent('button-clicked', {
    timestamp: Date.now(),
    userAction: true,
  });
};
</script>
```

### Error Handling

```typescript
// Component error handling
const handleApiCall = async () => {
  try {
    const result = await apiService.getData();
    componentLogger.info('API call successful', { 
      resultCount: result.length 
    });
  } catch (error) {
    // Automatic error logging with context
    componentLogger.logComponentError(
      error as Error, 
      'Failed to load data',
      { 
        operation: 'data-fetch',
        retryable: true 
      }
    );
  }
};
```

### Performance Monitoring

```typescript
import { usePerformanceLogging } from '@/composables/useLogging';

const performanceLogger = usePerformanceLogging();

// Measure async operations
const result = await performanceLogger.measureAsyncOperation(
  'heavy-computation',
  async () => {
    // Your async operation
    return await processLargeDataset();
  },
  { dataSize: dataset.length }
);

// Measure sync operations
const syncResult = componentLogger.measureComponent('sync-operation', () => {
  // Your synchronous operation
  return processData();
});
```

## Logging Composables

### `useLogging(options)`

The main logging composable for components.

```typescript
interface UseLoggingOptions {
  componentName?: string;
  trackLifecycle?: boolean;
  trackProps?: boolean;
  autoContext?: boolean;
}

const componentLogger = useLogging({
  componentName: 'MyComponent', // Auto-detected if not provided
  trackLifecycle: true,         // Log mount/unmount events
  trackProps: true,             // Track prop changes
  autoContext: true,            // Automatically add route context
});
```

**Available Methods:**
- `trace(message, metadata?)` - Trace level logging
- `debug(message, metadata?)` - Debug level logging
- `info(message, metadata?)` - Info level logging
- `warn(message, metadata?)` - Warning level logging
- `error(message, metadata?, error?)` - Error level logging
- `logComponentEvent(event, metadata?)` - Component-specific events
- `logComponentError(error, context, metadata?)` - Component errors
- `measureComponent(name, fn, metadata?)` - Performance measurement
- `trackReactiveState(ref, name)` - Track reactive state changes

### `useUserInteractionLogging()`

Specialized logging for user interactions.

```typescript
const userLogger = useUserInteractionLogging();

// Log different interaction types
userLogger.logClick('button-id', { buttonType: 'submit' });
userLogger.logFormSubmit('contact-form', { formData: sanitizedData });
userLogger.logNavigation('/new-page', { navigationType: 'menu-click' });
userLogger.logSearch('query text', { searchType: 'global' });
userLogger.logPageView('/current-page', { referrer: document.referrer });
```

### `usePerformanceLogging()`

Performance and timing measurements.

```typescript
const perfLogger = usePerformanceLogging();

// Async operation measurement
await perfLogger.measureAsyncOperation('api-call', asyncFn, metadata);

// Memory usage tracking
perfLogger.trackMemoryUsage('after-large-operation');

// Custom performance metrics
perfLogger.logPerformanceMetric('custom-metric', value, metadata);
```

### `useErrorLogging()`

Enhanced error logging and reporting.

```typescript
const errorLogger = useErrorLogging();

// Log errors with automatic context
errorLogger.logError(error, 'operation-context', metadata);

// Log and report errors
errorLogger.logAndReportError(error, 'critical-operation', metadata);

// Create error reports
const report = errorLogger.createErrorReport(error, context);
```

## Error Boundaries

Use the `ErrorBoundary` component to catch and log component errors:

```vue
<template>
  <ErrorBoundary 
    :show-details="isDev"
    @error="handleError"
    @retry="handleRetry"
  >
    <MyComponent />
  </ErrorBoundary>
</template>

<script setup lang="ts">
import ErrorBoundary from '@/components/ErrorBoundary.vue';

const handleError = (error: Error, errorInfo: any) => {
  // Additional error handling logic
  console.log('Component error caught:', error);
};

const handleRetry = () => {
  // Handle retry logic
  location.reload();
};
</script>
```

## Configuration

### Environment-Based Configuration

The logging system automatically configures itself based on the environment:

```typescript
// Development
{
  level: 'debug',
  enableConsole: true,
  enableRemote: false,
  enableBreadcrumbs: true,
  enablePerformance: true,
  sampleRate: 1.0, // Log everything
}

// Production
{
  level: 'warn',
  enableConsole: false,
  enableRemote: true,
  enableBreadcrumbs: true,
  enablePerformance: true,
  sampleRate: 0.1, // Sample 10%
}
```

### Feature Flags

Control logging features via configuration:

```typescript
// frontend/src/config/logging.ts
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
```

## Log Structure

### Standard Log Entry

```json
{
  "level": "info",
  "timestamp": "2025-01-07T12:34:56.789Z",
  "message": "User clicked button",
  "context": {
    "component": "HeaderComponent",
    "route": "/dashboard",
    "userId": "user_123",
    "sessionId": "session_abc",
    "environment": "development"
  },
  "metadata": {
    "buttonId": "submit-btn",
    "buttonType": "primary",
    "userAction": true
  },
  "breadcrumbs": [
    {
      "timestamp": "2025-01-07T12:34:55.000Z",
      "category": "navigation",
      "message": "Navigate to /dashboard",
      "level": "info"
    }
  ]
}
```

### Error Log Entry

```json
{
  "level": "error",
  "timestamp": "2025-01-07T12:34:56.789Z",
  "message": "API request failed",
  "context": {
    "component": "DataTable",
    "route": "/users",
    "operation": "fetch-users"
  },
  "error": {
    "name": "NetworkError",
    "message": "Failed to fetch",
    "stack": "NetworkError: Failed to fetch\n    at fetch..."
  },
  "metadata": {
    "url": "/api/users",
    "method": "GET",
    "retryAttempt": 1
  }
}
```

## Best Practices

### ✅ Do

```typescript
// Use structured logging with context
componentLogger.info('User registration completed', {
  userId: 'user_123',
  registrationMethod: 'email',
  duration: 1250,
  validationSteps: 3
});

// Use appropriate log levels
componentLogger.debug('Detailed state change', { oldState, newState });
componentLogger.info('Normal operation completed');
componentLogger.warn('Recoverable error occurred');
componentLogger.error('Serious error needs attention');

// Include meaningful metadata
componentLogger.logComponentEvent('form-submitted', {
  formId: 'contact-form',
  fieldCount: 5,
  validationErrors: 0,
  submissionTime: Date.now()
});

// Use performance logging for slow operations
const result = await performanceLogger.measureAsyncOperation(
  'data-processing',
  () => processLargeDataset(data),
  { dataSize: data.length, algorithm: 'v2' }
);
```

### ❌ Don't

```typescript
// Don't use console.log directly
console.log('User logged in'); // ❌

// Don't log without context
componentLogger.info('Operation completed'); // ❌ What operation?

// Don't log sensitive data
componentLogger.info('User data', { 
  password: 'secret123' // ❌ Will be redacted but avoid
});

// Don't use string concatenation
componentLogger.info('User ' + userId + ' performed action'); // ❌

// Don't ignore errors
try {
  await riskyOperation();
} catch (error) {
  // ❌ Silent failure
}
```

## API Integration

The logging system automatically integrates with API calls:

```typescript
// API calls are automatically logged with timing and metadata
const result = await apiService.getData();
// Logs: "API GET /api/data - 200 (245ms)"

// Manual API logging for custom implementations
import { fetchWithLogging } from '@/utils/api-logger';

const response = await fetchWithLogging('/api/custom', {
  method: 'POST',
  body: JSON.stringify(data),
  metadata: { operation: 'custom-sync' }
});
```

## Debugging

### Development Tools

In development mode, additional debugging features are available:

```typescript
// Access recent errors
const recentErrors = JSON.parse(
  sessionStorage.getItem('app_errors') || '[]'
);

// View breadcrumbs
const breadcrumbs = componentLogger.getBreadcrumbs();

// Clear breadcrumbs
componentLogger.clearBreadcrumbs();
```

### Console Output

Development logs are formatted with colors and grouping:

```
🟦 [INFO] 12:34:56 [MyComponent] User action completed
├── Metadata: { action: "submit", formId: "contact" }
├── Context: { route: "/contact", userId: "user_123" }
└── Breadcrumbs: 3 recent actions
```

## Performance Considerations

### Log Levels in Production
- Use `warn` or `error` level in production
- `debug` and `trace` have performance overhead
- Sampling reduces log volume (10% by default)

### Memory Management
- Breadcrumbs are automatically limited (50 max)
- Old logs are automatically cleaned up
- Performance data is collected efficiently

### Network Usage
- Remote logging is batched and throttled
- Failed remote logs don't block the application
- Automatic retry with exponential backoff

## Integration with Backend

The frontend logging system is designed to work seamlessly with the backend logging:

### Correlation IDs
- Automatic correlation ID generation
- Shared between frontend and backend
- Enables end-to-end request tracing

### Error Reporting
- Structured error reports
- Compatible with backend error handling
- Automatic error aggregation and alerting

## Troubleshooting

### Common Issues

1. **Logs not appearing**
   ```typescript
   // Check log level
   import { logger } from '@/services/logger';
   console.log('Current log level:', logger.config.level);
   
   // Verify logging is enabled
   console.log('Console logging:', logger.config.enableConsole);
   ```

2. **Performance impact**
   ```typescript
   // Reduce log level
   logger.config.level = 'warn';
   
   // Disable performance monitoring
   logger.config.enablePerformance = false;
   ```

3. **Missing context**
   ```typescript
   // Ensure composable is used correctly
   const componentLogger = useLogging({ 
     componentName: 'MyComponent' // Explicit name
   });
   ```

## Migration Guide

### From console.log

```typescript
// Before
console.log('User action:', action);
console.error('Error occurred:', error);

// After
componentLogger.info('User action performed', { action });
componentLogger.error('Operation failed', { operation: 'user-action' }, error);
```

### From Basic Logging

```typescript
// Before
logger.info('Button clicked');

// After
userInteractionLogger.logClick('button-id', { 
  component: 'MyComponent',
  context: 'form-submission' 
});
```

## Examples

See the `LoggingDemo` component (`/src/components/LoggingDemo.vue`) for comprehensive examples of all logging features.

## Support

For questions about the logging system:
1. Check this documentation
2. Review the `LoggingDemo` component
3. Check the browser console in development mode
4. Review the composables in `/src/composables/useLogging.ts`

---

**Built with modern web standards and Vue 3 Composition API**
