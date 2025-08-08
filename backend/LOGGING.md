# Amplitude Backend Logging System

## Overview

The Amplitude backend uses a modern, production-ready logging system built on **Pino** - the fastest Node.js logger. Our implementation follows 2025 best practices for structured logging, observability, and performance.

## Features

### 🚀 **High Performance**
- **Pino** - Ultra-fast JSON logging (6x faster than Winston)
- Asynchronous transports to prevent blocking
- Minimal overhead in production

### 📊 **Structured Logging**
- JSON-formatted logs for easy parsing
- Consistent log structure across all services
- OpenTelemetry-compatible format

### 🔍 **Request Correlation**
- Automatic correlation IDs for request tracking
- Request-scoped loggers with context
- End-to-end traceability

### 🛡️ **Security & Privacy**
- Automatic redaction of sensitive data (passwords, tokens, API keys)
- Configurable field filtering
- User data anonymization

### 🌍 **Environment-Aware**
- Development: Pretty-printed, colorized logs
- Production: JSON logs with file rotation
- Test: Silent logging

### 📈 **Performance Monitoring**
- Automatic performance metrics
- Slow request detection
- Operation timing

## Quick Start

### Basic Usage

```typescript
import { logger } from '@/config/logger';

// Simple logging
logger.info('Application started');
logger.error('Something went wrong');

// Structured logging with context
logger.info({
  operation: 'user_login',
  userId: 'user123',
  duration: 150
}, 'User login successful');
```

### Request-Scoped Logging

```typescript
// In controllers (automatically available via middleware)
async function searchSongs(request: LoggedRequest, reply: FastifyReply) {
  request.logger.info({
    operation: 'search_songs',
    query: request.body.query
  }, 'Starting song search');
  
  // Your logic here...
  
  request.logger.info({
    operation: 'search_songs',
    resultsCount: results.length
  }, 'Search completed');
}
```

### Child Loggers

```typescript
import { createChildLogger } from '@/config/logger';

const operationLogger = createChildLogger({
  operation: 'data_migration',
  batchId: 'batch-123'
});

operationLogger.info('Migration started');
operationLogger.info({ recordsProcessed: 1000 }, 'Batch processed');
```

## Configuration

### Environment Variables

```bash
# Set log level
NODE_ENV=development  # Uses 'debug' level
NODE_ENV=production   # Uses 'info' level
NODE_ENV=test        # Uses 'silent' level

# Override log level
LOG_LEVEL=debug
```

### Log Levels

```typescript
import { LogLevel } from '@/config/logger';

logger.trace('Detailed execution flow');    // 10
logger.debug('Debugging information');      // 20
logger.info('General information');         // 30
logger.warn('Warning conditions');          // 40
logger.error('Error conditions');           // 50
logger.fatal('Critical errors');            // 60
```

## Log Structure

### Standard Fields

Every log entry includes:

```json
{
  "level": "info",
  "time": "2025-01-07T04:57:40.123Z",
  "pid": 12345,
  "hostname": "server-01",
  "service": "amplitude-backend",
  "version": "1.0.0",
  "msg": "User login successful"
}
```

### Request Logs

HTTP requests automatically include:

```json
{
  "level": "info",
  "time": "2025-01-07T04:57:40.123Z",
  "correlationId": "req-abc123-def456",
  "event": "request_complete",
  "method": "POST",
  "url": "/api/search/songs",
  "statusCode": 200,
  "duration": 45,
  "userAgent": "Mozilla/5.0...",
  "clientIp": "192.168.1.1"
}
```

### Error Logs

Errors are automatically serialized with stack traces:

```json
{
  "level": "error",
  "time": "2025-01-07T04:57:40.123Z",
  "operation": "database_query",
  "err": {
    "type": "Error",
    "message": "Connection timeout",
    "stack": "Error: Connection timeout\n    at Database.query..."
  }
}
```

## Utility Functions

### Performance Logging

```typescript
import { logPerformance } from '@/config/logger';

const startTime = Date.now();
// ... your operation ...
const duration = Date.now() - startTime;

logPerformance('expensive_operation', duration, {
  recordsProcessed: 1000,
  cacheHit: true
});
```

### Security Events

```typescript
import { logSecurityEvent } from '@/config/logger';

logSecurityEvent('failed_login_attempt', {
  userId: 'user123',
  ip: '192.168.1.1',
  attempts: 3
}, 'warn');
```

### External API Calls

```typescript
import { logExternalApiCall } from '@/config/logger';

const startTime = Date.now();
try {
  const response = await fetch('https://api.external.com/data');
  logExternalApiCall(
    'external-service',
    'fetch_data',
    Date.now() - startTime,
    true // success
  );
} catch (error) {
  logExternalApiCall(
    'external-service',
    'fetch_data',
    Date.now() - startTime,
    false, // failed
    error
  );
}
```

## Context-Specific Logging

### Audio Processing

```typescript
import { logAudioOperation } from '@/middleware/logging';

logAudioOperation('pitch_detection', duration, true, {
  sampleRate: 44100,
  bufferSize: 4096,
  confidence: 0.95
});
```

