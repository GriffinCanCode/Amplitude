/**
 * Modern Frontend Logging System - 2025 Best Practices
 * 
 * Features:
 * - Structured JSON logging with consistent metadata
 * - Log levels (trace, debug, info, warn, error, fatal)
 * - Context and breadcrumb tracking
 * - Global error handling
 * - Performance monitoring integration
 * - Environment-aware configuration
 * - Type-safe interfaces
 */

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export interface LogContext {
  userId?: string;
  sessionId?: string;
  route?: string;
  component?: string;
  feature?: string;
  environment?: string;
  version?: string;
  userAgent?: string;
  timestamp?: string;
}

export interface LogMetadata {
  [key: string]: any;
  duration?: number;
  errorCode?: string;
  statusCode?: number;
  url?: string;
  method?: string;
  requestId?: string;
}

export interface Breadcrumb {
  timestamp: string;
  category: 'navigation' | 'user' | 'http' | 'console' | 'system';
  message: string;
  level: LogLevel;
  data?: Record<string, any>;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context: LogContext;
  metadata?: LogMetadata;
  error?: {
    name: string;
    message: string;
    stack?: string;
    cause?: any;
  };
  breadcrumbs?: Breadcrumb[];
  performance?: {
    memory?: any;
    timing?: any;
    navigation?: any;
  };
}

export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableRemote: boolean;
  enableBreadcrumbs: boolean;
  maxBreadcrumbs: number;
  enablePerformance: boolean;
  remoteEndpoint?: string;
  apiKey?: string;
  environment: 'development' | 'production' | 'test';
  version?: string;
  sampleRate?: number;
}

class Logger {
  private config: LoggerConfig;
  private context: LogContext = {};
  private breadcrumbs: Breadcrumb[] = [];
  private logLevels: Record<LogLevel, number> = {
    trace: 0,
    debug: 1,
    info: 2,
    warn: 3,
    error: 4,
    fatal: 5,
  };

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = {
      level: config.level || (import.meta.env.DEV ? 'debug' : 'warn'),
      enableConsole: config.enableConsole ?? true,
      enableRemote: config.enableRemote ?? !import.meta.env.DEV,
      enableBreadcrumbs: config.enableBreadcrumbs ?? true,
      maxBreadcrumbs: config.maxBreadcrumbs || 50,
      enablePerformance: config.enablePerformance ?? true,
      environment: config.environment || (import.meta.env.DEV ? 'development' : 'production'),
      version: config.version || '1.0.0',
      sampleRate: config.sampleRate || 1.0,
      ...config,
    };

