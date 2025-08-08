import { createHash } from 'crypto';
import { createChildLogger, LogContext } from '../config/logger';
import { CacheManager } from './cache-manager';
import { CacheTTL, CacheNamespaces } from './cache-config';
/**
 * Cache middleware for Fastify routes
 * Provides automatic caching with configurable strategies
 */
export class CacheMiddleware {
    cache;
    logger = createChildLogger({ context: LogContext.CACHE, component: 'CacheMiddleware' });
    constructor() {
        this.cache = new CacheManager();
    }
    /**
     * Route-level caching middleware
     * Caches GET responses automatically
     */
    routeCache(options = {}) {
        return async (request, reply, next) => {
            // Only cache GET requests by default
            if (request.method !== 'GET') {
                return next();
            }
            // Check condition if provided
            if (options.condition && !options.condition(request)) {
                return next();
            }
            try {
                // Generate cache key
                const keyIdentifier = options.keyGenerator
                    ? options.keyGenerator(request)
                    : this.generateRouteKey(request);
                const cacheKey = this.cache.generateKey(options.namespace || CacheNamespaces.ROUTES, keyIdentifier);
                // Try to get from cache
                const cached = await this.cache.get(cacheKey);
                if (cached) {
                    // Add cache headers
                    reply.header('X-Cache', 'HIT');
                    reply.header('X-Cache-Key', this.cache.formatKey(cacheKey));
                    return reply.send({
                        ...cached,
                        _cached: true,
                        _cacheKey: this.cache.formatKey(cacheKey)
                    });
                }
                // Cache miss - intercept response
                const originalSend = reply.send.bind(reply);
                const cacheManager = this.cache;
                const logger = this.logger; // Capture logger reference
                let responseCached = false;
                reply.send = function (payload) {
                    if (!responseCached && reply.statusCode >= 200 && reply.statusCode < 300) {
                        responseCached = true;
                        // Cache the response asynchronously
                        setImmediate(async () => {
                            try {
                                await cacheManager.set(cacheKey, payload, {
                                    ttl: options.ttl || CacheTTL.standard,
                                    ...(options.compress !== undefined && { compress: options.compress }),
                                    serialize: true
                                });
                            }
                            catch (error) {
                                logger.error({ err: error, cacheKey: cacheKey.toString() }, 'Failed to cache response');
                            }
                        });
                    }
                    // Add cache headers
                    reply.header('X-Cache', 'MISS');
                    reply.header('X-Cache-Key', cacheManager.formatKey(cacheKey));
                    return originalSend({
                        ...payload,
                        _cached: false,
                        _cacheKey: cacheManager.formatKey(cacheKey)
                    });
                };
                return next();
            }
            catch (error) {
                this.logger.error({ err: error, method: request.method, url: request.url }, 'Cache middleware error');
                return next();
            }
        };
    }
    /**
     * Conditional caching middleware
     * Only caches if condition is met
     */
    conditionalCache(condition, options = {}) {
        return this.routeCache({
            ...options,
            condition
        });
    }
    /**
     * Search result caching middleware
     * Optimized for search endpoints
     */
    searchCache(ttl = CacheTTL.standard) {
        return this.routeCache({
            namespace: CacheNamespaces.SEARCH,
            ttl,
            keyGenerator: (request) => {
                const body = request.body;
                const query = request.query;
                // Create hash from search parameters
                const searchParams = { ...body, ...query };
                const searchHash = createHash('md5')
                    .update(JSON.stringify(searchParams))
                    .digest('hex');
                return `search:${searchHash}`;
            },
            condition: (request) => {
                // Only cache successful searches with parameters
                const hasSearchParams = Object.keys(request.body || {}).length > 0 ||
                    Object.keys(request.query || {}).length > 0;
                return hasSearchParams;
            }
        });
    }
    /**
     * Popular content caching middleware
     * For frequently accessed static-ish data
     */
    popularCache(ttl = CacheTTL.stable) {
        return this.routeCache({
            namespace: CacheNamespaces.POPULAR,
            ttl,
            keyGenerator: (request) => `popular:${request.url}`,
            compress: false // Usually small datasets
        });
    }
    /**
     * User-specific caching middleware
     */
    userCache(options = {}) {
        return this.routeCache({
            namespace: CacheNamespaces.USERS,
            ttl: options.ttl || CacheTTL.dynamic,
            keyGenerator: (request) => {
                const userId = options.userIdExtractor
                    ? options.userIdExtractor(request)
                    : this.extractUserId(request);
                return `user:${userId}:${request.url}`;
            },
            condition: (request) => {
                // Only cache if we can identify the user
                return !!this.extractUserId(request);
            }
        });
    }
    /**
     * Cache invalidation middleware
     * Automatically invalidates cache on mutations
     */
    invalidateCache(options = {}) {
        return async (request, reply, next) => {
            // Only invalidate on mutations
            if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
                return next();
            }
            // Check condition
            if (options.condition && !options.condition(request)) {
                return next();
            }
            try {
                // Execute the route handler first
                await next();
                // Only invalidate on successful responses
                if (reply.statusCode >= 200 && reply.statusCode < 300) {
                    const namespace = options.namespace || CacheNamespaces.ROUTES;
                    if (options.keyGenerator) {
                        // Invalidate specific key
                        const keyIdentifier = options.keyGenerator(request);
                        const cacheKey = this.cache.generateKey(namespace, keyIdentifier);
                        await this.cache.del(cacheKey);
                    }
                    else if (options.keyPattern) {
                        // Invalidate by pattern
                        await this.cache.invalidate({
                            namespace,
                            pattern: options.keyPattern,
                            timestamp: Date.now()
                        });
                    }
                    else {
                        // Clear entire namespace
                        await this.cache.clearNamespace(namespace);
                    }
                }
            }
            catch (error) {
                this.logger.error({ err: error, method: request.method, url: request.url }, 'Cache invalidation middleware error');
                // Don't fail the request due to cache issues
            }
        };
    }
    /**
     * Generate cache key for route
     */
    generateRouteKey(request) {
        const url = request.url;
        const method = request.method;
        const query = JSON.stringify(request.query || {});
        const body = request.method === 'GET' ? '' : JSON.stringify(request.body || {});
        const keyData = `${method}:${url}:${query}:${body}`;
        return createHash('md5').update(keyData).digest('hex');
    }
    /**
     * Extract user ID from request
     */
    extractUserId(request) {
        // Try different sources for user ID
        const headers = request.headers;
        const params = request.params;
        const query = request.query;
        return headers['x-user-id'] ||
            params.userId ||
            query.userId ||
            null;
    }
    /**
     * Create cache warming middleware
     * Pre-populate cache with frequently accessed data
     */
    warmCache(warmFunction, interval = 3600000 // 1 hour
    ) {
        // Initial warm
        setImmediate(warmFunction);
        // Periodic warming
        const warmInterval = setInterval(warmFunction, interval);
        // Cleanup on process exit
        process.on('SIGTERM', () => clearInterval(warmInterval));
        process.on('SIGINT', () => clearInterval(warmInterval));
        return async (_request, _reply, next) => {
            return next();
        };
    }
    /**
     * Get cache manager instance
     */
    getCacheManager() {
        return this.cache;
    }
}
// Export singleton instance
export const cacheMiddleware = new CacheMiddleware();
//# sourceMappingURL=middleware.js.map