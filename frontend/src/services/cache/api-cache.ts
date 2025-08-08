/**
 * API Cache Service
 * Intelligent caching layer for API responses with automatic invalidation
 * Supports stale-while-revalidate, dependency tracking, and versioning
 */

import type { Song, SearchResults } from '@/types';
import { cacheManager } from './cache-manager';
import type { CacheConfigKey } from './types';
import { logger } from '@/services/logger';

export interface CacheableApiCall<T = any> {
  key: string;
  configKey: CacheConfigKey;
  fetcher: () => Promise<T>;
  dependencies?: string[] | undefined;
  version?: string | undefined;
  metadata?: Record<string, any> | undefined;
}

export interface ApiCacheOptions {
  forceRefresh?: boolean;
  backgroundRefresh?: boolean;
  dependencies?: string[];
  version?: string;
}

export class ApiCacheService {
  private pendingRequests = new Map<string, Promise<any>>();

  /**
   * Generic cached API call with intelligent caching
   */
  async cachedCall<T>(call: CacheableApiCall<T>, options?: ApiCacheOptions): Promise<T> {
    const { key, configKey } = call;
    const { forceRefresh = false, backgroundRefresh = false } = options || {};

    // Check for pending request to avoid duplicate calls
    const pendingKey = `${configKey}:${key}`;
    if (this.pendingRequests.has(pendingKey) && !forceRefresh) {
      return this.pendingRequests.get(pendingKey);
    }

    // Try cache first unless force refresh is requested
    if (!forceRefresh) {
      const cached = await cacheManager.get<T>(configKey, key);
      if (cached !== null) {
        // Handle background refresh for stale-while-revalidate
        if (backgroundRefresh) {
          this.scheduleBackgroundRefresh(call, options);
        }
        return cached;
      }
    }

    // Create and cache the API request
    const requestPromise = this.executeApiCall(call, options);
    this.pendingRequests.set(pendingKey, requestPromise);

    try {
      const result = await requestPromise;
      return result;
    } finally {
      this.pendingRequests.delete(pendingKey);
    }
  }

  /**
   * Cache song search results
   */
  async cacheSearchResults(
    query: { artist: string; title: string; source?: string },
    fetcher: () => Promise<SearchResults>,
    options?: ApiCacheOptions
  ): Promise<SearchResults> {
    const key = this.buildSearchKey(query);
    
    return this.cachedCall({
      key,
      configKey: 'API_RESPONSES',
      fetcher,
      dependencies: ['songs', 'search'],
      version: options?.version || '1.0.0' || '1.0.0'
    }, options);
  }

  /**
   * Cache individual song data
   */
  async cacheSong(
    songId: string,
    fetcher: () => Promise<Song>,
    options?: ApiCacheOptions
  ): Promise<Song> {
    return this.cachedCall({
      key: songId,
      configKey: 'SONGS',
      fetcher,
      dependencies: [`song:${songId}`, 'songs'],
      version: options?.version || '1.0.0' || '1.0.0',
      metadata: { type: 'song', id: songId }
    }, options);
  }

  /**
   * Cache popular songs list
   */
  async cachePopularSongs(
    fetcher: () => Promise<any[]>,
    options?: ApiCacheOptions
  ): Promise<any[]> {
    return this.cachedCall({
      key: 'popular',
      configKey: 'API_RESPONSES',
      fetcher,
      dependencies: ['songs', 'popular'],
      version: options?.version || '1.0.0'
    }, options);
  }

  /**
   * Cache tuning reference data
   */
  async cacheTuningReference(
    fetcher: () => Promise<any>,
    options?: ApiCacheOptions
  ): Promise<any> {
    return this.cachedCall({
      key: 'reference',
      configKey: 'TUNING_REFERENCE',
      fetcher,
      dependencies: ['tuning'],
      version: options?.version || '1.0.0'
    }, options);
  }

  /**
   * Cache tuning analysis results
   */
  async cacheTuningAnalysis(
    audioFingerprint: string,
    fetcher: () => Promise<any>,
    options?: ApiCacheOptions
  ): Promise<any> {
    return this.cachedCall({
      key: `analysis:${audioFingerprint}`,
      configKey: 'AUDIO_ANALYSIS',
      fetcher,
      dependencies: ['tuning', 'audio'],
      version: options?.version || '1.0.0' || '1.0.0',
      metadata: { type: 'tuning_analysis', fingerprint: audioFingerprint }
    }, options);
  }

  /**
   * Invalidate cache by song ID
   */
  async invalidateSong(songId: string): Promise<void> {
    await cacheManager.invalidate([`song:${songId}`]);
  }

