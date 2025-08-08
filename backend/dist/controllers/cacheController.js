import { serviceCache } from '../cache/service-cache';
import RedisClient from '../cache/redis-client';
/**
 * Cache Management Controller
 * Provides endpoints for cache monitoring, metrics, and management
 */
export class CacheController {
    /**
     * Get cache health status
     */
    async getHealth(request, reply) {
        try {
            const isConnected = await RedisClient.ping();
            const redisInfo = await RedisClient.getInfo();
            request.logger.info({
                operation: 'cache_health_check',
                connected: isConnected,
                hitRate: redisInfo.hitRate,
            }, 'Cache health check performed');
            reply.status(200).send({
                success: true,
                data: {
                    status: isConnected ? 'healthy' : 'unhealthy',
                    connected: isConnected,
                    redis: redisInfo,
                    timestamp: new Date().toISOString(),
                },
            });
        }
        catch (error) {
            request.logger.error({
                operation: 'cache_health_check',
                err: error,
            }, 'Cache health check failed');
            reply.status(503).send({
                success: false,
                error: 'Cache service unavailable',
                details: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
    /**
     * Get cache metrics and statistics
     */
    async getMetrics(request, reply) {
        try {
            const stats = await serviceCache.getCacheStats();
            const redisInfo = await RedisClient.getInfo();
            request.logger.info({
                operation: 'get_cache_metrics',
                overallHitRate: stats.overall.hitRate,
                totalOperations: stats.overall.totalOperations,
            }, 'Cache metrics retrieved');
            reply.status(200).send({
                success: true,
                data: {
                    application: stats,
                    redis: redisInfo,
                    timestamp: new Date().toISOString(),
                },
            });
        }
        catch (error) {
            request.logger.error({
                operation: 'get_cache_metrics',
                err: error,
            }, 'Failed to retrieve cache metrics');
            reply.status(500).send({
                success: false,
                error: 'Failed to retrieve cache metrics',
            });
        }
    }
    /**
     * Clear cache by namespace
     */
    async clearNamespace(request, reply) {
        try {
            const { namespace } = request.params;
            if (!namespace) {
                reply.status(400).send({
                    success: false,
                    error: 'Namespace parameter is required',
                });
                return;
            }
            request.logger.warn({
                operation: 'clear_cache_namespace',
                namespace,
            }, `Clearing cache namespace: ${namespace}`);
            const cacheManager = serviceCache.getCacheManager();
            const clearedCount = await cacheManager.clearNamespace(namespace);
            request.logger.info({
                operation: 'clear_cache_namespace',
                namespace,
                clearedCount,
            }, `Cleared ${clearedCount} keys from namespace: ${namespace}`);
            reply.status(200).send({
                success: true,
                data: {
                    namespace,
                    clearedKeys: clearedCount,
                    timestamp: new Date().toISOString(),
                },
            });
        }
        catch (error) {
            const namespace = request.params?.namespace;
            request.logger.error({
                operation: 'clear_cache_namespace',
                namespace,
                err: error,
            }, `Failed to clear cache namespace: ${namespace}`);
            reply.status(500).send({
                success: false,
                error: 'Failed to clear cache namespace',
            });
        }
    }
    /**
     * Warm up cache with frequently accessed data
     */
    async warmupCache(request, reply) {
        try {
            request.logger.info({
                operation: 'cache_warmup',
            }, 'Starting cache warmup');
            await serviceCache.warmupCache();
            request.logger.info({
                operation: 'cache_warmup',
            }, 'Cache warmup completed successfully');
            reply.status(200).send({
                success: true,
                data: {
                    message: 'Cache warmup completed',
                    timestamp: new Date().toISOString(),
                },
            });
        }
        catch (error) {
            request.logger.error({
                operation: 'cache_warmup',
                err: error,
            }, 'Cache warmup failed');
            reply.status(500).send({
                success: false,
                error: 'Cache warmup failed',
            });
        }
    }
    /**
     * Get cache keys for a specific namespace
     */
    async getNamespaceKeys(request, reply) {
        try {
            const { namespace } = request.params;
            const { limit = '100' } = request.query;
            if (!namespace) {
                reply.status(400).send({
                    success: false,
                    error: 'Namespace parameter is required',
                });
                return;
            }
            const cacheManager = serviceCache.getCacheManager();
            const keys = await cacheManager.getNamespaceKeys(namespace);
            const limitedKeys = keys.slice(0, parseInt(limit));
            request.logger.info({
                operation: 'get_namespace_keys',
                namespace,
                totalKeys: keys.length,
                returnedKeys: limitedKeys.length,
            }, `Retrieved ${limitedKeys.length} keys from namespace: ${namespace}`);
            reply.status(200).send({
                success: true,
                data: {
                    namespace,
                    keys: limitedKeys,
                    totalKeys: keys.length,
                    limit: parseInt(limit),
                    timestamp: new Date().toISOString(),
                },
            });
        }
        catch (error) {
            const namespace = request.params?.namespace;
            request.logger.error({
                operation: 'get_namespace_keys',
                namespace,
                err: error,
            }, `Failed to get keys for namespace: ${namespace}`);
            reply.status(500).send({
                success: false,
                error: 'Failed to retrieve namespace keys',
            });
        }
    }
    /**
     * Invalidate specific cache entries
     */
    async invalidateCache(request, reply) {
        try {
            const { namespace, key, pattern } = request.body;
            if (!namespace) {
                reply.status(400).send({
                    success: false,
                    error: 'Namespace is required',
                });
                return;
            }
            request.logger.info({
                operation: 'invalidate_cache',
                namespace,
                key,
                pattern,
            }, 'Invalidating cache entries');
            const cacheManager = serviceCache.getCacheManager();
            await cacheManager.invalidate({
                namespace,
                ...(key && { key }),
                ...(pattern && { pattern }),
                timestamp: Date.now(),
            });
            request.logger.info({
                operation: 'invalidate_cache',
                namespace,
                key,
                pattern,
            }, 'Cache invalidation completed');
            reply.status(200).send({
                success: true,
                data: {
                    namespace,
                    key,
                    pattern,
                    message: 'Cache invalidation completed',
                    timestamp: new Date().toISOString(),
                },
            });
        }
        catch (error) {
            request.logger.error({
                operation: 'invalidate_cache',
                err: error,
            }, 'Cache invalidation failed');
            reply.status(500).send({
                success: false,
                error: 'Cache invalidation failed',
            });
        }
    }
    /**
     * Get cache configuration
     */
    async getConfiguration(request, reply) {
        try {
            const config = {
                redis: {
                    host: process.env.REDIS_HOST || 'localhost',
                    port: process.env.REDIS_PORT || '6379',
                    maxMemory: process.env.REDIS_MAX_MEMORY || '256mb',
                },
                strategies: {
                    songSearch: 'cache-aside',
                    audioAnalysis: 'cache-aside',
                    popularSongs: 'cache-aside',
                    chordProgressions: 'cache-aside',
                },
                ttl: {
                    default: 3600,
                    audioAnalysis: 86400,
                    tabData: 604800,
                    progressions: 2592000,
                },
            };
            reply.status(200).send({
                success: true,
                data: config,
            });
        }
        catch (error) {
            request.logger.error({
                operation: 'get_cache_configuration',
                err: error,
            }, 'Failed to get cache configuration');
            reply.status(500).send({
                success: false,
                error: 'Failed to get cache configuration',
            });
        }
    }
}
export const cacheController = new CacheController();
//# sourceMappingURL=cacheController.js.map