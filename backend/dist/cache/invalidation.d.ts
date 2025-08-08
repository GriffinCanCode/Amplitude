import { CacheManager } from './cache-manager';
import { CacheKey } from './types';
/**
 * Advanced Cache Invalidation System
 * Handles complex invalidation patterns and distributed cache coordination
 */
export declare class CacheInvalidationManager {
    private cache;
    private invalidationQueue;
    private processingQueue;
    private logger;
    constructor(cacheManager: CacheManager);
    /**
     * Invalidate cache entries based on patterns
     */
    invalidatePattern(namespace: string, pattern: string, options?: {
        immediate?: boolean;
    }): Promise<number>;
    /**
     * Invalidate specific cache key
     */
    invalidateKey(key: CacheKey, options?: {
        immediate?: boolean;
        broadcast?: boolean;
    }): Promise<boolean>;
    /**
     * Invalidate all cache entries in a namespace
     */
    invalidateNamespace(namespace: string, options?: {
        immediate?: boolean;
        broadcast?: boolean;
    }): Promise<number>;
    /**
     * Smart invalidation based on data relationships
     */
    smartInvalidate(context: {
        type: 'song' | 'audio' | 'user' | 'progression';
        id?: string;
        related?: string[];
        cascade?: boolean;
    }): Promise<void>;
    /**
     * Time-based invalidation scheduler
     */
    scheduleInvalidation(key: CacheKey, delay: number, options?: {
        recurring?: boolean;
        interval?: number;
    }): NodeJS.Timeout;
    /**
     * Dependency-based invalidation
     * Invalidate cache entries that depend on other entries
     */
    invalidateDependencies(_sourceKey: CacheKey, dependencies: Array<{
        namespace: string;
        pattern?: string;
        key?: string;
    }>): Promise<void>;
    /**
     * Conditional invalidation
     * Only invalidate if certain conditions are met
     */
    conditionalInvalidate(key: CacheKey, condition: () => Promise<boolean> | boolean, options?: {
        immediate?: boolean;
    }): Promise<boolean>;
    /**
     * Bulk invalidation with batching
     */
    bulkInvalidate(keys: CacheKey[], options?: {
        batchSize?: number;
        immediate?: boolean;
    }): Promise<number>;
    /**
     * Tag-based invalidation
     * Invalidate all cache entries with specific tags
     */
    invalidateByTags(tags: string[], options?: {
        immediate?: boolean;
    }): Promise<void>;
    /**
     * Process invalidation queue
     */
    private processInvalidation;
    /**
     * Start the background queue processor
     */
    private startQueueProcessor;
    /**
     * Get invalidation queue stats
     */
    getQueueStats(): {
        queueLength: number;
        processing: boolean;
    };
    /**
     * Clear invalidation queue
     */
    clearQueue(): void;
}
/**
 * Factory function to create invalidation manager
 */
export declare function createInvalidationManager(cacheManager: CacheManager): CacheInvalidationManager;
//# sourceMappingURL=invalidation.d.ts.map