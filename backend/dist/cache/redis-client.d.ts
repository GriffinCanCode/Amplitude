import { Redis } from 'ioredis';
/**
 * Redis Client Configuration
 * Optimized for 2025 best practices with connection pooling and error handling
 */
declare class RedisClient {
    private static instance;
    private client;
    private subscriber;
    private publisher;
    private isConnected;
    private isConnecting;
    private logger;
    private constructor();
    static getInstance(): RedisClient;
    private waitForReady;
    private setupEventHandlers;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    getClient(): Redis;
    getSubscriber(): Redis;
    getPublisher(): Redis;
    ping(): Promise<boolean>;
    getInfo(): Promise<{
        connected: boolean;
        usedMemory: string;
        totalConnections: string;
        keyspaceHits: string;
        keyspaceMisses: string;
        hitRate: string;
    }>;
}
declare const _default: RedisClient;
export default _default;
//# sourceMappingURL=redis-client.d.ts.map