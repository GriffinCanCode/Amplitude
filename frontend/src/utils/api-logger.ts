/**
 * API Request/Response Logging Utility
 * 
 * Provides automatic logging for API calls with:
 * - Request/response timing
 * - Error tracking
 * - Request/response metadata
 * - Retry attempts logging
 */

import { logger } from '@/services/logger';
import type { LogMetadata } from '@/services/logger';

export interface ApiLogOptions {
  includeRequestBody?: boolean;
  includeResponseBody?: boolean;
  includeHeaders?: boolean;
  maxBodyLength?: number;
  sensitiveHeaders?: string[];
}

const defaultOptions: ApiLogOptions = {
  includeRequestBody: false,
  includeResponseBody: false,
  includeHeaders: true,
  maxBodyLength: 1000,
  sensitiveHeaders: ['authorization', 'cookie', 'x-api-key'],
};

/**
 * Sanitize headers by removing sensitive information
 */
function sanitizeHeaders(headers: Record<string, string>, sensitiveHeaders: string[]): Record<string, string> {
  const sanitized: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(headers)) {
    if (sensitiveHeaders.some(sensitive => key.toLowerCase().includes(sensitive.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

/**
 * Truncate body content if it's too long
 */
function truncateBody(body: any, maxLength: number): any {
  if (typeof body === 'string' && body.length > maxLength) {
    return body.substring(0, maxLength) + '... [TRUNCATED]';
  }
  
  if (typeof body === 'object') {
    const jsonString = JSON.stringify(body);
    if (jsonString.length > maxLength) {
      return JSON.stringify(body, null, 2).substring(0, maxLength) + '... [TRUNCATED]';
    }
  }
  
  return body;
}

/**
 * Log API request start
 */
export function logApiRequest(
  method: string,
  url: string,
  options?: RequestInit & { metadata?: LogMetadata },
  logOptions: ApiLogOptions = {}
): string {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const opts = { ...defaultOptions, ...logOptions };
  
  const metadata: LogMetadata = {
    requestId,
    method: method.toUpperCase(),
    url,
    timestamp: new Date().toISOString(),
    ...options?.metadata,
  };

  // Add headers if enabled
  if (opts.includeHeaders && options?.headers) {
    const headers = options.headers instanceof Headers 
      ? Object.fromEntries(options.headers.entries())
      : options.headers as Record<string, string>;
    
    metadata.headers = sanitizeHeaders(headers, opts.sensitiveHeaders || []);
  }

  // Add request body if enabled
  if (opts.includeRequestBody && options?.body) {
    try {
      const body = typeof options.body === 'string' 
        ? JSON.parse(options.body) 
        : options.body;
      metadata.requestBody = truncateBody(body, opts.maxBodyLength || 1000);
    } catch {
      metadata.requestBody = truncateBody(options.body, opts.maxBodyLength || 1000);
    }
  }

  logger.debug(`API Request: ${method.toUpperCase()} ${url}`, metadata);
  
  return requestId;
}

/**
 * Log API response
 */
export function logApiResponse(
  requestId: string,
  response: Response,
  startTime: number,
  responseBody?: any,
  logOptions: ApiLogOptions = {}
): void {
  const duration = performance.now() - startTime;
  const opts = { ...defaultOptions, ...logOptions };
  
  const metadata: LogMetadata = {
    requestId,
    statusCode: response.status,
    statusText: response.statusText,
    duration,
    url: response.url,
    responseSize: response.headers.get('content-length') || undefined,
  };

  // Add response headers if enabled
  if (opts.includeHeaders) {
    metadata.responseHeaders = sanitizeHeaders(
      Object.fromEntries(response.headers.entries()),
      opts.sensitiveHeaders || []
    );
  }

  // Add response body if enabled
  if (opts.includeResponseBody && responseBody !== undefined) {
    metadata.responseBody = truncateBody(responseBody, opts.maxBodyLength || 1000);
  }

  // Determine log level based on status code
  const level = response.status >= 500 ? 'error' 
    : response.status >= 400 ? 'warn' 
    : response.status >= 300 ? 'info' 
    : 'debug';

  const message = `API Response: ${response.status} ${response.statusText} (${duration.toFixed(2)}ms)`;

  if (level === 'error') {
    logger.error(message, metadata);
  } else if (level === 'warn') {
    logger.warn(message, metadata);
  } else {
    logger.info(message, metadata);
  }

  // Also use the built-in logApiCall method for breadcrumbs
  logger.logApiCall(
    metadata.method || 'GET',
    response.url,
    response.status,
    duration,
    { requestId }
  );
}

/**
 * Log API error
 */
export function logApiError(
  requestId: string,
  method: string,
  url: string,
  error: Error,
  startTime: number,
  retryAttempt?: number
): void {
  const duration = performance.now() - startTime;
  
  const metadata: LogMetadata = {
    requestId,
    method: method.toUpperCase(),
    url,
    duration,
    retryAttempt,
    errorType: error.name,
  };

  const message = retryAttempt 
    ? `API Error (attempt ${retryAttempt}): ${method.toUpperCase()} ${url}`
    : `API Error: ${method.toUpperCase()} ${url}`;

  logger.error(message, metadata, error);

  // Add breadcrumb for the failed request
  logger.addBreadcrumb('http', `${method.toUpperCase()} ${url} failed`, 'error', {
    requestId,
    error: error.message,
    duration,
    retryAttempt,
  });
}

/**
 * Wrapper for fetch with automatic logging
 */
export async function fetchWithLogging(
  url: string,
  options: RequestInit & { metadata?: LogMetadata } = {},
  logOptions: ApiLogOptions = {}
): Promise<Response> {
  const method = options.method || 'GET';
  const startTime = performance.now();
  const requestId = logApiRequest(method, url, options, logOptions);

  try {
    const response = await fetch(url, options);
    
    // Clone response to read body if needed
    let responseBody;
    if (logOptions.includeResponseBody) {
      const responseClone = response.clone();
      try {
        responseBody = await responseClone.json();
      } catch {
        try {
          responseBody = await responseClone.text();
        } catch {
          responseBody = '[Could not parse response body]';
        }
      }
    }

    logApiResponse(requestId, response, startTime, responseBody, logOptions);
    return response;
  } catch (error) {
    logApiError(requestId, method, url, error as Error, startTime);
    throw error;
  }
}

/**
 * Create a fetch wrapper with pre-configured logging options
 */
export function createApiLogger(defaultLogOptions: ApiLogOptions = {}) {
  return {
    fetch: (url: string, options?: RequestInit & { metadata?: LogMetadata }) =>
      fetchWithLogging(url, options, defaultLogOptions),
    
    logRequest: (method: string, url: string, options?: RequestInit & { metadata?: LogMetadata }) =>
      logApiRequest(method, url, options, defaultLogOptions),
    
    logResponse: (requestId: string, response: Response, startTime: number, responseBody?: any) =>
      logApiResponse(requestId, response, startTime, responseBody, defaultLogOptions),
    
    logError: (requestId: string, method: string, url: string, error: Error, startTime: number, retryAttempt?: number) =>
      logApiError(requestId, method, url, error, startTime, retryAttempt),
  };
}
