/**
 * Cache Types and Interfaces
 * Defines the contract for all caching operations
 */

export type CacheStrategy = 
  | 'memory'           // In-memory cache (fastest, cleared on refresh)
  | 'localStorage'     // Persistent browser storage
  | 'sessionStorage'   // Session-only storage
  | 'indexedDB'        // Large data storage
  | 'hybrid';          // Combination of strategies

export type CacheInvalidationStrategy =
  | 'ttl'              // Time-to-live based
  | 'manual'           // Manual invalidation only
  | 'dependency'       // Invalidate based on dependencies
  | 'versioned'        // Version-based invalidation
  | 'stale-while-revalidate'; // Background refresh

export interface CacheEntry<T = any> {
  key: string;
  data: T;
  timestamp: number;
  ttl: number;
  version?: string | undefined;
  dependencies?: string[] | undefined;
  metadata?: Record<string, any> | undefined;
}

export interface CacheConfig {
  strategy: CacheStrategy;
  ttl: number; // Time to live in milliseconds
  maxSize?: number; // Maximum cache size
  invalidationStrategy: CacheInvalidationStrategy;
  version?: string | undefined;
  namespace?: string | undefined;
  compression?: boolean | undefined;
  encryption?: boolean | undefined;
  dependencies?: string[] | undefined;
  metadata?: Record<string, any> | undefined;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  hitRate: number;
  lastAccess: number;
  entries: number;
}

export interface CacheProvider {
  get<T>(key: string): Promise<CacheEntry<T> | null>;
  set<T>(key: string, data: T, config?: Partial<CacheConfig>): Promise<void>;
  delete(key: string): Promise<void>;
  clear(namespace?: string): Promise<void>;
  has(key: string): Promise<boolean>;
  keys(pattern?: string): Promise<string[]>;
  getStats(): Promise<CacheStats>;
  invalidate(dependencies: string[]): Promise<void>;
}

export interface CacheEventData {
  key: string;
  action: 'get' | 'set' | 'delete' | 'clear' | 'invalidate';
  timestamp: number;
  hit?: boolean;
}

export type CacheEventListener = (event: CacheEventData) => void;

// Application-specific cache configurations
export const CACHE_CONFIGS = {
  // API responses - short TTL with SWR
  API_RESPONSES: {
    strategy: 'hybrid' as CacheStrategy,
    ttl: 5 * 60 * 1000, // 5 minutes
    invalidationStrategy: 'stale-while-revalidate' as CacheInvalidationStrategy,
    namespace: 'api'
  },

  // Song data - medium TTL with versioning
  SONGS: {
    strategy: 'localStorage' as CacheStrategy,
    ttl: 30 * 60 * 1000, // 30 minutes
    invalidationStrategy: 'versioned' as CacheInvalidationStrategy,
    namespace: 'songs',
    compression: true
  },

  // Audio analysis results - memory only, short TTL
  AUDIO_ANALYSIS: {
    strategy: 'memory' as CacheStrategy,
    ttl: 2 * 60 * 1000, // 2 minutes
    invalidationStrategy: 'ttl' as CacheInvalidationStrategy,
    namespace: 'audio'
  },

  // Practice session data - persistent with dependency invalidation
  PRACTICE_SESSIONS: {
    strategy: 'localStorage' as CacheStrategy,
    ttl: 24 * 60 * 60 * 1000, // 24 hours
    invalidationStrategy: 'dependency' as CacheInvalidationStrategy,
    namespace: 'practice'
  },

  // User preferences - persistent, manual invalidation
  USER_PREFERENCES: {
    strategy: 'localStorage' as CacheStrategy,
    ttl: Infinity,
    invalidationStrategy: 'manual' as CacheInvalidationStrategy,
    namespace: 'user'
  },

  // Media assets - IndexedDB for large files
  MEDIA_ASSETS: {
    strategy: 'indexedDB' as CacheStrategy,
    ttl: 7 * 24 * 60 * 60 * 1000, // 7 days
    invalidationStrategy: 'ttl' as CacheInvalidationStrategy,
    namespace: 'media',
    maxSize: 100 * 1024 * 1024 // 100MB
  },

  // Tuning reference data - long-lived, versioned
  TUNING_REFERENCE: {
    strategy: 'localStorage' as CacheStrategy,
    ttl: 7 * 24 * 60 * 60 * 1000, // 7 days
    invalidationStrategy: 'versioned' as CacheInvalidationStrategy,
    namespace: 'tuning'
  }
} as const;

export type CacheConfigKey = keyof typeof CACHE_CONFIGS;
