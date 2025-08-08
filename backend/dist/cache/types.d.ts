/**
 * Cache Strategy Types
 * Defines different caching patterns for various use cases
 */
export type CacheStrategy = 'cache-aside' | 'write-through' | 'write-behind' | 'read-through';
export interface CacheOptions {
    ttl?: number;
    strategy?: CacheStrategy;
    namespace?: string;
    compress?: boolean;
    serialize?: boolean;
}
export interface CacheKey {
    namespace: string;
    identifier: string;
    version?: string;
}
export interface CacheMetrics {
    hits: number;
    misses: number;
    hitRate: number;
    totalOperations: number;
    namespace: string;
}
export interface CacheInvalidationEvent {
    namespace: string;
    key?: string;
    pattern?: string;
    timestamp: number;
}
/**
 * Core Cache Interface
 * Provides consistent API across different cache implementations
 */
export interface ICache {
    get<T>(key: CacheKey): Promise<T | null>;
    set<T>(key: CacheKey, value: T, options?: CacheOptions): Promise<void>;
    del(key: CacheKey): Promise<boolean>;
    exists(key: CacheKey): Promise<boolean>;
    mget<T>(keys: CacheKey[]): Promise<(T | null)[]>;
    mset<T>(entries: Array<{
        key: CacheKey;
        value: T;
        options?: CacheOptions;
    }>): Promise<void>;
    mdel(keys: CacheKey[]): Promise<number>;
    clearNamespace(namespace: string): Promise<number>;
    getNamespaceKeys(namespace: string): Promise<string[]>;
    invalidate(event: CacheInvalidationEvent): Promise<void>;
    subscribe(callback: (event: CacheInvalidationEvent) => void): Promise<void>;
    getMetrics(namespace?: string): Promise<CacheMetrics>;
    ping(): Promise<boolean>;
    generateKey(namespace: string, identifier: string, version?: string): CacheKey;
    formatKey(key: CacheKey): string;
}
/**
 * Cache Decorator Interface
 * For method-level caching with decorators
 */
export interface CacheDecoratorOptions extends CacheOptions {
    keyGenerator?: (...args: any[]) => string;
    condition?: (...args: any[]) => boolean;
}
/**
 * Service-specific cache configurations
 */
export interface ServiceCacheConfig {
    songSearch: {
        ttl: number;
        strategy: CacheStrategy;
        namespace: string;
    };
    audioAnalysis: {
        ttl: number;
        strategy: CacheStrategy;
        namespace: string;
        compress: boolean;
    };
    popularSongs: {
        ttl: number;
        strategy: CacheStrategy;
        namespace: string;
    };
    chordProgressions: {
        ttl: number;
        strategy: CacheStrategy;
        namespace: string;
    };
}
//# sourceMappingURL=types.d.ts.map