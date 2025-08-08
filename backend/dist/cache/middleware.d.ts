import { FastifyRequest, FastifyReply } from 'fastify';
import { CacheManager } from './cache-manager';
import { CacheOptions } from './types';
/**
 * Cache middleware for Fastify routes
 * Provides automatic caching with configurable strategies
 */
export declare class CacheMiddleware {
    private cache;
    private logger;
    constructor();
    /**
     * Route-level caching middleware
     * Caches GET responses automatically
     */
    routeCache(options?: {
        namespace?: string;
        ttl?: number;
        keyGenerator?: (request: FastifyRequest) => string;
        condition?: (request: FastifyRequest) => boolean;
        compress?: boolean;
    }): (request: FastifyRequest, reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * Conditional caching middleware
     * Only caches if condition is met
     */
    conditionalCache(condition: (request: FastifyRequest) => boolean, options?: CacheOptions & {
        namespace?: string;
    }): (request: FastifyRequest, reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * Search result caching middleware
     * Optimized for search endpoints
     */
    searchCache(ttl?: number): (request: FastifyRequest, reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * Popular content caching middleware
     * For frequently accessed static-ish data
     */
    popularCache(ttl?: number): (request: FastifyRequest, reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * User-specific caching middleware
     */
    userCache(options?: {
        ttl?: number;
        userIdExtractor?: (request: FastifyRequest) => string;
    }): (request: FastifyRequest, reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * Cache invalidation middleware
     * Automatically invalidates cache on mutations
     */
    invalidateCache(options?: {
        namespace?: string;
        keyPattern?: string;
        keyGenerator?: (request: FastifyRequest) => string;
        condition?: (request: FastifyRequest) => boolean;
    }): (request: FastifyRequest, reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * Generate cache key for route
     */
    private generateRouteKey;
    /**
     * Extract user ID from request
     */
    private extractUserId;
    /**
     * Create cache warming middleware
     * Pre-populate cache with frequently accessed data
     */
    warmCache(warmFunction: () => Promise<void>, interval?: number): (_request: FastifyRequest, _reply: FastifyReply, next: () => void) => Promise<void>;
    /**
     * Get cache manager instance
     */
    getCacheManager(): CacheManager;
}
export declare const cacheMiddleware: CacheMiddleware;
//# sourceMappingURL=middleware.d.ts.map