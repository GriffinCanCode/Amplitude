import { createHash } from 'crypto';
import { createChildLogger, LogContext } from '@/config/logger';
import { CacheManager } from './cache-manager';
import { CacheKeys, CacheTTL, CacheNamespaces, serviceCacheConfig } from './cache-config';
import type { Song, SearchSongRequest, PitchDetectionResult, TuningAnalysis } from '@/types';

/**
 * Service-level caching decorators and utilities
 * Provides caching for expensive operations with appropriate strategies
 */
export class ServiceCache {
  private cache: CacheManager;
  private logger = createChildLogger({ context: LogContext.CACHE, component: 'ServiceCache' });

  constructor() {
    this.cache = new CacheManager();
  }

  /**
   * Cache song search results
   * Strategy: Cache-aside with 1-hour TTL
   */
  async cacheSongSearch(
    request: SearchSongRequest,
    fetchFunction: () => Promise<Song[]>
  ): Promise<Song[]> {
    const keyIdentifier = CacheKeys.songSearch(request.artist, request.title);
    const cacheKey = this.cache.generateKey(CacheNamespaces.SEARCH, keyIdentifier);

    return this.cache.getOrSet(
      cacheKey,
      fetchFunction,
      {
        ttl: serviceCacheConfig.songSearch.ttl,
        compress: false,
        serialize: true
      }
    );
  }

  /**
   * Cache popular songs list
   * Strategy: Cache-aside with 6-hour TTL
   */
  async cachePopularSongs(
    fetchFunction: () => Promise<any[]>
  ): Promise<any[]> {
    const keyIdentifier = CacheKeys.popularSongs();
    const cacheKey = this.cache.generateKey(CacheNamespaces.POPULAR, keyIdentifier);

    return this.cache.getOrSet(
      cacheKey,
      fetchFunction,
      {
        ttl: serviceCacheConfig.popularSongs.ttl,
        compress: false,
        serialize: true
      }
    );
  }

  /**
   * Cache audio analysis results
   * Strategy: Cache-aside with 24-hour TTL and compression
   */
  async cacheAudioAnalysis(
    audioData: number[],
    sampleRate: number,
    analysisFunction: () => Promise<PitchDetectionResult>
  ): Promise<PitchDetectionResult> {
    // Create hash of audio data for cache key
    const audioHash = this.createAudioHash(audioData, sampleRate);
    const keyIdentifier = CacheKeys.audioAnalysis(audioHash);
    const cacheKey = this.cache.generateKey(CacheNamespaces.AUDIO, keyIdentifier);

    return this.cache.getOrSet(
      cacheKey,
      analysisFunction,
      {
        ttl: serviceCacheConfig.audioAnalysis.ttl,
        compress: serviceCacheConfig.audioAnalysis.compress,
        serialize: true
      }
    );
  }

  /**
   * Cache tuning analysis results
   * Strategy: Cache-aside with 24-hour TTL
   */
  async cacheTuningAnalysis(
    audioData: number[],
    sampleRate: number,
    tuningFunction: () => Promise<TuningAnalysis[]>
  ): Promise<TuningAnalysis[]> {
    const audioHash = this.createAudioHash(audioData, sampleRate);
    const keyIdentifier = `tuning:${audioHash}`;
    const cacheKey = this.cache.generateKey(CacheNamespaces.AUDIO, keyIdentifier);

    return this.cache.getOrSet(
      cacheKey,
      tuningFunction,
      {
        ttl: CacheTTL.audioAnalysis,
        compress: true,
        serialize: true
      }
    );
  }

  /**
   * Cache chord progressions
   * Strategy: Cache-aside with 30-day TTL (very stable data)
   */
  async cacheChordProgression(
    key: string,
    pattern: string,
    generationFunction: () => Promise<any>
  ): Promise<any> {
    const keyIdentifier = CacheKeys.chordProgression(key, pattern);
    const cacheKey = this.cache.generateKey(CacheNamespaces.PROGRESSIONS, keyIdentifier);

    return this.cache.getOrSet(
      cacheKey,
      generationFunction,
      {
        ttl: serviceCacheConfig.chordProgressions.ttl,
        compress: false,
        serialize: true
      }
    );
  }

  /**
   * Cache song by ID
   * Strategy: Cache-aside with 1-hour TTL
   */
  async cacheSongById(
    id: string,
    fetchFunction: () => Promise<Song | null>
  ): Promise<Song | null> {
    const keyIdentifier = CacheKeys.songById(id);
    const cacheKey = this.cache.generateKey(CacheNamespaces.SONGS, keyIdentifier);

    return this.cache.getOrSet(
      cacheKey,
      fetchFunction,
      {
        ttl: CacheTTL.standard,
        compress: false,
        serialize: true
      }
    );
  }

