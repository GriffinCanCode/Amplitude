/**
 * Cache Manager
 * Central cache management system with intelligent routing and invalidation
 * Provides a unified interface for all caching operations
 */

import type { 
  CacheProvider, 
  CacheStats, 
  CacheStrategy,
  CacheEventListener,
  CacheEventData,
  CacheConfigKey
} from './types';
import { CACHE_CONFIGS } from './types';
import { MemoryCacheProvider } from './providers/memory-cache';
import { StorageCacheProvider } from './providers/storage-cache';
import { IndexedDBCacheProvider } from './providers/indexeddb-cache';
import { HybridCacheProvider } from './providers/hybrid-cache';
import { logger } from '@/services/logger';

// Create cache-specific logger
const cacheLogger = logger.child({ 
  component: 'CacheManager',
  feature: 'cache'
});

export class CacheManager {
  private providers: Map<CacheStrategy, CacheProvider> = new Map();
  private eventListeners: Set<CacheEventListener> = new Set();
  
  // Background tasks
  private cleanupInterval: number | null = null;
  private optimizeInterval: number | null = null;

  constructor() {
    cacheLogger.debug('Initializing CacheManager');
    this.initializeProviders();
    this.startBackgroundTasks();
    cacheLogger.info('CacheManager initialized successfully', {
      providersCount: this.providers.size,
      backgroundTasksEnabled: true,
    });
  }

  /**
   * Initialize all cache providers
   */
  private initializeProviders(): void {
    this.providers.set('memory', new MemoryCacheProvider());
    this.providers.set('localStorage', new StorageCacheProvider('localStorage'));
    this.providers.set('sessionStorage', new StorageCacheProvider('sessionStorage'));
    this.providers.set('indexedDB', new IndexedDBCacheProvider());
    this.providers.set('hybrid', new HybridCacheProvider());
  }

  /**
   * Get data from cache using predefined configuration
   */
  async get<T>(configKey: CacheConfigKey, key: string): Promise<T | null> {
    const startTime = performance.now();
    const config = CACHE_CONFIGS[configKey];
    
    cacheLogger.debug('Cache get operation started', {
      configKey,
      key,
      strategy: config.strategy,
    });
    const fullKey = this.buildKey(config.namespace, key);
    const provider = this.getProvider(config.strategy);

    try {
      const entry = await provider.get<T>(fullKey);
      
      this.emitEvent({
        key: fullKey,
        action: 'get',
        timestamp: Date.now(),
        hit: entry !== null
      });

      if (!entry) return null;

      // Handle stale-while-revalidate
      if (config.invalidationStrategy === 'stale-while-revalidate') {
        const age = Date.now() - entry.timestamp;
        const staleThreshold = config.ttl * 0.8; // 80% of TTL
        
        if (age > staleThreshold) {
          // Return stale data immediately and trigger background refresh
          this.scheduleBackgroundRefresh(configKey, key);
        }
      }

      const duration = performance.now() - startTime;
      cacheLogger.debug('Cache get operation completed', {
        configKey,
        key,
        fullKey,
        strategy: config.strategy,
        hit: true,
        duration,
      });
      
      return entry.data;
    } catch (error) {
      const duration = performance.now() - startTime;
      cacheLogger.error('Cache get operation failed', {
        configKey,
        key,
        fullKey,
        strategy: config.strategy,
        duration,
        errorType: (error as Error).name,
      }, error as Error);
      return null;
    }
  }

  /**
   * Set data in cache using predefined configuration
   */
  async set<T>(
    configKey: CacheConfigKey, 
    key: string, 
    data: T,
    options?: { 
      dependencies?: string[]; 
      version?: string; 
      metadata?: Record<string, any> 
    }
  ): Promise<void> {
    const config = CACHE_CONFIGS[configKey];
    const fullKey = this.buildKey(config.namespace, key);
    const provider = this.getProvider(config.strategy);

    try {
      await provider.set(fullKey, data, {
        ...config,
        dependencies: options?.dependencies,
        version: options?.version,
        metadata: options?.metadata
      });

      this.emitEvent({
        key: fullKey,
        action: 'set',
        timestamp: Date.now()
      });
    } catch (error) {
      logger.error('Cache set operation failed', {
        service: 'cache-manager',
        fullKey,
        strategy: config.strategy,
        hasData: !!data,
        ttl: config.ttl,
        errorType: (error as Error).name,
      }, error as Error);
      throw error;
    }
  }

  /**
   * Delete specific cache entry
   */
  async delete(configKey: CacheConfigKey, key: string): Promise<void> {
    const config = CACHE_CONFIGS[configKey];
    const fullKey = this.buildKey(config.namespace, key);
    const provider = this.getProvider(config.strategy);

    try {
      await provider.delete(fullKey);
      
      this.emitEvent({
        key: fullKey,
        action: 'delete',
        timestamp: Date.now()
      });
    } catch (error) {
      logger.error('Cache delete operation failed', {
        service: 'cache-manager',
        fullKey,
        strategy: config.strategy,
        errorType: (error as Error).name,
      }, error as Error);
      throw error;
    }
  }

