import { Redis } from 'ioredis';
import { createChildLogger, LogContext } from '../config/logger';
/**
 * Redis Client Configuration
 * Optimized for 2025 best practices with connection pooling and error handling
 */
class RedisClient {
    static instance;
    client;
    subscriber;
    publisher;
    isConnected = false;
    isConnecting = false;
    logger = createChildLogger({ context: LogContext.CACHE, component: 'RedisClient' });
    constructor() {
        const redisConfig = {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            retryDelayOnFailover: 100,
            maxRetriesPerRequest: 3,
            lazyConnect: true,
            enableReadyCheck: true,
            keepAlive: 30000,
            autoResubscribe: false,
            autoResendUnfulfilledCommands: false,
        };
        // Only add password if it exists
        if (process.env.REDIS_PASSWORD) {
            redisConfig.password = process.env.REDIS_PASSWORD;
        }
        // Main client for cache operations
        this.client = new Redis(redisConfig);
        // Dedicated connections for pub/sub (Redis requirement)
        this.subscriber = new Redis(redisConfig);
        this.publisher = new Redis(redisConfig);
        this.setupEventHandlers();
    }
    static getInstance() {
        if (!RedisClient.instance) {
            RedisClient.instance = new RedisClient();
        }
        return RedisClient.instance;
    }
    async waitForReady(client) {
        if (client.status === 'ready') {
            return;
        }
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Redis connection timeout'));
            }, 5000);
            const onReady = () => {
                clearTimeout(timeout);
                client.off('error', onError);
                resolve();
            };
            const onError = (error) => {
                clearTimeout(timeout);
                client.off('ready', onReady);
                reject(error);
            };
            client.once('ready', onReady);
            client.once('error', onError);
        });
    }
    setupEventHandlers() {
        this.client.on('connect', () => {
            this.logger.info('Redis cache client connected');
        });
        this.client.on('ready', () => {
            this.isConnected = true;
        });
        this.client.on('close', () => {
            this.isConnected = false;
        });
        this.client.on('error', (error) => {
            this.logger.error({ err: error }, 'Redis cache client error');
        });
        this.subscriber.on('connect', () => {
            this.logger.info('Redis subscriber connected');
        });
        this.subscriber.on('error', (error) => {
            this.logger.error({ err: error }, 'Redis subscriber error');
        });
        this.publisher.on('connect', () => {
            this.logger.info('Redis publisher connected');
        });
        this.publisher.on('error', (error) => {
            this.logger.error({ err: error }, 'Redis publisher error');
        });
        // Graceful shutdown
        process.on('SIGTERM', () => this.disconnect());
        process.on('SIGINT', () => this.disconnect());
    }
    async connect() {
        if (this.isConnected) {
            this.logger.debug('Redis already connected, skipping connection attempt');
            return;
        }
        if (this.isConnecting) {
            this.logger.debug('Redis connection already in progress, waiting...');
            // Wait for connection to complete
            while (this.isConnecting && !this.isConnected) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            return;
        }
        this.isConnecting = true;
        try {
            // Check if clients are already connected/connecting to avoid ioredis error
            const connectionPromises = [];
            if (this.client.status !== 'ready' && this.client.status !== 'connecting') {
                connectionPromises.push(this.client.connect());
            }
            if (this.subscriber.status !== 'ready' && this.subscriber.status !== 'connecting') {
                connectionPromises.push(this.subscriber.connect());
            }
            if (this.publisher.status !== 'ready' && this.publisher.status !== 'connecting') {
                connectionPromises.push(this.publisher.connect());
            }
            if (connectionPromises.length > 0) {
                await Promise.all(connectionPromises);
            }
            // Wait for all connections to be ready
            await Promise.all([
                this.waitForReady(this.client),
                this.waitForReady(this.subscriber),
                this.waitForReady(this.publisher)
            ]);
            this.isConnected = true;
            this.logger.info('All Redis connections established');
        }
        catch (error) {
            this.logger.error({ err: error }, 'Failed to connect to Redis');
            throw error;
        }
        finally {
            this.isConnecting = false;
        }
    }
    async disconnect() {
        if (!this.isConnected) {
            return;
        }
        await Promise.all([
            this.client.disconnect(),
            this.subscriber.disconnect(),
            this.publisher.disconnect()
        ]);
        this.isConnected = false;
        this.logger.info('Redis connections closed');
    }
    getClient() {
        return this.client;
    }
    getSubscriber() {
        return this.subscriber;
    }
    getPublisher() {
        return this.publisher;
    }
    async ping() {
        try {
            const result = await this.client.ping();
            return result === 'PONG';
        }
        catch {
            return false;
        }
    }
    async getInfo() {
        try {
            const info = await this.client.info();
            const lines = info.split('\r\n');
            const stats = lines.reduce((acc, line) => {
                const [key, value] = line.split(':');
                if (key && value) {
                    acc[key] = value;
                }
                return acc;
            }, {});
            const hits = parseInt(stats.keyspace_hits || '0');
            const misses = parseInt(stats.keyspace_misses || '0');
            const total = hits + misses;
            const hitRate = total > 0 ? ((hits / total) * 100).toFixed(2) + '%' : '0%';
            return {
                connected: true,
                usedMemory: stats.used_memory_human || 'Unknown',
                totalConnections: stats.total_connections_received || '0',
                keyspaceHits: stats.keyspace_hits || '0',
                keyspaceMisses: stats.keyspace_misses || '0',
                hitRate
            };
        }
        catch (error) {
            return {
                connected: false,
                usedMemory: 'Unknown',
                totalConnections: '0',
                keyspaceHits: '0',
                keyspaceMisses: '0',
                hitRate: '0%'
            };
        }
    }
}
export default RedisClient.getInstance();
//# sourceMappingURL=redis-client.js.map