  /**
   * Invalidate song-related caches
   * Called when song data is updated
   */
  async invalidateSongCaches(songId?: string, artist?: string, title?: string): Promise<void> {
    const invalidationPromises: Promise<void>[] = [];

    if (songId) {
      // Invalidate specific song
      const songKey = this.cache.generateKey(CacheNamespaces.SONGS, CacheKeys.songById(songId));
      invalidationPromises.push(this.cache.del(songKey).then(() => {}));
    }

    if (artist && title) {
      // Invalidate search results
      const searchKey = this.cache.generateKey(
        CacheNamespaces.SEARCH, 
        CacheKeys.songSearch(artist, title)
      );
      invalidationPromises.push(this.cache.del(searchKey).then(() => {}));
    }

    // Invalidate popular songs (might have changed)
    invalidationPromises.push(
      this.cache.invalidate({
        namespace: CacheNamespaces.POPULAR,
        timestamp: Date.now()
      })
    );

    await Promise.all(invalidationPromises);
  }

  /**
   * Invalidate audio analysis caches
   * Called when audio processing logic changes
   */
  async invalidateAudioCaches(audioHash?: string): Promise<void> {
    if (audioHash) {
      // Invalidate specific analysis
      const analysisKey = this.cache.generateKey(
        CacheNamespaces.AUDIO, 
        CacheKeys.audioAnalysis(audioHash)
      );
      await this.cache.del(analysisKey);
    } else {
      // Clear all audio analysis caches
      await this.cache.clearNamespace(CacheNamespaces.AUDIO);
    }
  }

  /**
   * Warm up cache with frequently accessed data
   */
  async warmupCache(): Promise<void> {
    this.logger.info('Starting cache warmup...');
    
    try {
      // Warm up popular songs (if we have a way to generate them)
      // This would typically be called during application startup
      
      const warmupTasks = [
        // Add warmup tasks here based on your application's most common queries
        this.warmupPopularSongs(),
        this.warmupCommonProgressions(),
      ];

      await Promise.allSettled(warmupTasks);
      this.logger.info('Cache warmup completed');
    } catch (error) {
      this.logger.error({ err: error }, 'Cache warmup failed');
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{
    overall: any;
    byNamespace: Record<string, any>;
  }> {
    const overall = await this.cache.getMetrics();
    
    const namespaces = Object.values(CacheNamespaces);
    const byNamespace: Record<string, any> = {};
    
    for (const namespace of namespaces) {
      byNamespace[namespace] = await this.cache.getMetrics(namespace);
    }

    return { overall, byNamespace };
  }

  /**
   * Create hash of audio data for caching
   */
  private createAudioHash(audioData: number[], sampleRate: number): string {
    // Create a hash that includes both audio data and sample rate
    const audioString = `${audioData.length}:${sampleRate}:${audioData.slice(0, 100).join(',')}`;
    return createHash('sha256').update(audioString).digest('hex').substring(0, 16);
  }

  /**
   * Warmup popular songs cache
   */
  private async warmupPopularSongs(): Promise<void> {
    // This would typically call your popular songs service
    // For now, just create the cache key structure
    this.logger.debug('Warming up popular songs cache...');
  }

  /**
   * Warmup common chord progressions
   */
  private async warmupCommonProgressions(): Promise<void> {
    const commonKeys = ['C', 'G', 'D', 'A', 'E', 'F'];
    const commonPatterns = ['I-V-vi-IV', 'vi-IV-I-V', 'ii-V-I'];
    
    this.logger.debug('Warming up chord progressions cache...');
    
    // Pre-cache common progressions
    for (const key of commonKeys) {
      for (const pattern of commonPatterns) {
        const cacheKey = this.cache.generateKey(
          CacheNamespaces.PROGRESSIONS,
          CacheKeys.chordProgression(key, pattern)
        );
        
        // Only cache if not already present
        const exists = await this.cache.exists(cacheKey);
        if (!exists) {
          // Would generate the progression here
          // await this.cache.set(cacheKey, generatedProgression, { ttl: CacheTTL.progressions });
        }
      }
    }
  }

  /**
   * Batch cache operations for efficiency
   */
  async batchCacheOperations<T>(
    operations: Array<{
      key: string;
      namespace: string;
      fetchFunction: () => Promise<T>;
      ttl?: number;
    }>
  ): Promise<T[]> {
    // Check which items are already cached
    const cacheKeys = operations.map(op => 
      this.cache.generateKey(op.namespace, op.key)
    );
    
    const cachedResults = await this.cache.mget<T>(cacheKeys);
    const results: T[] = [];
    const uncachedOperations: Array<{ index: number; operation: typeof operations[0] }> = [];

    // Identify uncached items
    cachedResults.forEach((cached, index) => {
      if (cached !== null) {
        results[index] = cached;
      } else {
        const operation = operations[index];
        if (operation) {
          uncachedOperations.push({ index, operation });
        }
      }
    });

    // Fetch uncached items
    if (uncachedOperations.length > 0) {
      const fetchPromises = uncachedOperations.map(async ({ index, operation }) => {
        const result = await operation.fetchFunction();
        results[index] = result;
        
        // Cache the result
        const cacheKey = this.cache.generateKey(operation.namespace, operation.key);
        await this.cache.set(cacheKey, result, { 
          ttl: operation.ttl || CacheTTL.standard 
        });
        
        return result;
      });

      await Promise.all(fetchPromises);
    }

    return results;
  }

  /**
   * Get cache manager for advanced operations
   */
  getCacheManager(): CacheManager {
    return this.cache;
  }
}

// Export singleton instance
export const serviceCache = new ServiceCache();
