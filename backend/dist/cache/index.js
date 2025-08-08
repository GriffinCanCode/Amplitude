/**
 * Cache System Entry Point
 * Exports all cache components for easy importing
 */
import { createChildLogger, LogContext } from '../config/logger';
const logger = createChildLogger({ context: LogContext.CACHE, component: 'CacheSystem' });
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
        // Check if Redis is available first
        const { execSync } = await import('child_process');
        try {
            execSync('redis-cli ping', { timeout: 1000, stdio: 'ignore' });
        }
        catch {
            logger.warn('Redis not available, running without cache');
            return;
        }
        // Connect to Redis (singleton will handle duplicate connection attempts)
        const redisModule = await import('./redis-client');
        const redisClient = redisModule.default;
        // Only attempt connection if not already connected
        if (!(await redisClient.ping())) {
            await redisClient.connect();
        }
        else {
            logger.debug('Redis already connected, skipping connection attempt');
        }
        // Warm up cache with frequently accessed data
        const serviceCacheModule = await import('./service-cache');
        await serviceCacheModule.serviceCache.warmupCache();
        logger.info('Cache system initialized successfully');
    }
    catch (error) {
        logger.warn({ err: error }, 'Failed to initialize cache system, continuing without cache');
        // Don't throw error, just continue without cache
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
        logger.info('Cache system shutdown completed');
    }
    catch (error) {
        logger.error({ err: error }, 'Error during cache shutdown');
        throw error;
    }
}
//# sourceMappingURL=index.js.map