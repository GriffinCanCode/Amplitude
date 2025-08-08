import { FastifyInstance, FastifyRequest } from 'fastify';
import { createRequestLogger } from '../config/logger.js';
/**
 * Enhanced request with correlation ID and logger
 */
export interface LoggedRequest extends FastifyRequest {
    correlationId: string;
    logger: ReturnType<typeof createRequestLogger>;
    startTime: number;
}
/**
 * Register logging middleware with Fastify
 */
export declare const registerLoggingMiddleware: (fastify: FastifyInstance) => Promise<void>;
/**
 * WebSocket logging utilities
 */
export declare const createWebSocketLogger: (sessionId: string, additionalContext?: Record<string, any>) => import("pino").default.Logger<never, boolean>;
/**
 * Database operation logging utility
 */
export declare const logDatabaseOperation: (operation: string, table: string, duration: number, success: boolean, error?: Error, additionalContext?: Record<string, any>) => void;
/**
 * Audio processing logging utility
 */
export declare const logAudioOperation: (operation: string, duration: number, success: boolean, metadata?: Record<string, any>, error?: Error) => void;
/**
 * Vision processing logging utility
 */
export declare const logVisionOperation: (operation: string, duration: number, success: boolean, metadata?: Record<string, any>, error?: Error) => void;
//# sourceMappingURL=logging.d.ts.map