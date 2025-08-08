import { FastifyReply } from 'fastify';
import { LoggedRequest } from '../middleware/logging';
/**
 * Cache Management Controller
 * Provides endpoints for cache monitoring, metrics, and management
 */
export declare class CacheController {
    /**
     * Get cache health status
     */
    getHealth(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Get cache metrics and statistics
     */
    getMetrics(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Clear cache by namespace
     */
    clearNamespace(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Warm up cache with frequently accessed data
     */
    warmupCache(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Get cache keys for a specific namespace
     */
    getNamespaceKeys(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Invalidate specific cache entries
     */
    invalidateCache(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Get cache configuration
     */
    getConfiguration(request: LoggedRequest, reply: FastifyReply): Promise<void>;
}
export declare const cacheController: CacheController;
//# sourceMappingURL=cacheController.d.ts.map