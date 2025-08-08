import { createHash } from 'crypto';
import { gzip, gunzip } from 'zlib';
import { promisify } from 'util';
import { createChildLogger, LogContext } from '../config/logger';
import RedisClient from './redis-client';
const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);
/**
 * Advanced Cache Manager
 * Implements modern caching patterns with Redis backend
 * Features: compression, serialization, pub/sub invalidation, metrics
 */
export class CacheManager {
    client;
    subscriber;
    publisher;
    metrics = new Map();
    invalidationCallbacks = [];
    logger = createChildLogger({ context: LogContext.CACHE, component: 'CacheManager' });
    constructor() {
        const redisClient = RedisClient;
        this.client = redisClient.getClient();
        this.subscriber = redisClient.getSubscriber();
        this.publisher = redisClient.getPublisher();
        this.setupInvalidationSubscription();
    }
    /**
     * Setup pub/sub for cache invalidation across instances
     */
    setupInvalidationSubscription() {
        this.subscriber.subscribe('cache:invalidate');
        this.subscriber.on('message', (channel, message) => {
            if (channel === 'cache:invalidate') {
                try {
                    const event = JSON.parse(message);
                    this.handleInvalidationEvent(event);
                }
                catch (error) {
                    this.logger.error({ err: error, channel, message }, 'Failed to parse invalidation event');
                }
            }
        });
    }
    /**
     * Handle incoming invalidation events
     */
    async handleInvalidationEvent(event) {
        try {
            if (event.key) {
                // Invalidate specific key
                await this.client.del(`${event.namespace}:${event.key}`);
            }
            else if (event.pattern) {
                // Invalidate by pattern
                const keys = await this.client.keys(event.pattern);
                if (keys.length > 0) {
                    await this.client.del(...keys);
                }
            }
            else {
                // Clear entire namespace
                await this.clearNamespace(event.namespace);
            }
            // Notify callbacks
            this.invalidationCallbacks.forEach(callback => callback(event));
        }
        catch (error) {
            this.logger.error({ err: error, event }, 'Failed to handle invalidation event');
        }
    }
    /**
     * Generate cache key from components
     */
    generateKey(namespace, identifier, version) {
        return {
            namespace,
            identifier,
            version: version || 'v1'
        };
    }
    /**
     * Format cache key for Redis
     */
    formatKey(key) {
        const parts = [key.namespace, key.version, key.identifier];
        return parts.filter(Boolean).join(':');
    }
    /**
     * Update metrics for cache operations
     */
    updateMetrics(namespace, operation) {
        const current = this.metrics.get(namespace) || {
            hits: 0,
            misses: 0,
            hitRate: 0,
            totalOperations: 0,
            namespace
        };
        if (operation === 'hit') {
            current.hits++;
        }
        else {
            current.misses++;
        }
        current.totalOperations = current.hits + current.misses;
        current.hitRate = current.totalOperations > 0
            ? (current.hits / current.totalOperations) * 100
            : 0;
        this.metrics.set(namespace, current);
    }
    /**
     * Serialize and optionally compress data
     */
    async serializeData(data, options) {
        const serialized = options?.serialize !== false ? JSON.stringify(data) : data;
        if (options?.compress && serialized.length > 1024) {
            const compressed = await gzipAsync(serialized);
            return `gzip:${compressed.toString('base64')}`;
        }
        return serialized;
    }
    /**
     * Deserialize and optionally decompress data
     */
    async deserializeData(data, options) {
        if (data.startsWith('gzip:')) {
            const compressed = Buffer.from(data.slice(5), 'base64');
            const decompressed = await gunzipAsync(compressed);
            data = decompressed.toString();
        }
        return options?.serialize !== false ? JSON.parse(data) : data;
    }
    /**
     * Get value from cache
     */
    async get(key) {
        try {
            const redisKey = this.formatKey(key);
            const data = await this.client.get(redisKey);
            if (data === null) {
                this.updateMetrics(key.namespace, 'miss');
                return null;
            }
            this.updateMetrics(key.namespace, 'hit');
            return await this.deserializeData(data);
        }
        catch (error) {
            this.logger.error({ err: error, key: this.formatKey(key) }, 'Cache get operation failed');
            this.updateMetrics(key.namespace, 'miss');
            return null;
        }
    }
    /**
     * Set value in cache
     */
    async set(key, value, options) {
        try {
            const redisKey = this.formatKey(key);
            const serialized = await this.serializeData(value, options);
            if (options?.ttl) {
                await this.client.setex(redisKey, options.ttl, serialized);
            }
            else {
                await this.client.set(redisKey, serialized);
            }
        }
        catch (error) {
            this.logger.error({ err: error, key: this.formatKey(key), ttl: options?.ttl }, 'Cache set operation failed');
            throw error;
        }
    }
    /**
     * Delete value from cache
     */
    async del(key) {
        try {
            const redisKey = this.formatKey(key);
            const result = await this.client.del(redisKey);
            return result > 0;
        }
        catch (error) {
            this.logger.error({ err: error, key: this.formatKey(key) }, 'Cache delete operation failed');
            return false;
        }
    }
    /**
     * Check if key exists
     */
    async exists(key) {
        try {
            const redisKey = this.formatKey(key);
            const result = await this.client.exists(redisKey);
            return result > 0;
        }
        catch (error) {
            this.logger.error({ err: error, key: this.formatKey(key) }, 'Cache exists check failed');
            return false;
        }
    }
    /**
     * Get multiple values
     */
    async mget(keys) {
        try {
            const redisKeys = keys.map(key => this.formatKey(key));
            const values = await this.client.mget(...redisKeys);
            return Promise.all(values.map(async (value, index) => {
                const key = keys[index];
                if (!key)
                    return null;
                if (value === null) {
                    this.updateMetrics(key.namespace, 'miss');
                    return null;
                }
                this.updateMetrics(key.namespace, 'hit');
                return await this.deserializeData(value);
            }));
        }
        catch (error) {
            this.logger.error({ err: error, keyCount: keys.length }, 'Cache mget operation failed');
            return keys.map(() => null);
        }
    }
    /**
     * Set multiple values
     */
    async mset(entries) {
        try {
            // Group by TTL for batch operations
            const groups = new Map();
            for (const entry of entries) {
                const ttl = entry.options?.ttl;
                if (!groups.has(ttl)) {
                    groups.set(ttl, []);
                }
                groups.get(ttl).push(entry);
            }
            // Process each TTL group
            const promises = Array.from(groups.entries()).map(async ([ttl, groupEntries]) => {
                const serializedEntries = await Promise.all(groupEntries.map(async (entry) => ({
                    key: this.formatKey(entry.key),
                    value: await this.serializeData(entry.value, entry.options)
                })));
                if (ttl) {
                    // Use pipeline for TTL entries
                    const pipeline = this.client.pipeline();
                    serializedEntries.forEach(({ key, value }) => {
                        pipeline.setex(key, ttl, value);
                    });
                    await pipeline.exec();
                }
                else {
                    // Use mset for non-TTL entries
                    const msetArgs = [];
                    serializedEntries.forEach(({ key, value }) => {
                        msetArgs.push(key, value);
                    });
                    await this.client.mset(...msetArgs);
                }
            });
            await Promise.all(promises);
        }
        catch (error) {
            this.logger.error({ err: error, keyCount: entries.length }, 'Cache mset operation failed');
            throw error;
        }
    }
    /**
     * Delete multiple values
     */
    async mdel(keys) {
        try {
            const redisKeys = keys.map(key => this.formatKey(key));
            return await this.client.del(...redisKeys);
        }
        catch (error) {
            this.logger.error({ err: error, keyCount: keys.length }, 'Cache mdel operation failed');
            return 0;
        }
    }
    /**
     * Clear entire namespace
     */
    async clearNamespace(namespace) {
        try {
            const pattern = `${namespace}:*`;
            const keys = await this.client.keys(pattern);
            if (keys.length === 0) {
                return 0;
            }
            return await this.client.del(...keys);
        }
        catch (error) {
            this.logger.error({ err: error, namespace }, 'Cache clear namespace operation failed');
            return 0;
        }
    }
    /**
     * Get keys in namespace
     */
    async getNamespaceKeys(namespace) {
        try {
            const pattern = `${namespace}:*`;
            return await this.client.keys(pattern);
        }
        catch (error) {
            this.logger.error({ err: error, namespace }, 'Cache get namespace keys operation failed');
            return [];
        }
    }
    /**
     * Invalidate cache with pub/sub notification
     */
    async invalidate(event) {
        try {
            // Publish invalidation event to all instances
            await this.publisher.publish('cache:invalidate', JSON.stringify(event));
        }
        catch (error) {
            this.logger.error({ err: error, event }, 'Cache invalidation operation failed');
            throw error;
        }
    }
    /**
     * Subscribe to invalidation events
     */
    async subscribe(callback) {
        this.invalidationCallbacks.push(callback);
    }
    /**
     * Get cache metrics
     */
    async getMetrics(namespace) {
        if (namespace) {
            return this.metrics.get(namespace) || {
                hits: 0,
                misses: 0,
                hitRate: 0,
                totalOperations: 0,
                namespace
            };
        }
        // Aggregate all namespaces
        const allMetrics = Array.from(this.metrics.values());
        const total = allMetrics.reduce((acc, curr) => ({
            hits: acc.hits + curr.hits,
            misses: acc.misses + curr.misses,
            hitRate: 0, // Will calculate below
            totalOperations: acc.totalOperations + curr.totalOperations,
            namespace: 'all'
        }), { hits: 0, misses: 0, hitRate: 0, totalOperations: 0, namespace: 'all' });
        total.hitRate = total.totalOperations > 0
            ? (total.hits / total.totalOperations) * 100
            : 0;
        return total;
    }
    /**
     * Ping cache connection
     */
    async ping() {
        return RedisClient.ping();
    }
    /**
     * Create cache key with hash for long identifiers
     */
    createHashedKey(namespace, longIdentifier, version) {
        const hash = createHash('sha256').update(longIdentifier).digest('hex').substring(0, 16);
        return this.generateKey(namespace, hash, version);
    }
    /**
     * Cache-aside pattern helper
     */
    async getOrSet(key, fetchFunction, options) {
        // Try to get from cache first
        const cached = await this.get(key);
        if (cached !== null) {
            return cached;
        }
        // Cache miss - fetch data
        const data = await fetchFunction();
        // Store in cache
        await this.set(key, data, options);
        return data;
    }
}
//# sourceMappingURL=cache-manager.js.map