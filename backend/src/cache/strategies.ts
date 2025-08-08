import { createChildLogger, LogContext } from '@/config/logger';
import { CacheManager } from './cache-manager';
import { CacheKey, CacheOptions } from './types';

/**
 * Cache Strategy Implementations
 * Provides different caching patterns for various use cases
 */
export class CacheStrategies {
  private cache: CacheManager;
  private logger = createChildLogger({ context: LogContext.CACHE, component: 'CacheStrategies' });

  constructor(cacheManager: CacheManager) {
    this.cache = cacheManager;
  }

  /**
   * Cache-Aside Strategy (Lazy Loading)
   * Application manages cache explicitly
   * Best for: Read-heavy workloads with unpredictable access patterns
   */
  async cacheAside<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    options?: CacheOptions
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.cache.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    // Cache miss - fetch from source
    const data = await fetchFunction();
    
    // Store in cache for future requests
    await this.cache.set(key, data, options);
    
    return data;
  }

  /**
   * Write-Through Strategy
   * Write to cache and database simultaneously
   * Best for: Data that must always be consistent
   */
  async writeThrough<T>(
    key: CacheKey,
    data: T,
    persistFunction: (data: T) => Promise<T>,
    options?: CacheOptions
  ): Promise<T> {
    // Write to both cache and database simultaneously
    const [persistedData] = await Promise.all([
      persistFunction(data),
      this.cache.set(key, data, options)
    ]);

    return persistedData;
  }

  /**
   * Write-Behind Strategy (Write-Back)
   * Write to cache immediately, database later
   * Best for: High-write workloads where eventual consistency is acceptable
   */
  async writeBehind<T>(
    key: CacheKey,
    data: T,
    persistFunction: (data: T) => Promise<T>,
    options?: CacheOptions & { writeDelay?: number }
  ): Promise<T> {
    // Write to cache immediately
    await this.cache.set(key, data, options);

    // Schedule database write for later (non-blocking)
    const writeDelay = options?.writeDelay || 1000; // 1 second default
    setImmediate(async () => {
      try {
        await new Promise(resolve => setTimeout(resolve, writeDelay));
        await persistFunction(data);
      } catch (error) {
        this.logger.error({ err: error, key: this.cache.formatKey(key) }, 'Write-behind persistence failed');
        // Could implement retry logic or dead letter queue here
      }
    });

    return data;
  }

  /**
   * Read-Through Strategy
   * Cache automatically loads data on miss
   * Best for: Predictable access patterns with expensive data loading
   */
  async readThrough<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    options?: CacheOptions
  ): Promise<T> {
    // This is essentially the same as cache-aside but with the cache
    // managing the loading logic internally
    return this.cacheAside(key, fetchFunction, options);
  }

  /**
   * Refresh-Ahead Strategy
   * Proactively refresh cache before expiration
   * Best for: Frequently accessed data with predictable refresh patterns
   */
  async refreshAhead<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    options?: CacheOptions & { refreshThreshold?: number }
  ): Promise<T> {
    const cached = await this.cache.get<T>(key);
    
    if (cached !== null) {
      // Schedule background refresh (non-blocking)
      setImmediate(async () => {
        try {
          const freshData = await fetchFunction();
          await this.cache.set(key, freshData, options);
        } catch (error) {
          this.logger.error({ err: error, key: this.cache.formatKey(key) }, 'Refresh-ahead failed');
        }
      });
      
      return cached;
    }

    // Cache miss - fetch and store
    const data = await fetchFunction();
    await this.cache.set(key, data, options);
    return data;
  }

  /**
   * Time-Based Invalidation Strategy
   * Automatically invalidate cache entries based on time patterns
   */
  async timeBasedCache<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    options?: CacheOptions & { 
      invalidateAt?: Date;
      refreshInterval?: number;
    }
  ): Promise<T> {
    const cached = await this.cache.get<T>(key);
    
    if (cached !== null) {
      return cached;
    }

    const data = await fetchFunction();
    await this.cache.set(key, data, options);

    // Schedule invalidation if specified
    if (options?.invalidateAt) {
      const delay = options.invalidateAt.getTime() - Date.now();
      if (delay > 0) {
        setTimeout(async () => {
          await this.cache.del(key);
        }, delay);
      }
    }

    // Schedule periodic refresh if specified
    if (options?.refreshInterval) {
      const interval = setInterval(async () => {
        try {
          const freshData = await fetchFunction();
          await this.cache.set(key, freshData, options);
        } catch (error) {
          this.logger.error({ err: error, key: this.cache.formatKey(key) }, 'Periodic refresh failed');
          clearInterval(interval);
        }
      }, options.refreshInterval);

      // Clean up interval on process exit
      process.on('exit', () => clearInterval(interval));
    }

    return data;
  }

  /**
   * Multi-Level Cache Strategy
   * Use multiple cache layers (L1: memory, L2: Redis, L3: database)
   */
  async multiLevelCache<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    options?: CacheOptions & {
      l1Cache?: Map<string, { data: T; expiry: number }>;
      l1TTL?: number;
    }
  ): Promise<T> {
    const keyString = this.cache.formatKey(key);
    const l1Cache = options?.l1Cache || new Map();
    const l1TTL = options?.l1TTL || 300; // 5 minutes for L1

    // Check L1 cache (memory)
    const l1Entry = l1Cache.get(keyString);
    if (l1Entry && l1Entry.expiry > Date.now()) {
      return l1Entry.data;
    }

    // Check L2 cache (Redis)
    const l2Data = await this.cache.get<T>(key);
    if (l2Data !== null) {
      // Store in L1 for faster future access
      l1Cache.set(keyString, {
        data: l2Data,
        expiry: Date.now() + (l1TTL * 1000)
      });
      return l2Data;
    }

    // Cache miss - fetch from L3 (database/source)
    const data = await fetchFunction();
    
    // Store in both L1 and L2
    await this.cache.set(key, data, options);
    l1Cache.set(keyString, {
      data,
      expiry: Date.now() + (l1TTL * 1000)
    });

    return data;
  }

  /**
   * Conditional Cache Strategy
   * Only cache data that meets certain conditions
   */
  async conditionalCache<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    shouldCache: (data: T) => boolean,
    options?: CacheOptions
  ): Promise<T> {
    const cached = await this.cache.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const data = await fetchFunction();
    
    // Only cache if condition is met
    if (shouldCache(data)) {
      await this.cache.set(key, data, options);
    }

    return data;
  }

  /**
   * Batch Cache Strategy
   * Efficiently handle multiple cache operations
   */
  async batchCache<T>(
    operations: Array<{
      key: CacheKey;
      fetchFunction: () => Promise<T>;
      options?: CacheOptions;
    }>
  ): Promise<T[]> {
    // Get all keys that exist in cache
    const keys = operations.map(op => op.key);
    const cachedResults = await this.cache.mget<T>(keys);
    
    // Identify which operations need to fetch data
    const uncachedOps: Array<{ index: number; operation: { key: CacheKey; fetchFunction: () => Promise<T>; options?: CacheOptions } }> = [];
    const results: T[] = [];
    
    cachedResults.forEach((cached, index) => {
      if (cached !== null) {
        results[index] = cached;
      } else {
        const operation = operations[index];
        if (operation) {
          uncachedOps.push({ index, operation });
        }
      }
    });

    // Fetch uncached data in parallel
    if (uncachedOps.length > 0) {
      const fetchPromises = uncachedOps.map(async ({ index, operation }) => {
        const data = await operation.fetchFunction();
        results[index] = data;
        return { key: operation.key, data, options: operation.options };
      });

      const freshData = await Promise.all(fetchPromises);
      
      // Batch store the fresh data
      await this.cache.mset(freshData.map(({ key, data, options }) => ({
        key,
        value: data,
        options: options || {}
      })));
    }

    return results;
  }

  /**
   * Circuit Breaker Cache Strategy
   * Fallback to cache when external service is down
   */
  async circuitBreakerCache<T>(
    key: CacheKey,
    fetchFunction: () => Promise<T>,
    options?: CacheOptions & {
      maxFailures?: number;
      resetTimeout?: number;
    }
  ): Promise<T> {
    const maxFailures = options?.maxFailures || 5;
    const resetTimeout = options?.resetTimeout || 60000; // 1 minute
    
    // This would typically use a proper circuit breaker library
    // For simplicity, we'll implement basic failure tracking
    const failureKey = `failures:${this.cache.formatKey(key)}`;
    
    try {
      // Try to fetch fresh data
      const data = await fetchFunction();
      
      // Reset failure count on success
      await this.cache.del(this.cache.generateKey('circuit', failureKey));
      await this.cache.set(key, data, options);
      
      return data;
    } catch (error) {
      // Increment failure count
      const failures = await this.cache.get<number>(
        this.cache.generateKey('circuit', failureKey)
      ) || 0;
      
      await this.cache.set(
        this.cache.generateKey('circuit', failureKey),
        failures + 1,
        { ttl: Math.floor(resetTimeout / 1000) }
      );

      // If we've exceeded max failures, use cached data
      if (failures >= maxFailures) {
        const cached = await this.cache.get<T>(key);
        if (cached !== null) {
          this.logger.warn({ key: this.cache.formatKey(key) }, 'Circuit breaker open, serving stale data');
          return cached;
        }
      }
      
      // Re-throw error if no cached fallback available
      throw error;
    }
  }
}

/**
 * Factory function to create strategy instance
 */
export function createCacheStrategies(cacheManager: CacheManager): CacheStrategies {
  return new CacheStrategies(cacheManager);
}
