/**
 * Cache Performance Monitor
 * Provides real-time monitoring, debugging, and performance analysis
 * for the caching system
 */

import { cacheManager } from './cache-manager';
import type { CacheEventData, CacheStrategy } from './types';
import { logger } from '@/services/logger';

export interface CachePerformanceMetrics {
  hitRate: number;
  missRate: number;
  averageResponseTime: number;
  totalRequests: number;
  cacheSize: number;
  memoryUsage: number;
  storageQuota: number;
  lastOptimized: number;
  errorRate: number;
}

export interface CacheAlert {
  id: string;
  type: 'warning' | 'error' | 'info';
  message: string;
  timestamp: number;
  resolved: boolean;
  metadata?: Record<string, any>;
}

export interface CacheDebugInfo {
  key: string;
  strategy: CacheStrategy;
  size: number;
  ttl: number;
  age: number;
  hitCount: number;
  lastAccess: number;
  dependencies: string[];
  metadata: Record<string, any>;
}

export class CacheMonitor {
  private metrics: Map<string, CachePerformanceMetrics> = new Map();
  private alerts: CacheAlert[] = [];
  private debugLog: CacheEventData[] = [];
  private performanceLog: Array<{
    timestamp: number;
    operation: string;
    duration: number;
    success: boolean;
  }> = [];
  
  private maxLogSize = 1000;
  private alertThresholds = {
    lowHitRate: 50, // Below 50% hit rate
    highMemoryUsage: 80, // Above 80% memory usage
    slowResponse: 1000, // Above 1000ms response time
    highErrorRate: 10 // Above 10% error rate
  };

  private monitoringInterval: number | null = null;
  private isMonitoring = false;

  constructor() {
    this.setupEventListeners();
  }

  /**
   * Start performance monitoring
   */
  startMonitoring(intervalMs = 30000): void {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.monitoringInterval = window.setInterval(() => {
      this.collectMetrics();
      this.checkAlerts();
    }, intervalMs);

    logger.info('Cache monitoring started', {
      service: 'cache-monitor',
      intervalMs,
    });
  }

  /**
   * Stop performance monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    this.isMonitoring = false;
    logger.info('Cache monitoring stopped', {
      service: 'cache-monitor',
    });
  }

  /**
   * Get current performance metrics
   */
  async getMetrics(strategy?: CacheStrategy): Promise<CachePerformanceMetrics> {
    const stats = await cacheManager.getStats(strategy);
    const totalRequests = stats.hits + stats.misses;
    
    const metrics: CachePerformanceMetrics = {
      hitRate: totalRequests > 0 ? (stats.hits / totalRequests) * 100 : 0,
      missRate: totalRequests > 0 ? (stats.misses / totalRequests) * 100 : 0,
      averageResponseTime: this.calculateAverageResponseTime(),
      totalRequests,
      cacheSize: stats.size,
      memoryUsage: await this.getMemoryUsage(),
      storageQuota: await this.getStorageQuota(),
      lastOptimized: this.getLastOptimizedTime(),
      errorRate: this.calculateErrorRate()
    };

    if (strategy) {
      this.metrics.set(strategy, metrics);
    }

    return metrics;
  }

  /**
   * Get detailed cache statistics
   */
  async getDetailedStats(): Promise<{
    overall: CachePerformanceMetrics;
    byStrategy: Record<CacheStrategy, CachePerformanceMetrics>;
    timeline: Array<{ timestamp: number; metrics: CachePerformanceMetrics }>;
  }> {
    const strategies: CacheStrategy[] = ['memory', 'localStorage', 'sessionStorage', 'indexedDB', 'hybrid'];
    const byStrategy = {} as Record<CacheStrategy, CachePerformanceMetrics>;

    for (const strategy of strategies) {
      byStrategy[strategy] = await this.getMetrics(strategy);
    }

    const overall = await this.getMetrics();
    
    return {
      overall,
      byStrategy,
      timeline: this.getMetricsTimeline()
    };
  }

  /**
   * Get cache debug information for a specific key
   */
  async getDebugInfo(configKey: string, key: string): Promise<CacheDebugInfo | null> {
    try {
      // This would need to be implemented in the cache providers
      // For now, return basic info
      const exists = await cacheManager.has(configKey as any, key);
      if (!exists) return null;

      return {
        key,
        strategy: 'hybrid', // Default, would need to detect actual strategy
        size: 0, // Would need to calculate
        ttl: 0, // Would need to get from entry
        age: 0, // Would need to calculate
        hitCount: 0, // Would need to track
        lastAccess: Date.now(),
        dependencies: [],
        metadata: {}
      };
    } catch (error) {
      logger.error('Failed to get debug info', {
        service: 'cache-monitor',
        configKey,
        key,
        errorType: (error as Error).name,
      }, error as Error);
      return null;
    }
  }

