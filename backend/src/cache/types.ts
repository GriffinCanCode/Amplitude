/**
 * Cache Strategy Types
 * Defines different caching patterns for various use cases
 */
export type CacheStrategy = 
  | 'cache-aside'     // App manages cache, best for read-heavy
  | 'write-through'   // Write to cache and DB simultaneously
  | 'write-behind'    // Write to cache first, DB later
  | 'read-through';   // Cache manages data loading

export interface CacheOptions {
  ttl?: number;           // Time to live in seconds
  strategy?: CacheStrategy;
  namespace?: string;     // Key namespace for organization
  compress?: boolean;     // Compress large payloads
  serialize?: boolean;    // Auto JSON serialize/deserialize
}

export interface CacheKey {
  namespace: string;
  identifier: string;
  version?: string;       // For cache versioning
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
  key?: string;           // Specific key, or undefined for namespace clear
  pattern?: string;       // Pattern for bulk invalidation
  timestamp: number;
}

/**
 * Core Cache Interface
 * Provides consistent API across different cache implementations
 */
export interface ICache {
  // Basic operations
  get<T>(key: CacheKey): Promise<T | null>;
  set<T>(key: CacheKey, value: T, options?: CacheOptions): Promise<void>;
  del(key: CacheKey): Promise<boolean>;
  exists(key: CacheKey): Promise<boolean>;
  
  // Batch operations
  mget<T>(keys: CacheKey[]): Promise<(T | null)[]>;
  mset<T>(entries: Array<{ key: CacheKey; value: T; options?: CacheOptions }>): Promise<void>;
  mdel(keys: CacheKey[]): Promise<number>;
  
  // Namespace operations
  clearNamespace(namespace: string): Promise<number>;
  getNamespaceKeys(namespace: string): Promise<string[]>;
  
  // Invalidation and pub/sub
  invalidate(event: CacheInvalidationEvent): Promise<void>;
  subscribe(callback: (event: CacheInvalidationEvent) => void): Promise<void>;
  
  // Metrics and monitoring
  getMetrics(namespace?: string): Promise<CacheMetrics>;
  ping(): Promise<boolean>;
  
  // Utility methods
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
  // Song search caching
  songSearch: {
    ttl: number;
    strategy: CacheStrategy;
    namespace: string;
  };
  
  // Audio analysis caching
  audioAnalysis: {
    ttl: number;
    strategy: CacheStrategy;
    namespace: string;
    compress: boolean;
  };
  
  // Popular songs caching
  popularSongs: {
    ttl: number;
    strategy: CacheStrategy;
    namespace: string;
  };
  
  // Chord progressions caching
  chordProgressions: {
    ttl: number;
    strategy: CacheStrategy;
    namespace: string;
  };
}