### Computer Vision

```typescript
import { logVisionOperation } from '@/middleware/logging';

logVisionOperation('hand_detection', duration, true, {
  handsDetected: 2,
  confidence: 0.87,
  imageSize: '640x480'
});
```

### WebSocket Connections

```typescript
import { createWebSocketLogger } from '@/middleware/logging';

const wsLogger = createWebSocketLogger(sessionId, {
  feature: 'real-time-tuning'
});

wsLogger.info('WebSocket connection established');
wsLogger.debug({ messageType: 'audio_data' }, 'Message received');
```

## Data Privacy & Security

### Automatic Redaction

Sensitive fields are automatically redacted:

```typescript
logger.info({
  user: {
    id: 'user123',
    email: 'user@example.com',
    password: 'secret123'  // -> "[REDACTED]"
  },
  apiKey: 'sk-abc123',     // -> "[REDACTED]"
  token: 'jwt-token'       // -> "[REDACTED]"
}, 'User registration');
```

### Custom Serializers

```typescript
// User data is automatically anonymized
logger.info({
  user: {
    id: 'user123',
    email: 'user@example.com',  // -> "us***@example.com"
    name: 'John Doe',
    password: 'secret'
  }
}, 'User action');

// Result:
{
  "user": {
    "id": "user123",
    "email": "us***@example.com"
  }
}
```

## File Output

### Development
- Console: Pretty-printed, colorized logs
- No file output

### Production
- Console: JSON logs (stdout)
- File: `./logs/app.log` (info level and above)
- File: `./logs/error.log` (error level and above)

## Integration with Observability Tools

### OpenTelemetry Ready

Logs include trace context when available:

```json
{
  "level": "info",
  "traceId": "abc123def456",
  "spanId": "789xyz",
  "correlationId": "req-123"
}
```

### Correlation IDs

Every request gets a unique correlation ID:

```
X-Correlation-ID: req-20250107-045740-abc123
```

Use this ID to trace requests across:
- HTTP requests/responses
- Database operations
- External API calls
- WebSocket messages
- Background jobs

## Best Practices

### ✅ Do

```typescript
// Use structured logging with context
logger.info({
  operation: 'user_registration',
  userId: 'user123',
  duration: 150,
  source: 'email_signup'
}, 'User registration completed');

// Use appropriate log levels
logger.debug('Detailed debugging info');
logger.info('Normal operation');
logger.warn('Recoverable error');
logger.error('Serious error');
logger.fatal('Application crash');

// Include correlation context
request.logger.info({ operation: 'search' }, 'Operation started');
```

### ❌ Don't

```typescript
// Don't use console.log
console.log('User logged in'); // ❌

// Don't log sensitive data without protection
logger.info({ password: 'secret123' }); // ❌ (but our system will redact it)

// Don't use string concatenation
logger.info('User ' + userId + ' logged in'); // ❌

// Don't log without context
logger.info('Operation completed'); // ❌ What operation?
```

## Performance Considerations

### Log Levels in Production
- Set `LOG_LEVEL=info` or higher in production
- `debug` and `trace` levels have performance overhead
- Use `silent` for performance testing

### Async Transports
- File transports run in worker threads
- No blocking of main event loop
- Automatic buffering and batching

### Memory Usage
- Log rotation prevents disk space issues
- Configurable retention policies
- Structured format reduces parsing overhead

## Monitoring & Alerting

### Key Metrics to Monitor

```typescript
// Performance metrics
logPerformance('database_query', duration);

// Error rates
logger.error({ operation: 'payment_processing' }, 'Payment failed');

// Security events
logSecurityEvent('unauthorized_access', { userId, ip });
```

### Alert Triggers

Set up alerts for:
- Error rate > 5%
- Response time > 1000ms
- Failed login attempts > 10/minute
- Fatal errors (any occurrence)

## Troubleshooting

### Common Issues

1. **Logs not appearing**
   - Check `LOG_LEVEL` environment variable
   - Verify transport configuration
   - Check file permissions for log directory

2. **Performance impact**
   - Lower log level in production
   - Use async transports
   - Monitor memory usage

3. **Missing correlation IDs**
   - Ensure logging middleware is registered first
   - Use `request.logger` in controllers
   - Check middleware order

### Debug Mode

Enable debug logging:

```bash
LOG_LEVEL=debug npm run dev
```

## Examples

See `src/test-logging.ts` for a complete demonstration of all logging features.

Run the demo:

```bash
npx tsx src/test-logging.ts
```

## Migration from console.log

Replace existing console statements:

```typescript
// Before
console.log('User logged in:', userId);
console.error('Database error:', error);

// After
logger.info({ userId, operation: 'login' }, 'User logged in');
logger.error({ err: error, operation: 'database_query' }, 'Database error');
```

## Support

For questions or issues with the logging system:
1. Check this documentation
2. Review `src/config/logger.ts` for configuration
3. Run the test script for examples
4. Check log files in `./logs/` directory

---

**Built with ❤️ using Pino - The fastest Node.js logger**