  /**
   * Clear cache by configuration or namespace
   */
  async clear(configKey?: CacheConfigKey): Promise<void> {
    try {
      if (configKey) {
        const config = CACHE_CONFIGS[configKey];
        const provider = this.getProvider(config.strategy);
        await provider.clear(config.namespace);
      } else {
        // Clear all caches
        await Promise.all(
          Array.from(this.providers.values()).map(provider => provider.clear())
        );
      }

      this.emitEvent({
        key: configKey ? CACHE_CONFIGS[configKey].namespace || 'unknown' : 'all',
        action: 'clear',
        timestamp: Date.now()
      });
    } catch (error) {
      logger.error('Cache clear operation failed', {
        service: 'cache-manager',
        configKey: configKey || 'all',
        errorType: (error as Error).name,
      }, error as Error);
      throw error;
    }
  }

  /**
   * Check if cache entry exists
   */
  async has(configKey: CacheConfigKey, key: string): Promise<boolean> {
    const config = CACHE_CONFIGS[configKey];
    const fullKey = this.buildKey(config.namespace, key);
    const provider = this.getProvider(config.strategy);

    try {
      return await provider.has(fullKey);
    } catch (error) {
      logger.error('Cache has check failed', {
        service: 'cache-manager',
        fullKey,
        strategy: config.strategy,
        errorType: (error as Error).name,
      }, error as Error);
      return false;
    }
  }

  /**
   * Get cache keys matching pattern
   */
  async keys(configKey: CacheConfigKey, pattern?: string): Promise<string[]> {
    const config = CACHE_CONFIGS[configKey];
    const provider = this.getProvider(config.strategy);
    const searchPattern = pattern 
      ? `${config.namespace}:${pattern}`
      : `${config.namespace}:*`;

    try {
      const keys = await provider.keys(searchPattern);
      // Remove namespace prefix from returned keys
      return keys.map(key => key.replace(`${config.namespace}:`, ''));
    } catch (error) {
      logger.error('Cache keys operation failed', {
        service: 'cache-manager',
        searchPattern,
        strategy: config.strategy,
        errorType: (error as Error).name,
      }, error as Error);
      return [];
    }
  }

  /**
   * Invalidate cache entries by dependencies
   */
  async invalidate(dependencies: string[]): Promise<void> {
    try {
      await Promise.all(
        Array.from(this.providers.values()).map(provider => 
          provider.invalidate(dependencies)
        )
      );

      this.emitEvent({
        key: dependencies.join(','),
        action: 'invalidate',
        timestamp: Date.now()
      });
    } catch (error) {
      logger.error('Cache invalidation failed', {
        service: 'cache-manager',
        dependencies,
        errorType: (error as Error).name,
      }, error as Error);
      throw error;
    }
  }

