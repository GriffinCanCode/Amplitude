/**
 * Authentication and User Session Logging
 * 
 * Provides specialized logging for authentication events,
 * user sessions, and security-related activities
 */

import { ref, onMounted, onUnmounted } from 'vue';
import { useLogging } from './useLogging';
import { logger } from '@/services/logger';

interface UserContext {
  userId?: string;
  sessionId?: string;
  email?: string;
  role?: string;
  loginMethod?: 'email' | 'social' | 'sso' | 'guest';
}

interface AuthEvent {
  event: string;
  success: boolean;
  method?: string;
  provider?: string;
  duration?: number;
  attempts?: number;
  reason?: string;
  metadata?: Record<string, any>;
}

interface SessionMetrics {
  startTime: number;
  lastActivity: number;
  pageViews: number;
  interactions: number;
  errors: number;
}

export function useAuthLogging() {
  const componentLogger = useLogging({ 
    componentName: 'AuthLogging',
    trackLifecycle: false 
  });

  // Session tracking
  const sessionMetrics = ref<SessionMetrics>({
    startTime: Date.now(),
    lastActivity: Date.now(),
    pageViews: 0,
    interactions: 0,
    errors: 0,
  });

  const currentUser = ref<UserContext>({});
  const sessionId = ref<string>('');

  // Generate session ID
  const generateSessionId = (): string => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  // Initialize session tracking
  onMounted(() => {
    sessionId.value = generateSessionId();
    sessionMetrics.value.startTime = Date.now();
    
    logger.setContext({
      sessionId: sessionId.value,
    });

    componentLogger.info('User session started', {
      sessionId: sessionId.value,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      referrer: document.referrer || 'direct',
    });

    // Track user activity
    const updateActivity = () => {
      sessionMetrics.value.lastActivity = Date.now();
    };

    document.addEventListener('click', updateActivity);
    document.addEventListener('keypress', updateActivity);
    document.addEventListener('scroll', updateActivity);

    // Cleanup on unmount
    onUnmounted(() => {
      document.removeEventListener('click', updateActivity);
      document.removeEventListener('keypress', updateActivity);
      document.removeEventListener('scroll', updateActivity);
      
      logSessionEnd();
    });
  });

  /**
   * Set current user context
   */
  const setUserContext = (user: UserContext) => {
    currentUser.value = { ...user };
    
    logger.setContext({
      userId: user.userId,
      sessionId: sessionId.value,
    });

    componentLogger.info('User context updated', {
      userId: user.userId,
      email: user.email ? user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3') : undefined,
      role: user.role,
      loginMethod: user.loginMethod,
    });
  };

  /**
   * Log authentication events
   */
  const logAuthEvent = (authEvent: AuthEvent) => {
    const logLevel = authEvent.success ? 'info' : 'warn';
    
    componentLogger[logLevel](`Authentication event: ${authEvent.event}`, {
      event: authEvent.event,
      success: authEvent.success,
      method: authEvent.method,
      provider: authEvent.provider,
      duration: authEvent.duration,
      attempts: authEvent.attempts,
      reason: authEvent.reason,
      userId: currentUser.value.userId,
      sessionId: sessionId.value,
      timestamp: new Date().toISOString(),
      ...authEvent.metadata,
    });

    // Add breadcrumb for auth events
    logger.addBreadcrumb(
      'user', 
      `Auth: ${authEvent.event} (${authEvent.success ? 'success' : 'failed'})`,
      authEvent.success ? 'info' : 'warn',
      {
        event: authEvent.event,
        success: authEvent.success,
        method: authEvent.method,
      }
    );
  };

  /**
   * Log login attempt
   */
  const logLogin = (
    success: boolean, 
    method: string = 'email',
    duration?: number,
    attempts?: number,
    reason?: string
  ) => {
    logAuthEvent({
      event: 'login',
      success,
      method,
      duration,
      attempts,
      reason,
    });

    if (success) {
      sessionMetrics.value.startTime = Date.now();
    }
  };

  /**
   * Log logout event
   */
  const logLogout = (reason: 'user' | 'timeout' | 'system' = 'user') => {
    const sessionDuration = Date.now() - sessionMetrics.value.startTime;
    
    logAuthEvent({
      event: 'logout',
      success: true,
      reason,
      duration: sessionDuration,
      metadata: {
        sessionDuration,
        pageViews: sessionMetrics.value.pageViews,
        interactions: sessionMetrics.value.interactions,
      },
    });

    // Clear user context
    currentUser.value = {};
    logger.setContext({
      userId: undefined,
    });
  };

  /**
   * Log registration attempt
   */
  const logRegistration = (
    success: boolean,
    method: string = 'email',
    duration?: number,
    reason?: string
  ) => {
    logAuthEvent({
      event: 'registration',
      success,
      method,
      duration,
      reason,
    });
  };

  /**
   * Log password reset
   */
  const logPasswordReset = (
    success: boolean,
    method: 'email' | 'sms' = 'email',
    reason?: string
  ) => {
    logAuthEvent({
      event: 'password_reset',
      success,
      method,
      reason,
    });
  };

  /**
   * Log security events
   */
  const logSecurityEvent = (
    event: string,
    severity: 'low' | 'medium' | 'high' | 'critical',
    details: Record<string, any> = {}
  ) => {
    const logLevel = severity === 'critical' ? 'error' : severity === 'high' ? 'warn' : 'info';
    
    componentLogger[logLevel](`Security event: ${event}`, {
      event,
      severity,
      userId: currentUser.value.userId,
      sessionId: sessionId.value,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      ip: 'client-side', // Would be filled by server
      ...details,
    });

    // Add security breadcrumb
    logger.addBreadcrumb(
      'system',
      `Security: ${event}`,
      logLevel,
      { event, severity, ...details }
    );
  };

  /**
   * Log permission/authorization events
   */
  const logAuthorizationEvent = (
    resource: string,
    action: string,
    granted: boolean,
    reason?: string
  ) => {
    componentLogger.info(`Authorization check: ${action} on ${resource}`, {
      resource,
      action,
      granted,
      reason,
      userId: currentUser.value.userId,
      role: currentUser.value.role,
      sessionId: sessionId.value,
    });

    if (!granted) {
      logSecurityEvent('unauthorized_access_attempt', 'medium', {
        resource,
        action,
        reason,
      });
    }
  };

  /**
   * Track page views
   */
  const logPageView = (path: string, metadata: Record<string, any> = {}) => {
    sessionMetrics.value.pageViews++;
    sessionMetrics.value.lastActivity = Date.now();
    
    componentLogger.debug('Page view tracked', {
      path,
      pageViews: sessionMetrics.value.pageViews,
      sessionId: sessionId.value,
      userId: currentUser.value.userId,
      ...metadata,
    });
  };

  /**
   * Track user interactions
   */
  const logUserInteraction = (interaction: string, metadata: Record<string, any> = {}) => {
    sessionMetrics.value.interactions++;
    sessionMetrics.value.lastActivity = Date.now();
    
    componentLogger.debug('User interaction tracked', {
      interaction,
      interactions: sessionMetrics.value.interactions,
      sessionId: sessionId.value,
      userId: currentUser.value.userId,
      ...metadata,
    });
  };

  /**
   * Log session end
   */
  const logSessionEnd = () => {
    const sessionDuration = Date.now() - sessionMetrics.value.startTime;
    
    componentLogger.info('User session ended', {
      sessionId: sessionId.value,
      userId: currentUser.value.userId,
      sessionDuration,
      pageViews: sessionMetrics.value.pageViews,
      interactions: sessionMetrics.value.interactions,
      errors: sessionMetrics.value.errors,
      lastActivity: new Date(sessionMetrics.value.lastActivity).toISOString(),
    });
  };

  /**
   * Get session metrics
   */
  const getSessionMetrics = () => {
    return {
      ...sessionMetrics.value,
      sessionDuration: Date.now() - sessionMetrics.value.startTime,
      userId: currentUser.value.userId,
      sessionId: sessionId.value,
    };
  };

  return {
    // State
    currentUser: currentUser.value,
    sessionId: sessionId.value,
    sessionMetrics,

    // Methods
    setUserContext,
    logAuthEvent,
    logLogin,
    logLogout,
    logRegistration,
    logPasswordReset,
    logSecurityEvent,
    logAuthorizationEvent,
    logPageView,
    logUserInteraction,
    getSessionMetrics,
  };
}

// Global auth logger instance
export const authLogger = {
  logLogin: (success: boolean, method?: string, duration?: number, attempts?: number, reason?: string) => {
    logger.info(`Login ${success ? 'successful' : 'failed'}`, {
      event: 'login',
      success,
      method,
      duration,
      attempts,
      reason,
      timestamp: new Date().toISOString(),
    });
  },

  logLogout: (reason: 'user' | 'timeout' | 'system' = 'user') => {
    logger.info('User logged out', {
      event: 'logout',
      reason,
      timestamp: new Date().toISOString(),
    });
  },

  logSecurityEvent: (event: string, severity: 'low' | 'medium' | 'high' | 'critical', details: Record<string, any> = {}) => {
    const logLevel = severity === 'critical' ? 'error' : severity === 'high' ? 'warn' : 'info';
    logger[logLevel](`Security event: ${event}`, {
      event,
      severity,
      timestamp: new Date().toISOString(),
      ...details,
    });
  },
};