  /**
   * Get current alerts
   */
  getAlerts(unresolved = true): CacheAlert[] {
    return this.alerts.filter(alert => !unresolved || !alert.resolved);
  }

  /**
   * Resolve an alert
   */
  resolveAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
    }
  }

  /**
   * Get debug log
   */
  getDebugLog(limit = 100): CacheEventData[] {
    return this.debugLog.slice(-limit);
  }

  /**
   * Get performance log
   */
  getPerformanceLog(limit = 100): Array<{
    timestamp: number;
    operation: string;
    duration: number;
    success: boolean;
  }> {
    return this.performanceLog.slice(-limit);
  }

  /**
   * Clear logs and metrics
   */
  clearLogs(): void {
    this.debugLog = [];
    this.performanceLog = [];
    this.alerts = this.alerts.filter(a => !a.resolved);
    logger.info('Cache logs cleared', {
      service: 'cache-monitor',
    });
  }

  /**
   * Export monitoring data for analysis
   */
  async exportData(): Promise<{
    metrics: Record<string, CachePerformanceMetrics>;
    alerts: CacheAlert[];
    debugLog: CacheEventData[];
    performanceLog: Array<{
      timestamp: number;
      operation: string;
      duration: number;
      success: boolean;
    }>;
    exportedAt: number;
  }> {
    const detailedStats = await this.getDetailedStats();
    
    return {
      metrics: {
        overall: detailedStats.overall,
        ...detailedStats.byStrategy
      },
      alerts: this.alerts,
      debugLog: this.debugLog,
      performanceLog: this.performanceLog,
      exportedAt: Date.now()
    };
  }

  /**
   * Analyze cache performance and provide recommendations
   */
  async analyzePerformance(): Promise<{
    score: number; // 0-100
    recommendations: Array<{
      type: 'performance' | 'memory' | 'strategy';
      priority: 'high' | 'medium' | 'low';
      description: string;
      action: string;
    }>;
    summary: string;
  }> {
    const metrics = await this.getMetrics();
    const recommendations: Array<{
      type: 'performance' | 'memory' | 'strategy';
      priority: 'high' | 'medium' | 'low';
      description: string;
      action: string;
    }> = [];

    let score = 100;

    // Analyze hit rate
    if (metrics.hitRate < 70) {
      score -= 20;
      recommendations.push({
        type: 'performance',
        priority: 'high',
        description: `Low cache hit rate: ${metrics.hitRate.toFixed(1)}%`,
        action: 'Review cache TTL settings and invalidation strategies'
      });
    }

    // Analyze memory usage
    if (metrics.memoryUsage > 80) {
      score -= 15;
      recommendations.push({
        type: 'memory',
        priority: 'high',
        description: `High memory usage: ${metrics.memoryUsage.toFixed(1)}%`,
        action: 'Run cache cleanup or increase storage limits'
      });
    }

    // Analyze response time
    if (metrics.averageResponseTime > 100) {
      score -= 10;
      recommendations.push({
        type: 'performance',
        priority: 'medium',
        description: `Slow average response time: ${metrics.averageResponseTime}ms`,
        action: 'Consider using faster storage strategies or optimizing data size'
      });
    }

    // Analyze error rate
    if (metrics.errorRate > 5) {
      score -= 15;
      recommendations.push({
        type: 'performance',
        priority: 'high',
        description: `High error rate: ${metrics.errorRate.toFixed(1)}%`,
        action: 'Investigate cache failures and improve error handling'
      });
    }

    // Generate summary
    let summary = 'Cache performance is ';
    if (score >= 90) summary += 'excellent';
    else if (score >= 80) summary += 'good';
    else if (score >= 70) summary += 'fair';
    else if (score >= 60) summary += 'poor';
    else summary += 'critical';

    summary += `. Hit rate: ${metrics.hitRate.toFixed(1)}%, Memory usage: ${metrics.memoryUsage.toFixed(1)}%`;

    return {
      score: Math.max(0, score),
      recommendations,
      summary
    };
  }

  // Private methods

  private setupEventListeners(): void {
    cacheManager.addEventListener((event) => {
      this.debugLog.push(event);
      
      // Trim log if too large
      if (this.debugLog.length > this.maxLogSize) {
        this.debugLog = this.debugLog.slice(-this.maxLogSize);
      }

      // Record performance metrics
      this.recordPerformanceEvent(event);
    });
  }

  private recordPerformanceEvent(event: CacheEventData): void {
    const performanceEntry = {
      timestamp: event.timestamp,
      operation: event.action,
      duration: 0, // Would need to be calculated from start/end times
      success: event.hit !== false // Assume success unless it's a miss
    };

    this.performanceLog.push(performanceEntry);

    // Trim log if too large
    if (this.performanceLog.length > this.maxLogSize) {
      this.performanceLog = this.performanceLog.slice(-this.maxLogSize);
    }
  }

  private async collectMetrics(): Promise<void> {
    try {
      await this.getMetrics();
    } catch (error) {
      logger.error('Failed to collect cache metrics', {
        service: 'cache-monitor',
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  private async checkAlerts(): Promise<void> {
    const metrics = await this.getMetrics();

    // Check hit rate
    if (metrics.hitRate < this.alertThresholds.lowHitRate) {
      this.addAlert({
        type: 'warning',
        message: `Low cache hit rate: ${metrics.hitRate.toFixed(1)}%`,
        metadata: { hitRate: metrics.hitRate }
      });
    }

    // Check memory usage
    if (metrics.memoryUsage > this.alertThresholds.highMemoryUsage) {
      this.addAlert({
        type: 'warning',
        message: `High memory usage: ${metrics.memoryUsage.toFixed(1)}%`,
        metadata: { memoryUsage: metrics.memoryUsage }
      });
    }

    // Check response time
    if (metrics.averageResponseTime > this.alertThresholds.slowResponse) {
      this.addAlert({
        type: 'warning',
        message: `Slow cache response: ${metrics.averageResponseTime}ms`,
        metadata: { responseTime: metrics.averageResponseTime }
      });
    }

    // Check error rate
    if (metrics.errorRate > this.alertThresholds.highErrorRate) {
      this.addAlert({
        type: 'error',
        message: `High cache error rate: ${metrics.errorRate.toFixed(1)}%`,
        metadata: { errorRate: metrics.errorRate }
      });
    }
  }

  private addAlert(alert: Omit<CacheAlert, 'id' | 'timestamp' | 'resolved'>): void {
    // Check if similar alert already exists
    const existingAlert = this.alerts.find(a => 
      !a.resolved && 
      a.type === alert.type && 
      a.message === alert.message
    );

    if (existingAlert) {
      // Update timestamp of existing alert
      existingAlert.timestamp = Date.now();
      return;
    }

    // Add new alert
    const newAlert: CacheAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      resolved: false,
      ...alert
    };

    this.alerts.push(newAlert);

    // Trim alerts if too many
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(-100);
    }
  }

  private calculateAverageResponseTime(): number {
    const recentEntries = this.performanceLog.slice(-50);
    if (recentEntries.length === 0) return 0;

    const totalDuration = recentEntries.reduce((sum, entry) => sum + entry.duration, 0);
    return totalDuration / recentEntries.length;
  }

  private async getMemoryUsage(): Promise<number> {
    try {
      if ('memory' in performance && typeof performance.memory === 'object' && performance.memory) {
        const memory = performance.memory as {
          usedJSHeapSize?: number;
          jsHeapSizeLimit?: number;
        };
        if (memory.usedJSHeapSize && memory.jsHeapSizeLimit) {
          return (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100;
        }
      }
    } catch (error) {
      logger.warn('Failed to get memory usage', {
        service: 'cache-monitor',
        errorType: (error as Error).name,
      });
    }
    return 0;
  }

  private async getStorageQuota(): Promise<number> {
    try {
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        if (estimate.quota && estimate.usage) {
          return (estimate.usage / estimate.quota) * 100;
        }
      }
    } catch (error) {
      logger.warn('Failed to get storage quota', {
        service: 'cache-monitor',
        errorType: (error as Error).name,
      });
    }
    return 0;
  }

  private getLastOptimizedTime(): number {
    // This would need to be tracked by the cache manager
    return 0;
  }

  private calculateErrorRate(): number {
    const recentEntries = this.performanceLog.slice(-100);
    if (recentEntries.length === 0) return 0;

    const errorCount = recentEntries.filter(entry => !entry.success).length;
    return (errorCount / recentEntries.length) * 100;
  }

  private getMetricsTimeline(): Array<{ timestamp: number; metrics: CachePerformanceMetrics }> {
    // This would need to be implemented to track metrics over time
    return [];
  }
}

// Singleton instance
export const cacheMonitor = new CacheMonitor();

// Auto-start monitoring in development
if (import.meta.env.DEV) {
  cacheMonitor.startMonitoring(10000); // 10 seconds in dev
}