  /**
   * Invalidate cache by version change
   */
  async invalidateByVersion(configKey: CacheConfigKey, newVersion: string): Promise<void> {
    const config = CACHE_CONFIGS[configKey];
    const provider = this.getProvider(config.strategy);
    const keys = await provider.keys(`${config.namespace}:*`);

    try {
      for (const key of keys) {
        const entry = await provider.get(key);
        if (entry && entry.version && entry.version !== newVersion) {
          await provider.delete(key);
        }
      }
    } catch (error) {
      logger.error('Version invalidation failed', {
        service: 'cache-manager',
        configKey,
        errorType: (error as Error).name,
      }, error as Error);
      throw error;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(strategy?: CacheStrategy): Promise<CacheStats> {
    try {
      if (strategy) {
        const provider = this.providers.get(strategy);
        return provider ? await provider.getStats() : this.getEmptyStats();
      }

      // Aggregate stats from all providers
      const allStats = await Promise.all(
        Array.from(this.providers.values()).map(provider => provider.getStats())
      );

      return allStats.reduce((total, stats) => ({
        hits: total.hits + stats.hits,
        misses: total.misses + stats.misses,
        size: total.size + stats.size,
        hitRate: 0, // Will be calculated below
        lastAccess: Math.max(total.lastAccess, stats.lastAccess),
        entries: total.entries + stats.entries
      }), this.getEmptyStats());
    } catch (error) {
      logger.error('Failed to get cache stats', {
        service: 'cache-manager',
        errorType: (error as Error).name,
      }, error as Error);
      return this.getEmptyStats();
    }
  }

  /**
   * Get detailed stats for all cache strategies
   */
  async getDetailedStats(): Promise<Record<CacheStrategy, CacheStats>> {
    const stats: Partial<Record<CacheStrategy, CacheStats>> = {};
    
    for (const [strategy, provider] of this.providers.entries()) {
      try {
        stats[strategy] = await provider.getStats();
      } catch (error) {
        logger.error('Failed to get provider stats', {
          service: 'cache-manager',
          strategy,
          errorType: (error as Error).name,
        }, error as Error);
        stats[strategy] = this.getEmptyStats();
      }
    }

    return stats as Record<CacheStrategy, CacheStats>;
  }

  /**
   * Optimize all caches
   */
  async optimize(): Promise<void> {
    try {
      const hybridProvider = this.providers.get('hybrid') as HybridCacheProvider;
      if (hybridProvider && 'optimize' in hybridProvider) {
        await hybridProvider.optimize();
      }

      // Cleanup expired entries in all providers
      await this.cleanup();
    } catch (error) {
      logger.error('Cache optimization failed', {
        service: 'cache-manager',
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Clean up expired entries
   */
  async cleanup(): Promise<void> {
    try {
      await Promise.all(
        Array.from(this.providers.values()).map(async provider => {
          if ('cleanup' in provider && typeof provider.cleanup === 'function') {
            await provider.cleanup();
          }
        })
      );
    } catch (error) {
      logger.error('Cache cleanup failed', {
        service: 'cache-manager',
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Add event listener
   */
  addEventListener(listener: CacheEventListener): void {
    this.eventListeners.add(listener);
  }

  /**
   * Remove event listener
   */
  removeEventListener(listener: CacheEventListener): void {
    this.eventListeners.delete(listener);
  }

  /**
   * Warm up cache with frequently used data
   */
  async warmup(entries: Array<{
    configKey: CacheConfigKey;
    key: string;
    dataLoader: () => Promise<any>;
  }>): Promise<void> {
    try {
      await Promise.allSettled(
        entries.map(async ({ configKey, key, dataLoader }) => {
          const exists = await this.has(configKey, key);
          if (!exists) {
            const data = await dataLoader();
            await this.set(configKey, key, data);
          }
        })
      );
    } catch (error) {
      logger.error('Cache warmup failed', {
        service: 'cache-manager',
        entriesCount: entries.length,
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Export cache data for debugging
   */
  async exportCache(configKey?: CacheConfigKey): Promise<Record<string, any>> {
    const result: Record<string, any> = {};

    try {
      if (configKey) {
        const keys = await this.keys(configKey);
        for (const key of keys) {
          const data = await this.get(configKey, key);
          result[key] = data;
        }
      } else {
        // Export all caches
        for (const configKey of Object.keys(CACHE_CONFIGS) as CacheConfigKey[]) {
          result[configKey] = await this.exportCache(configKey);
        }
      }
    } catch (error) {
      logger.error('Cache export failed', {
        service: 'cache-manager',
        configKey: configKey || 'all',
        errorType: (error as Error).name,
      }, error as Error);
    }

    return result;
  }

  /**
   * Destroy cache manager and clean up resources
   */
  destroy(): void {
    // Stop background tasks
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    if (this.optimizeInterval) {
      clearInterval(this.optimizeInterval);
      this.optimizeInterval = null;
    }

    // Close database connections
    const indexedDBProvider = this.providers.get('indexedDB') as IndexedDBCacheProvider;
    if (indexedDBProvider) {
      indexedDBProvider.close();
    }

    const hybridProvider = this.providers.get('hybrid') as HybridCacheProvider;
    if (hybridProvider) {
      hybridProvider.close();
    }

    // Clear providers and listeners
    this.providers.clear();
    this.eventListeners.clear();
  }

  // Private methods

  private getProvider(strategy: CacheStrategy): CacheProvider {
    const provider = this.providers.get(strategy);
    if (!provider) {
      throw new Error(`Cache provider for strategy "${strategy}" not found`);
    }
    return provider;
  }

  private buildKey(namespace: string | undefined, key: string): string {
    return namespace ? `${namespace}:${key}` : key;
  }

  private emitEvent(event: CacheEventData): void {
    this.eventListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        logger.error('Cache event listener error', {
          service: 'cache-manager',
          eventAction: event.action,
          errorType: (error as Error).name,
        }, error as Error);
      }
    });
  }

  private getEmptyStats(): CacheStats {
    return {
      hits: 0,
      misses: 0,
      size: 0,
      hitRate: 0,
      lastAccess: 0,
      entries: 0
    };
  }

  private startBackgroundTasks(): void {
    // Cleanup every 5 minutes
    this.cleanupInterval = window.setInterval(() => {
      this.cleanup().catch(error => 
        logger.error('Background cleanup failed', {
          service: 'cache-manager',
          errorType: (error as Error).name,
        }, error as Error)
      );
    }, 5 * 60 * 1000);

    // Optimize every 30 minutes
    this.optimizeInterval = window.setInterval(() => {
      this.optimize().catch(error => 
        logger.error('Background optimization failed', {
          service: 'cache-manager',
          errorType: (error as Error).name,
        }, error as Error)
      );
    }, 30 * 60 * 1000);
  }

  private scheduleBackgroundRefresh(configKey: CacheConfigKey, key: string): void {
    // This would typically trigger a background data refresh
    // Implementation depends on your data fetching strategy
    setTimeout(() => {
      this.emitEvent({
        key: this.buildKey(CACHE_CONFIGS[configKey].namespace, key),
        action: 'invalidate',
        timestamp: Date.now()
      });
    }, 100); // Small delay to ensure stale data is served first
  }
}

// Singleton instance
export const cacheManager = new CacheManager();
