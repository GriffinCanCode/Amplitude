import { Redis } from 'ioredis';
/**
 * Redis Client Configuration
 * Optimized for 2025 best practices with connection pooling and error handling
 */
class RedisClient {
    constructor() {
        const redisConfig = {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            retryDelayOnFailover: 100,
            maxRetriesPerRequest: 3,
            lazyConnect: true,
            enableReadyCheck: true,
            keepAlive: 30000,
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
    setupEventHandlers() {
        this.client.on('connect', () => {
            console.log('✅ Redis cache client connected');
        });
        this.client.on('error', (error) => {
            console.error('❌ Redis cache client error:', error);
        });
        this.subscriber.on('connect', () => {
            console.log('✅ Redis subscriber connected');
        });
        this.publisher.on('connect', () => {
            console.log('✅ Redis publisher connected');
        });
        // Graceful shutdown
        process.on('SIGTERM', () => this.disconnect());
        process.on('SIGINT', () => this.disconnect());
    }
    async connect() {
        try {
            await Promise.all([
                this.client.connect(),
                this.subscriber.connect(),
                this.publisher.connect()
            ]);
            console.log('🚀 All Redis connections established');
        }
        catch (error) {
            console.error('Failed to connect to Redis:', error);
            throw error;
        }
    }
    async disconnect() {
        await Promise.all([
            this.client.disconnect(),
            this.subscriber.disconnect(),
            this.publisher.disconnect()
        ]);
        console.log('👋 Redis connections closed');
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