  /**
   * Invalidate all song-related caches
   */
  async invalidateAllSongs(): Promise<void> {
    await cacheManager.invalidate(['songs']);
  }

  /**
   * Invalidate search results
   */
  async invalidateSearchResults(): Promise<void> {
    await cacheManager.invalidate(['search']);
  }

  /**
   * Invalidate tuning data
   */
  async invalidateTuning(): Promise<void> {
    await cacheManager.invalidate(['tuning']);
  }

  /**
   * Invalidate by version change
   */
  async invalidateByVersion(configKey: CacheConfigKey, newVersion: string): Promise<void> {
    await cacheManager.invalidateByVersion(configKey, newVersion);
  }

  /**
   * Preload frequently accessed data
   */
  async preloadData(): Promise<void> {
    // This would be called on app initialization
    // Implementation depends on your most common data access patterns
    const preloadTasks = [
      // Popular songs for quick access
      {
        configKey: 'API_RESPONSES' as CacheConfigKey,
        key: 'popular',
        dataLoader: async () => {
          // This would call your actual API
          return [];
        }
      },
      // Tuning reference data
      {
        configKey: 'TUNING_REFERENCE' as CacheConfigKey,
        key: 'reference',
        dataLoader: async () => {
          // This would call your tuning API
          return {};
        }
      }
    ];

    await cacheManager.warmup(preloadTasks);
  }

  /**
   * Get cache statistics for API calls
   */
  async getApiCacheStats() {
    return {
      apiResponses: await cacheManager.getStats('hybrid'),
      songs: await cacheManager.getStats('localStorage'),
      tuning: await cacheManager.getStats('localStorage'),
      audioAnalysis: await cacheManager.getStats('memory')
    };
  }

  /**
   * Clear specific API cache
   */
  async clearApiCache(configKey: CacheConfigKey): Promise<void> {
    await cacheManager.clear(configKey);
  }

  /**
   * Clear all API caches
   */
  async clearAllCaches(): Promise<void> {
    await cacheManager.clear();
  }

  /**
   * Export cached data for debugging
   */
  async exportCacheData(): Promise<Record<string, any>> {
    return cacheManager.exportCache();
  }

  // Private methods

  private async executeApiCall<T>(
    call: CacheableApiCall<T>,
    options?: ApiCacheOptions
  ): Promise<T> {
    const { key, configKey, fetcher } = call;

    try {
      const result = await fetcher();
      
      // Cache the result
      const cacheOptions: { 
        dependencies?: string[]; 
        version?: string; 
        metadata?: Record<string, any> 
      } = {};
      
      if (call.dependencies || options?.dependencies) {
        cacheOptions.dependencies = [...(call.dependencies || []), ...(options?.dependencies || [])];
      }
      
      const version = call.version || options?.version;
      if (version) {
        cacheOptions.version = version;
      }
      
      if (call.metadata) {
        cacheOptions.metadata = call.metadata;
      }
      
      await cacheManager.set(configKey, key, result, cacheOptions);

      return result;
    } catch (error) {
      // On error, try to return stale data if available
      const staleData = await cacheManager.get<T>(configKey, key);
      if (staleData !== null) {
        logger.warn('API call failed, returning stale data', {
          service: 'api-cache',
          key,
          configKey,
          errorType: (error as Error).name,
        });
        return staleData;
      }
      
      throw error;
    }
  }

  private scheduleBackgroundRefresh<T>(
    call: CacheableApiCall<T>,
    options?: ApiCacheOptions
  ): void {
    // Schedule background refresh with a small delay
    setTimeout(() => {
      this.executeApiCall(call, options).catch(error => {
        logger.warn('Background refresh failed', {
          service: 'api-cache',
          key: call.key,
          configKey: call.configKey,
          errorType: (error as Error).name,
        });
      });
    }, 100);
  }

  private buildSearchKey(query: { artist: string; title: string; source?: string }): string {
    const normalized = {
      artist: query.artist.toLowerCase().trim(),
      title: query.title.toLowerCase().trim(),
      source: query.source || 'auto'
    };
    
    return `search:${normalized.artist}:${normalized.title}:${normalized.source}`;
  }

  /**
   * Generate audio fingerprint for caching tuning analysis
   */
  generateAudioFingerprint(audioData: number[], sampleRate: number): string {
    // Simple hash based on audio characteristics
    // In production, you might use a more sophisticated fingerprinting algorithm
    const hash = audioData.reduce((acc, val, idx) => {
      return acc + (val * (idx + 1)) % 1000;
    }, 0);
    
    return `${Math.floor(hash)}_${sampleRate}_${audioData.length}`;
  }


}

// Singleton instance
export const apiCache = new ApiCacheService();
