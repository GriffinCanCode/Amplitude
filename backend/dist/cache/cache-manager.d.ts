import { ICache, CacheKey, CacheOptions, CacheMetrics, CacheInvalidationEvent } from './types';
/**
 * Advanced Cache Manager
 * Implements modern caching patterns with Redis backend
 * Features: compression, serialization, pub/sub invalidation, metrics
 */
export declare class CacheManager implements ICache {
    private client;
    private subscriber;
    private publisher;
    private metrics;
    private invalidationCallbacks;
    private logger;
    constructor();
    /**
     * Setup pub/sub for cache invalidation across instances
     */
    private setupInvalidationSubscription;
    /**
     * Handle incoming invalidation events
     */
    private handleInvalidationEvent;
    /**
     * Generate cache key from components
     */
    generateKey(namespace: string, identifier: string, version?: string): CacheKey;
    /**
     * Format cache key for Redis
     */
    formatKey(key: CacheKey): string;
    /**
     * Update metrics for cache operations
     */
    private updateMetrics;
    /**
     * Serialize and optionally compress data
     */
    private serializeData;
    /**
     * Deserialize and optionally decompress data
     */
    private deserializeData;
    /**
     * Get value from cache
     */
    get<T>(key: CacheKey): Promise<T | null>;
    /**
     * Set value in cache
     */
    set<T>(key: CacheKey, value: T, options?: CacheOptions): Promise<void>;
    /**
     * Delete value from cache
     */
    del(key: CacheKey): Promise<boolean>;
    /**
     * Check if key exists
     */
    exists(key: CacheKey): Promise<boolean>;
    /**
     * Get multiple values
     */
    mget<T>(keys: CacheKey[]): Promise<(T | null)[]>;
    /**
     * Set multiple values
     */
    mset<T>(entries: Array<{
        key: CacheKey;
        value: T;
        options?: CacheOptions;
    }>): Promise<void>;
    /**
     * Delete multiple values
     */
    mdel(keys: CacheKey[]): Promise<number>;
    /**
     * Clear entire namespace
     */
    clearNamespace(namespace: string): Promise<number>;
    /**
     * Get keys in namespace
     */
    getNamespaceKeys(namespace: string): Promise<string[]>;
    /**
     * Invalidate cache with pub/sub notification
     */
    invalidate(event: CacheInvalidationEvent): Promise<void>;
    /**
     * Subscribe to invalidation events
     */
    subscribe(callback: (event: CacheInvalidationEvent) => void): Promise<void>;
    /**
     * Get cache metrics
     */
    getMetrics(namespace?: string): Promise<CacheMetrics>;
    /**
     * Ping cache connection
     */
    ping(): Promise<boolean>;
    /**
     * Create cache key with hash for long identifiers
     */
    createHashedKey(namespace: string, longIdentifier: string, version?: string): CacheKey;
    /**
     * Cache-aside pattern helper
     */
    getOrSet<T>(key: CacheKey, fetchFunction: () => Promise<T>, options?: CacheOptions): Promise<T>;
}
//# sourceMappingURL=cache-manager.d.ts.map