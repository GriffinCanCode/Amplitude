import { ServiceCacheConfig } from './types';
/**
 * Service-specific cache configurations
 * Optimized for each data type's access patterns and freshness requirements
 */
export declare const serviceCacheConfig: ServiceCacheConfig;
/**
 * Cache key generators for consistent naming
 */
export declare const CacheKeys: {
    songSearch: (artist: string, title: string) => string;
    audioAnalysis: (audioHash: string) => string;
    popularSongs: () => string;
    chordProgression: (key: string, pattern: string) => string;
    songById: (id: string) => string;
    userPreferences: (userId: string) => string;
    route: (path: string, query?: string) => string;
};
/**
 * Cache TTL configurations by data type
 */
export declare const CacheTTL: {
    readonly realtime: 30;
    readonly dynamic: 300;
    readonly standard: number;
    readonly stable: number;
    readonly persistent: number;
    readonly audioAnalysis: number;
    readonly tabData: number;
    readonly progressions: number;
};
/**
 * Cache namespace configurations
 */
export declare const CacheNamespaces: {
    readonly SONGS: "songs";
    readonly AUDIO: "audio";
    readonly PROGRESSIONS: "progressions";
    readonly USERS: "users";
    readonly ROUTES: "routes";
    readonly SEARCH: "search";
    readonly POPULAR: "popular";
    readonly TABS: "tabs";
};
/**
 * Environment-specific cache settings
 */
export declare const getCacheSettings: () => {
    enabled: boolean;
    defaultTTL: number;
    maxMemory: string;
    evictionPolicy: string;
} | {
    compressionThreshold: number;
    batchSize: number;
    metricsEnabled: boolean;
    enabled: boolean;
    defaultTTL: number;
    maxMemory: string;
    evictionPolicy: string;
} | {
    defaultTTL: number;
    compressionThreshold: number;
    batchSize: number;
    metricsEnabled: boolean;
    debugMode: boolean;
    enabled: boolean;
    maxMemory: string;
    evictionPolicy: string;
};
//# sourceMappingURL=cache-config.d.ts.map