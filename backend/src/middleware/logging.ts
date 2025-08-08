import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { createRequestLogger, LogContext, logPerformance } from '../config/logger.js';

/**
 * Enhanced request with correlation ID and logger
 */
export interface LoggedRequest extends FastifyRequest {
  correlationId: string;
  logger: ReturnType<typeof createRequestLogger>;
  startTime: number;
}

/**
 * Generate a correlation ID for request tracking
 */
const generateCorrelationId = (): string => {
  return randomUUID();
};

/**
 * Extract user identifier from request for logging context
 */
const extractUserContext = (request: FastifyRequest): Record<string, any> => {
  // Extract user info from headers, auth, or session
  // This is a placeholder - adjust based on your auth implementation
  const userAgent = request.headers['user-agent'];
  const clientIp = request.ip;
  const userId = request.headers['x-user-id'] as string;
  
  return {
    userAgent: userAgent?.substring(0, 100), // Truncate long user agents
    clientIp,
    ...(userId && { userId }),
  };
};

/**
 * Extract request context for logging
 */
const extractRequestContext = (request: FastifyRequest): Record<string, any> => {
  return {
    method: request.method,
    url: request.url,
    query: request.query,
    params: request.params,
    headers: {
      'content-type': request.headers['content-type'],
      'accept': request.headers['accept'],
      'referer': request.headers['referer'],
      'x-forwarded-for': request.headers['x-forwarded-for'],
    },
  };
};

/**
 * Extract response context for logging
 */
const extractResponseContext = (reply: FastifyReply): Record<string, any> => {
  return {
    statusCode: reply.statusCode,
    headers: {
      'content-type': reply.getHeader('content-type'),
      'content-length': reply.getHeader('content-length'),
    },
  };
};

/**
 * Determine log level based on status code
 */
const getLogLevelForStatus = (statusCode: number): 'info' | 'warn' | 'error' => {
  if (statusCode >= 500) return 'error';
  if (statusCode >= 400) return 'warn';
  return 'info';
};

/**
 * Register logging middleware with Fastify
 */
export const registerLoggingMiddleware = async (fastify: FastifyInstance) => {
  // Request correlation and logger setup
  fastify.addHook('onRequest', async (request, reply) => {
    const loggedRequest = request as LoggedRequest;
    
    // Generate correlation ID
    loggedRequest.correlationId = generateCorrelationId();
    loggedRequest.startTime = Date.now();

    // Create request-scoped logger
    const userContext = extractUserContext(request);
    loggedRequest.logger = createRequestLogger(loggedRequest.correlationId, {
      context: LogContext.HTTP,
      ...userContext,
    });

    // Add correlation ID to response headers
    reply.header('x-correlation-id', loggedRequest.correlationId);

    // Log incoming request
    loggedRequest.logger.info({
      event: 'request_start',
      ...extractRequestContext(request),
    }, `${request.method} ${request.url} - Request started`);
  });

  // Response logging
  fastify.addHook('onResponse', async (request, reply) => {
    const loggedRequest = request as LoggedRequest;
    const duration = Date.now() - loggedRequest.startTime;
    const level = getLogLevelForStatus(reply.statusCode);

    // Log response
    loggedRequest.logger[level]({
      event: 'request_complete',
      duration,
      ...extractRequestContext(request),
      ...extractResponseContext(reply),
    }, `${request.method} ${request.url} - ${reply.statusCode} in ${duration}ms`);

    // Log performance metrics for slow requests
    if (duration > 1000) {
      logPerformance(`${request.method} ${request.url}`, duration, {
        correlationId: loggedRequest.correlationId,
        statusCode: reply.statusCode,
      }, loggedRequest.logger);
    }
  });

  // Error logging
  fastify.addHook('onError', async (request, reply, error) => {
    const loggedRequest = request as LoggedRequest;
    const duration = Date.now() - loggedRequest.startTime;

    loggedRequest.logger.error({
      event: 'request_error',
      duration,
      err: error,
      ...extractRequestContext(request),
      statusCode: reply.statusCode,
    }, `${request.method} ${request.url} - Error after ${duration}ms: ${error.message}`);
  });
};

/**
 * WebSocket logging utilities
 */
export const createWebSocketLogger = (sessionId: string, additionalContext?: Record<string, any>) => {
  return createRequestLogger(sessionId, {
    context: LogContext.WEBSOCKET,
    sessionId,
    ...additionalContext,
  });
};

/**
 * Database operation logging utility
 */
export const logDatabaseOperation = (
  operation: string,
  table: string,
  duration: number,
  success: boolean,
  error?: Error,
  additionalContext?: Record<string, any>
) => {
  const logger = createRequestLogger(`db-${Date.now()}`, {
    context: LogContext.DATABASE,
    operation,
    table,
    duration,
    success,
    ...additionalContext,
  });

  const level = success ? 'info' : 'error';
  logger[level]({
    operation,
    table,
    duration,
    success,
    ...(error && { err: error }),
  }, `Database ${operation} on ${table} ${success ? 'succeeded' : 'failed'} in ${duration}ms`);
};

/**
 * Audio processing logging utility
 */
export const logAudioOperation = (
  operation: string,
  duration: number,
  success: boolean,
  metadata?: Record<string, any>,
  error?: Error
) => {
  const logger = createRequestLogger(`audio-${Date.now()}`, {
    context: LogContext.AUDIO,
    operation,
    duration,
    success,
    ...metadata,
  });

  const level = success ? 'info' : 'error';
  logger[level]({
    operation,
    duration,
    success,
    ...metadata,
    ...(error && { err: error }),
  }, `Audio ${operation} ${success ? 'completed' : 'failed'} in ${duration}ms`);
};

/**
 * Vision processing logging utility
 */
export const logVisionOperation = (
  operation: string,
  duration: number,
  success: boolean,
  metadata?: Record<string, any>,
  error?: Error
) => {
  const logger = createRequestLogger(`vision-${Date.now()}`, {
    context: LogContext.VISION,
    operation,
    duration,
    success,
    ...metadata,
  });

  const level = success ? 'info' : 'error';
  logger[level]({
    operation,
    duration,
    success,
    ...metadata,
    ...(error && { err: error }),
  }, `Vision ${operation} ${success ? 'completed' : 'failed'} in ${duration}ms`);
};