    this.initializeContext();
    this.setupGlobalHandlers();
  }

  private initializeContext(): void {
    this.context = {
      environment: this.config.environment,
      version: this.config.version,
      userAgent: navigator.userAgent,
      sessionId: this.generateSessionId(),
      timestamp: new Date().toISOString(),
    };
  }

  private generateSessionId(): string {
    return 'session_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  }

  private setupGlobalHandlers(): void {
    // Catch uncaught JavaScript errors
    window.addEventListener('error', (event) => {
      this.error('Uncaught error', {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        message: event.message,
      }, event.error);
    });

    // Catch unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.error('Unhandled promise rejection', {
        reason: event.reason,
      });
    });

    // Track navigation changes
    if (this.config.enableBreadcrumbs) {
      window.addEventListener('popstate', () => {
        this.addBreadcrumb('navigation', 'Navigation changed', 'info', {
          url: window.location.href,
          type: 'popstate',
        });
      });
    }
  }

  /**
   * Set global context that will be included in all log entries
   */
  setContext(context: Partial<LogContext>): void {
    this.context = { ...this.context, ...context };
  }

  /**
   * Update specific context fields
   */
  updateContext(key: keyof LogContext, value: any): void {
    this.context[key] = value;
  }

  /**
   * Add a breadcrumb for tracking user actions
   */
  addBreadcrumb(
    category: Breadcrumb['category'],
    message: string,
    level: LogLevel = 'info',
    data?: Record<string, any>
  ): void {
    if (!this.config.enableBreadcrumbs) return;

    const breadcrumb: Breadcrumb = {
      timestamp: new Date().toISOString(),
      category,
      message,
      level,
      data,
    };

    this.breadcrumbs.push(breadcrumb);

    // Keep only the most recent breadcrumbs
    if (this.breadcrumbs.length > this.config.maxBreadcrumbs) {
      this.breadcrumbs = this.breadcrumbs.slice(-this.config.maxBreadcrumbs);
    }
  }

  /**
   * Check if a log level should be processed
   */
  private shouldLog(level: LogLevel): boolean {
    if (this.config.sampleRate < 1.0 && Math.random() > this.config.sampleRate) {
      return false;
    }
    return this.logLevels[level] >= this.logLevels[this.config.level];
  }

  /**
   * Create a structured log entry
   */
  private createLogEntry(
    level: LogLevel,
    message: string,
    metadata?: LogMetadata,
    error?: Error
  ): LogEntry {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      context: { ...this.context },
      metadata,
    };

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
        cause: error.cause,
      };
    }

    if (this.config.enableBreadcrumbs && this.breadcrumbs.length > 0) {
      entry.breadcrumbs = [...this.breadcrumbs];
    }

    if (this.config.enablePerformance && window.performance) {
      entry.performance = {
        memory: (performance as any).memory ? {
          usedJSHeapSize: (performance as any).memory.usedJSHeapSize,
          totalJSHeapSize: (performance as any).memory.totalJSHeapSize,
        } : undefined,
        timing: performance.timing ? {
          loadEventEnd: performance.timing.loadEventEnd,
          domContentLoadedEventEnd: performance.timing.domContentLoadedEventEnd,
        } : undefined,
      };
    }

    return entry;
  }

  /**
   * Process a log entry (console output, remote sending, etc.)
   */
  private processLogEntry(entry: LogEntry): void {
    // Console output
    if (this.config.enableConsole) {
      this.outputToConsole(entry);
    }

    // Remote logging
    if (this.config.enableRemote) {
      this.sendToRemote(entry);
    }
  }

  /**
   * Output log to console with appropriate styling
   */
  private outputToConsole(entry: LogEntry): void {
    const { level, message, metadata, error, context } = entry;
    
    const styles = {
      trace: 'color: #6b7280',
      debug: 'color: #3b82f6',
      info: 'color: #10b981',
      warn: 'color: #f59e0b; font-weight: bold',
      error: 'color: #ef4444; font-weight: bold',
      fatal: 'color: #dc2626; font-weight: bold; background: #fef2f2',
    };

    const timestamp = new Date(entry.timestamp).toLocaleTimeString();
    const contextInfo = context.component ? `[${context.component}]` : '';
    
    console.groupCollapsed(
      `%c[${level.toUpperCase()}] ${timestamp} ${contextInfo} ${message}`,
      styles[level]
    );

    if (metadata && Object.keys(metadata).length > 0) {
      console.log('Metadata:', metadata);
    }

    if (error) {
      console.error('Error:', error);
    }

    if (entry.breadcrumbs && entry.breadcrumbs.length > 0) {
      console.log('Recent actions:', entry.breadcrumbs.slice(-5));
    }

    if (entry.performance) {
      console.log('Performance:', entry.performance);
    }

    console.groupEnd();
  }

  /**
   * Send log entry to remote service
   */
  private async sendToRemote(entry: LogEntry): Promise<void> {
    if (!this.config.remoteEndpoint) return;

    try {
      await fetch(this.config.remoteEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
        },
        body: JSON.stringify(entry),
      });
    } catch (error) {
      // Avoid infinite loops by not logging this error
      console.warn('Failed to send log to remote service:', error);
    }
  }

  // Public logging methods

  trace(message: string, metadata?: LogMetadata): void {
    if (!this.shouldLog('trace')) return;
    const entry = this.createLogEntry('trace', message, metadata);
    this.processLogEntry(entry);
  }

  debug(message: string, metadata?: LogMetadata): void {
    if (!this.shouldLog('debug')) return;
    const entry = this.createLogEntry('debug', message, metadata);
    this.processLogEntry(entry);
  }

  info(message: string, metadata?: LogMetadata): void {
    if (!this.shouldLog('info')) return;
    const entry = this.createLogEntry('info', message, metadata);
    this.processLogEntry(entry);
  }

  warn(message: string, metadata?: LogMetadata): void {
    if (!this.shouldLog('warn')) return;
    const entry = this.createLogEntry('warn', message, metadata);
    this.processLogEntry(entry);
  }

  error(message: string, metadata?: LogMetadata, error?: Error): void {
    if (!this.shouldLog('error')) return;
    const entry = this.createLogEntry('error', message, metadata, error);
    this.processLogEntry(entry);
  }

  fatal(message: string, metadata?: LogMetadata, error?: Error): void {
    if (!this.shouldLog('fatal')) return;
    const entry = this.createLogEntry('fatal', message, metadata, error);
    this.processLogEntry(entry);
  }

  /**
   * Log an API request/response
   */
  logApiCall(
    method: string,
    url: string,
    status: number,
    duration: number,
    metadata?: LogMetadata
  ): void {
    const level = status >= 400 ? 'error' : status >= 300 ? 'warn' : 'info';
    this.addBreadcrumb('http', `${method} ${url} (${status})`, level, {
      method,
      url,
      status,
      duration,
    });

    const message = `API ${method} ${url} - ${status} (${duration}ms)`;
    const logMetadata = {
      method,
      url,
      statusCode: status,
      duration,
      ...metadata,
    };

    if (level === 'error') {
      this.error(message, logMetadata);
    } else if (level === 'warn') {
      this.warn(message, logMetadata);
    } else {
      this.debug(message, logMetadata);
    }
  }

  /**
   * Log user interactions
   */
  logUserAction(action: string, element?: string, metadata?: LogMetadata): void {
    this.addBreadcrumb('user', `${action}${element ? ` on ${element}` : ''}`, 'info', {
      action,
      element,
      ...metadata,
    });
    this.debug(`User action: ${action}`, { action, element, ...metadata });
  }

  /**
   * Log navigation events
   */
  logNavigation(from: string, to: string, metadata?: LogMetadata): void {
    this.addBreadcrumb('navigation', `Navigate from ${from} to ${to}`, 'info', {
      from,
      to,
      ...metadata,
    });
    this.info(`Navigation: ${from} → ${to}`, { from, to, ...metadata });
  }

  /**
   * Time a function execution
   */
  async timeAsync<T>(
    label: string,
    fn: () => Promise<T>,
    metadata?: LogMetadata
  ): Promise<T> {
    const startTime = performance.now();
    try {
      const result = await fn();
      const duration = performance.now() - startTime;
      this.debug(`${label} completed`, { duration, ...metadata });
      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      this.error(`${label} failed`, { duration, ...metadata }, error as Error);
      throw error;
    }
  }

  /**
   * Create a child logger with additional context
   */
  child(context: Partial<LogContext>): Logger {
    const childLogger = new Logger(this.config);
    childLogger.context = { ...this.context, ...context };
    childLogger.breadcrumbs = [...this.breadcrumbs];
    return childLogger;
  }

  /**
   * Get current breadcrumbs
   */
  getBreadcrumbs(): Breadcrumb[] {
    return [...this.breadcrumbs];
  }

  /**
   * Clear all breadcrumbs
   */
  clearBreadcrumbs(): void {
    this.breadcrumbs = [];
  }
}

// Create and export the default logger instance
export const logger = new Logger();

// Export the Logger class for custom instances
export { Logger };
