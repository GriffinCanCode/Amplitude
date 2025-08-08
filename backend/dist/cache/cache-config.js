import { CACHE_CONFIG } from '../config/constants';
/**
 * Service-specific cache configurations
 * Optimized for each data type's access patterns and freshness requirements
 */
export const serviceCacheConfig = {
    // Song search results - frequently accessed, moderately stable
    songSearch: {
        ttl: CACHE_CONFIG.defaultTTL, // 1 hour
        strategy: 'cache-aside',
        namespace: 'song_search'
    },
    // Audio analysis results - computationally expensive, very stable
    audioAnalysis: {
        ttl: CACHE_CONFIG.audioAnalysisTTL, // 24 hours
        strategy: 'cache-aside',
        namespace: 'audio_analysis',
        compress: true // Audio analysis data can be large
    },
    // Popular songs - relatively stable, high read frequency
    popularSongs: {
        ttl: CACHE_CONFIG.defaultTTL * 6, // 6 hours
        strategy: 'cache-aside',
        namespace: 'popular_songs'
    },
    // Chord progressions - very stable, perfect for long-term caching
    chordProgressions: {
        ttl: CACHE_CONFIG.progressionTTL, // 30 days
        strategy: 'cache-aside',
        namespace: 'chord_progressions'
    }
};
/**
 * Cache key generators for consistent naming
 */
export const CacheKeys = {
    // Song search: artist + title hash
    songSearch: (artist, title) => `search:${artist.toLowerCase().replace(/\s+/g, '_')}:${title.toLowerCase().replace(/\s+/g, '_')}`,
    // Audio analysis: hash of audio data
    audioAnalysis: (audioHash) => `analysis:${audioHash}`,
    // Popular songs: static key with version
    popularSongs: () => 'popular:v1',
    // Chord progressions: key + progression pattern
    chordProgression: (key, pattern) => `progression:${key}:${pattern.replace(/[^a-zA-Z0-9]/g, '_')}`,
    // Song by ID
    songById: (id) => `song:${id}`,
    // User-specific caches (if needed later)
    userPreferences: (userId) => `user:${userId}:prefs`,
    // Route-level caching
    route: (path, query) => `route:${path.replace(/[^a-zA-Z0-9]/g, '_')}${query ? `:${query}` : ''}`
};
/**
 * Cache TTL configurations by data type
 */
export const CacheTTL = {
    // Very short - real-time data
    realtime: 30, // 30 seconds
    // Short - frequently changing data
    dynamic: 300, // 5 minutes
    // Medium - semi-stable data
    standard: CACHE_CONFIG.defaultTTL, // 1 hour
    // Long - stable data
    stable: CACHE_CONFIG.defaultTTL * 24, // 24 hours
    // Very long - rarely changing data
    persistent: CACHE_CONFIG.progressionTTL, // 30 days
    // Custom TTLs
    audioAnalysis: CACHE_CONFIG.audioAnalysisTTL,
    tabData: CACHE_CONFIG.tabDataTTL,
    progressions: CACHE_CONFIG.progressionTTL
};
/**
 * Cache namespace configurations
 */
export const CacheNamespaces = {
    SONGS: 'songs',
    AUDIO: 'audio',
    PROGRESSIONS: 'progressions',
    USERS: 'users',
    ROUTES: 'routes',
    SEARCH: 'search',
    POPULAR: 'popular',
    TABS: 'tabs'
};
/**
 * Environment-specific cache settings
 */
export const getCacheSettings = () => {
    const env = process.env.NODE_ENV || 'development';
    const baseSettings = {
        enabled: process.env.CACHE_ENABLED !== 'false',
        defaultTTL: CacheTTL.standard,
        maxMemory: process.env.REDIS_MAX_MEMORY || '256mb',
        evictionPolicy: 'allkeys-lru'
    };
    switch (env) {
        case 'production':
            return {
                ...baseSettings,
                compressionThreshold: 1024, // Compress data > 1KB
                batchSize: 100, // Batch operations for performance
                metricsEnabled: true
            };
        case 'development':
            return {
                ...baseSettings,
                defaultTTL: 300, // Shorter TTL for development
                compressionThreshold: 10240, // 10KB threshold
                batchSize: 10,
                metricsEnabled: true,
                debugMode: true
            };
        case 'test':
            return {
                ...baseSettings,
                defaultTTL: 60, // Very short for tests
                compressionThreshold: Number.MAX_SAFE_INTEGER, // No compression
                batchSize: 1,
                metricsEnabled: false
            };
        default:
            return baseSettings;
    }
};
//# sourceMappingURL=cache-config.js.map