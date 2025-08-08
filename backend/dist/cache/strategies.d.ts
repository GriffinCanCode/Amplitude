import { CacheManager } from './cache-manager';
import { CacheKey, CacheOptions } from './types';
/**
 * Cache Strategy Implementations
 * Provides different caching patterns for various use cases
 */
export declare class CacheStrategies {
    private cache;
    private logger;
    constructor(cacheManager: CacheManager);
    /**
     * Cache-Aside Strategy (Lazy Loading)
     * Application manages cache explicitly
     * Best for: Read-heavy workloads with unpredictable access patterns
     */
    cacheAside<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions): Promise<T>;
    /**
     * Write-Through Strategy
     * Write to cache and database simultaneously
     * Best for: Data that must always be consistent
     */
    writeThrough<T>(key: CacheKey, data: T, persistFunction: (data: T) => Promise<T>, options?: CacheOptions): Promise<T>;
    /**
     * Write-Behind Strategy (Write-Back)
     * Write to cache immediately, database later
     * Best for: High-write workloads where eventual consistency is acceptable
     */
    writeBehind<T>(key: CacheKey, data: T, persistFunction: (data: T) => Promise<T>, options?: CacheOptions & {
        writeDelay?: number;
    }): Promise<T>;
    /**
     * Read-Through Strategy
     * Cache automatically loads data on miss
     * Best for: Predictable access patterns with expensive data loading
     */
    readThrough<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions): Promise<T>;
    /**
     * Refresh-Ahead Strategy
     * Proactively refresh cache before expiration
     * Best for: Frequently accessed data with predictable refresh patterns
     */
    refreshAhead<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions & {
        refreshThreshold?: number;
    }): Promise<T>;
    /**
     * Time-Based Invalidation Strategy
     * Automatically invalidate cache entries based on time patterns
     */
    timeBasedCache<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions & {
        invalidateAt?: Date;
        refreshInterval?: number;
    }): Promise<T>;
    /**
     * Multi-Level Cache Strategy
     * Use multiple cache layers (L1: memory, L2: Redis, L3: database)
     */
    multiLevelCache<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions & {
        l1Cache?: Map<string, {
            data: T;
            expiry: number;
        }>;
        l1TTL?: number;
    }): Promise<T>;
    /**
     * Conditional Cache Strategy
     * Only cache data that meets certain conditions
     */
    conditionalCache<T>(key: CacheKey, fetchFunction: () => Promise<T>, shouldCache: (data: T) => boolean, options?: CacheOptions): Promise<T>;
    /**
     * Batch Cache Strategy
     * Efficiently handle multiple cache operations
     */
    batchCache<T>(operations: Array<{
        key: CacheKey;
        fetchFunction: () => Promise<T>;
        options?: CacheOptions;
    }>): Promise<T[]>;
    /**
     * Circuit Breaker Cache Strategy
     * Fallback to cache when external service is down
     */
    circuitBreakerCache<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions & {
        maxFailures?: number;
        resetTimeout?: number;
    }): Promise<T>;
}
/**
 * Factory function to create strategy instance
 */
export declare function createCacheStrategies(cacheManager: CacheManager): CacheStrategies;
//# sourceMappingURL=strategies.d.ts.map