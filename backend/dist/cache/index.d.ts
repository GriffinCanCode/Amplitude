/**
 * Cache System Entry Point
 * Exports all cache components for easy importing
 */
export { default as RedisClient } from './redis-client';
export { CacheManager } from './cache-manager';
export { ServiceCache, serviceCache } from './service-cache';
export { CacheMiddleware, cacheMiddleware } from './middleware';
export { CacheStrategies, createCacheStrategies } from './strategies';
export { CacheInvalidationManager, createInvalidationManager } from './invalidation';
export * from './types';
export * from './cache-config';
export { CacheController, cacheController } from '../controllers/cacheController';
/**
 * Initialize cache system
 * Call this during application startup
 */
export declare function initializeCache(): Promise<void>;
/**
 * Gracefully shutdown cache system
 * Call this during application shutdown
 */
export declare function shutdownCache(): Promise<void>;
//# sourceMappingURL=index.d.ts.map