import { CacheManager } from './cache-manager';
import type { Song, SearchSongRequest, PitchDetectionResult, TuningAnalysis } from '../types';
/**
 * Service-level caching decorators and utilities
 * Provides caching for expensive operations with appropriate strategies
 */
export declare class ServiceCache {
    private cache;
    private logger;
    constructor();
    /**
     * Cache song search results
     * Strategy: Cache-aside with 1-hour TTL
     */
    cacheSongSearch(request: SearchSongRequest, fetchFunction: () => Promise<Song[]>): Promise<Song[]>;
    /**
     * Cache popular songs list
     * Strategy: Cache-aside with 6-hour TTL
     */
    cachePopularSongs(fetchFunction: () => Promise<any[]>): Promise<any[]>;
    /**
     * Cache audio analysis results
     * Strategy: Cache-aside with 24-hour TTL and compression
     */
    cacheAudioAnalysis(audioData: number[], sampleRate: number, analysisFunction: () => Promise<PitchDetectionResult>): Promise<PitchDetectionResult>;
    /**
     * Cache tuning analysis results
     * Strategy: Cache-aside with 24-hour TTL
     */
    cacheTuningAnalysis(audioData: number[], sampleRate: number, tuningFunction: () => Promise<TuningAnalysis[]>): Promise<TuningAnalysis[]>;
    /**
     * Cache chord progressions
     * Strategy: Cache-aside with 30-day TTL (very stable data)
     */
    cacheChordProgression(key: string, pattern: string, generationFunction: () => Promise<any>): Promise<any>;
    /**
     * Cache song by ID
     * Strategy: Cache-aside with 1-hour TTL
     */
    cacheSongById(id: string, fetchFunction: () => Promise<Song | null>): Promise<Song | null>;
    /**
     * Invalidate song-related caches
     * Called when song data is updated
     */
    invalidateSongCaches(songId?: string, artist?: string, title?: string): Promise<void>;
    /**
     * Invalidate audio analysis caches
     * Called when audio processing logic changes
     */
    invalidateAudioCaches(audioHash?: string): Promise<void>;
    /**
     * Warm up cache with frequently accessed data
     */
    warmupCache(): Promise<void>;
    /**
     * Get cache statistics
     */
    getCacheStats(): Promise<{
        overall: any;
        byNamespace: Record<string, any>;
    }>;
    /**
     * Create hash of audio data for caching
     */
    private createAudioHash;
    /**
     * Warmup popular songs cache
     */
    private warmupPopularSongs;
    /**
     * Warmup common chord progressions
     */
    private warmupCommonProgressions;
    /**
     * Batch cache operations for efficiency
     */
    batchCacheOperations<T>(operations: Array<{
        key: string;
        namespace: string;
        fetchFunction: () => Promise<T>;
        ttl?: number;
    }>): Promise<T[]>;
    /**
     * Get cache manager for advanced operations
     */
    getCacheManager(): CacheManager;
}
export declare const serviceCache: ServiceCache;
//# sourceMappingURL=service-cache.d.ts.map