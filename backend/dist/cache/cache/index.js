/**
 * Cache System Entry Point
 * Exports all cache components for easy importing
 */
// Core cache components
export { default as RedisClient } from './redis-client';
export { CacheManager } from './cache-manager';
export { ServiceCache, serviceCache } from './service-cache';
export { CacheMiddleware, cacheMiddleware } from './middleware';
// Advanced features
export { CacheStrategies, createCacheStrategies } from './strategies';
export { CacheInvalidationManager, createInvalidationManager } from './invalidation';
// Configuration and types
export * from './types';
export * from './cache-config';
// Controllers
export { CacheController, cacheController } from '../controllers/cacheController';
/**
 * Initialize cache system
 * Call this during application startup
 */
export async function initializeCache() {
    try {
        // Connect to Redis
        const redisModule = await import('./redis-client');
        await redisModule.default.connect();
        // Warm up cache with frequently accessed data
        const serviceCacheModule = await import('./service-cache');
        await serviceCacheModule.serviceCache.warmupCache();
        console.log('✅ Cache system initialized successfully');
    }
    catch (error) {
        console.error('❌ Failed to initialize cache system:', error);
        throw error;
    }
}
/**
 * Gracefully shutdown cache system
 * Call this during application shutdown
 */
export async function shutdownCache() {
    try {
        const redisModule = await import('./redis-client');
        await redisModule.default.disconnect();
        console.log('✅ Cache system shutdown completed');
    }
    catch (error) {
        console.error('❌ Error during cache shutdown:', error);
        throw error;
    }
}
