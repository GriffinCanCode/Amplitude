import pino from 'pino';
import { ENV_CONFIG } from './constants';
const environment = process.env.NODE_ENV || 'development';
const config = ENV_CONFIG[environment];
// Determine if we're in development for pretty printing
const isDevelopment = environment === 'development';
const isTest = environment === 'test';
/**
 * Pino logger configuration for 2025 best practices
 * Features:
 * - High-performance JSON logging
 * - Environment-based configuration
 * - Multiple transports (console, file, errors)
 * - OpenTelemetry-compatible format
 * - Correlation ID support
 * - Structured error serialization
 */
const loggerConfig = {
    // Use string levels for better observability platform compatibility
    level: config.logLevel,
    // Format levels as strings instead of numbers for better readability
    formatters: {
        level: (label) => ({ level: label }),
        bindings: (bindings) => ({
            pid: bindings.pid,
            hostname: bindings.hostname,
            service: 'amplitude-backend',
            version: '1.0.0',
        }),
    },
    // Use ISO timestamps for better compatibility
    timestamp: pino.stdTimeFunctions.isoTime,
    // Serialize errors properly with stack traces
    serializers: {
        err: pino.stdSerializers.err,
        req: pino.stdSerializers.req,
        res: pino.stdSerializers.res,
        // Custom user serializer to avoid logging sensitive data
        user: (user) => ({
            id: user?.id,
            email: user?.email ? user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3') : undefined,
        }),
    },
    // Redact sensitive fields
    redact: {
        paths: [
            'password',
            'token',
            'apiKey',
            'authorization',
            'cookie',
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
            '*.password',
            '*.token',
            '*.apiKey',
        ],
        censor: '[REDACTED]',
    },
    // Configure transports based on environment
    ...(isTest
        ? {} // No transport for tests (silent)
        : isDevelopment
            ? {
                transport: {
                    target: 'pino-pretty',
                    options: {
                        colorize: true,
                        translateTime: 'HH:MM:ss Z',
                        ignore: 'pid,hostname',
                        singleLine: false,
                        levelFirst: true,
                        messageFormat: '{msg}',
                        errorLikeObjectKeys: ['err', 'error'],
                    },
                }
            }
            : {
                transport: {
                    targets: [
                        // Console output in production
                        {
                            target: 'pino/file',
                            options: { destination: 1 }, // stdout
                            level: 'info',
                        },
                        // Application logs
                        {
                            target: 'pino/file',
                            options: {
                                destination: './logs/app.log',
                                mkdir: true,
                            },
                            level: 'info',
                        },
                        // Error logs
                        {
                            target: 'pino/file',
                            options: {
                                destination: './logs/error.log',
                                mkdir: true,
                            },
                            level: 'error',
                        },
                    ],
                }
            }),
};
// Create the main logger instance
export const logger = pino(loggerConfig);
/**
 * Create a child logger with additional context
 */
export const createChildLogger = (context) => {
    return logger.child(context);
};
/**
 * Create a request-scoped logger with correlation ID
 */
export const createRequestLogger = (correlationId, additionalContext) => {
    return logger.child({
        correlationId,
        ...additionalContext,
    });
};
/**
 * Log levels enum for type safety
 */
export var LogLevel;
(function (LogLevel) {
    LogLevel["TRACE"] = "trace";
    LogLevel["DEBUG"] = "debug";
    LogLevel["INFO"] = "info";
    LogLevel["WARN"] = "warn";
    LogLevel["ERROR"] = "error";
    LogLevel["FATAL"] = "fatal";
})(LogLevel || (LogLevel = {}));
/**
 * Structured logging contexts for different application areas
 */
export const LogContext = {
    // HTTP requests and responses
    HTTP: 'http',
    // Database operations
    DATABASE: 'database',
    // Audio processing
    AUDIO: 'audio',
    // Computer vision
    VISION: 'vision',
    // WebSocket connections
    WEBSOCKET: 'websocket',
    // External API calls
    EXTERNAL_API: 'external-api',
    // File operations
    FILE: 'file',
    // Caching operations
    CACHE: 'cache',
    // Background jobs
    JOB: 'job',
    // Security events
    SECURITY: 'security',
};
/**
 * Log a performance metric
 */
export const logPerformance = (operation, duration, context, loggerInstance = logger) => {
    const level = duration > 1000 ? 'warn' : 'info';
    loggerInstance[level]({
        operation,
        duration,
        unit: 'ms',
        context: LogContext.HTTP,
        ...context,
    }, `Operation ${operation} took ${duration}ms`);
};
/**
 * Log a security event
 */
export const logSecurityEvent = (event, details, severity = 'warn') => {
    logger[severity]({
        context: LogContext.SECURITY,
        event,
        ...details,
    }, `Security event: ${event}`);
};
/**
 * Log an external API call
 */
export const logExternalApiCall = (service, operation, duration, success = true, error, additionalContext) => {
    const level = success ? 'info' : 'error';
    logger[level]({
        context: LogContext.EXTERNAL_API,
        service,
        operation,
        duration,
        success,
        ...(error && { err: error }),
        ...additionalContext,
    }, `External API call to ${service}.${operation} ${success ? 'succeeded' : 'failed'}${duration ? ` in ${duration}ms` : ''}`);
};
export default logger;
//# sourceMappingURL=logger.js.map