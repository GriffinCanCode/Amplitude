import pino from 'pino';
export declare const logger: import("pino").Logger<never, boolean>;
/**
 * Create a child logger with additional context
 */
export declare const createChildLogger: (context: Record<string, any>) => pino.Logger<never, boolean>;
/**
 * Create a request-scoped logger with correlation ID
 */
export declare const createRequestLogger: (correlationId: string, additionalContext?: Record<string, any>) => pino.Logger<never, boolean>;
/**
 * Log levels enum for type safety
 */
export declare enum LogLevel {
    TRACE = "trace",
    DEBUG = "debug",
    INFO = "info",
    WARN = "warn",
    ERROR = "error",
    FATAL = "fatal"
}
/**
 * Structured logging contexts for different application areas
 */
export declare const LogContext: {
    readonly HTTP: "http";
    readonly DATABASE: "database";
    readonly AUDIO: "audio";
    readonly VISION: "vision";
    readonly WEBSOCKET: "websocket";
    readonly EXTERNAL_API: "external-api";
    readonly FILE: "file";
    readonly CACHE: "cache";
    readonly JOB: "job";
    readonly SECURITY: "security";
};
/**
 * Log a performance metric
 */
export declare const logPerformance: (operation: string, duration: number, context?: Record<string, any>, loggerInstance?: pino.Logger) => void;
/**
 * Log a security event
 */
export declare const logSecurityEvent: (event: string, details: Record<string, any>, severity?: "info" | "warn" | "error") => void;
/**
 * Log an external API call
 */
export declare const logExternalApiCall: (service: string, operation: string, duration?: number, success?: boolean, error?: Error, additionalContext?: Record<string, any>) => void;
export default logger;
//# sourceMappingURL=logger.d.ts.map