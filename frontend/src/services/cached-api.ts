/**
 * Cached API Service
 * Enhanced version of the API service with intelligent caching
 * Provides offline support and performance optimization
 */

import type { Song, SearchResults } from '@/types';
import { apiService } from './api';
import { apiCache } from './cache/api-cache';
import { logger } from './logger';

interface SearchSongRequest {
  artist: string;
  title: string;
  source?: 'auto' | 'ultimate-guitar' | 'songsterr';
}

interface PopularSong {
  id: string;
  title: string;
  artist: string;
}

interface TuningRequest {
  audioData: number[];
  sampleRate: number;
  bufferSize?: number;
}

interface TuningResponse {
  pitch: any;
  tuning: any[];
}

interface CachedApiOptions {
  forceRefresh?: boolean;
  maxAge?: number;
  offline?: boolean;
}

export class CachedApiService {
  /**
   * Search for songs with caching
   */
  async searchSongs(
    request: SearchSongRequest, 
    options: CachedApiOptions = {}
  ): Promise<SearchResults> {
    // const cacheKey = this.buildSearchKey(request); // Reserved for future use
    
    return apiCache.cacheSearchResults(
      request,
      () => apiService.searchSongs(request),
      {
        forceRefresh: options.forceRefresh,
        backgroundRefresh: !options.forceRefresh,
        dependencies: ['songs', 'search'],
      }
    );
  }

  /**
   * Get popular songs with caching
   */
  async getPopularSongs(options: CachedApiOptions = {}): Promise<PopularSong[]> {
    return apiCache.cachePopularSongs(
      () => apiService.getPopularSongs(),
      {
        forceRefresh: options.forceRefresh,
        backgroundRefresh: !options.forceRefresh,
        dependencies: ['songs', 'popular'],
      }
    );
  }

  /**
   * Get song by ID with caching
   */
  async getSongById(
    id: string, 
    options: CachedApiOptions = {}
  ): Promise<Song> {
    return apiCache.cacheSong(
      id,
      () => apiService.getSongById(id),
      {
        forceRefresh: options.forceRefresh,
        backgroundRefresh: !options.forceRefresh,
        dependencies: [`song:${id}`, 'songs'],
      }
    );
  }

  /**
   * Get tuning reference with caching
   */
  async getTuningReference(options: CachedApiOptions = {}): Promise<any> {
    return apiCache.cacheTuningReference(
      () => apiService.getTuningReference(),
      {
        forceRefresh: options.forceRefresh,
        dependencies: ['tuning', 'reference'],
      }
    );
  }

  /**
   * Analyze tuning with short-term caching
   */
  async analyzeTuning(
    request: TuningRequest, 
    options: CachedApiOptions = {}
  ): Promise<TuningResponse> {
    // Generate fingerprint for audio data
    const fingerprint = apiCache.generateAudioFingerprint(
      request.audioData, 
      request.sampleRate
    );

    return apiCache.cacheTuningAnalysis(
      fingerprint,
      () => apiService.analyzeTuning(request),
      {
        forceRefresh: options.forceRefresh,
        dependencies: ['tuning', 'analysis'],
      }
    );
  }

  /**
   * Check API health (not cached)
   */
  async checkHealth(): Promise<boolean> {
    return apiService.checkHealth();
  }

  /**
   * Check tuning service health (not cached)
   */
  async checkTuningHealth(): Promise<any> {
    return apiService.checkTuningHealth();
  }

  /**
   * Preload frequently used data
   */
  async preloadData(): Promise<void> {
    try {
      logger.info('Preloading API data', {
        service: 'cached-api',
      });

      await Promise.allSettled([
        this.getPopularSongs(),
        this.getTuningReference(),
      ]);

      logger.info('API data preloading completed', {
        service: 'cached-api',
      });
    } catch (error) {
      logger.warn('API data preloading failed', {
        service: 'cached-api',
        errorType: (error as Error).name,
      });
    }
  }

  /**
   * Invalidate song-related caches
   */
  async invalidateSongs(): Promise<void> {
    await apiCache.invalidateAllSongs();
    logger.info('Song caches invalidated', {
      service: 'cached-api',
    });
  }

  /**
   * Invalidate search caches
   */
  async invalidateSearch(): Promise<void> {
    await apiCache.invalidateSearchResults();
    logger.info('Search caches invalidated', {
      service: 'cached-api',
    });
  }

  /**
   * Invalidate tuning caches
   */
  async invalidateTuning(): Promise<void> {
    await apiCache.invalidateTuning();
    logger.info('Tuning caches invalidated', {
      service: 'cached-api',
    });
  }

  /**
   * Get cache statistics
   */
  async getCacheStats() {
    return apiCache.getApiCacheStats();
  }

  /**
   * Clear all API caches
   */
  async clearAllCaches(): Promise<void> {
    await apiCache.clearAllCaches();
    logger.info('All API caches cleared', {
      service: 'cached-api',
    });
  }

  /**
   * Export cached data for debugging
   */
  async exportCacheData(): Promise<Record<string, any>> {
    return apiCache.exportCacheData();
  }

  // Private methods

  private buildSearchKey(request: SearchSongRequest): string {
    const normalized = {
      artist: request.artist.toLowerCase().trim(),
      title: request.title.toLowerCase().trim(),
      source: request.source || 'auto'
    };
    
    return `${normalized.artist}:${normalized.title}:${normalized.source}`;
  }
}

// Create cached API service instance
export const cachedApiService = new CachedApiService();

// Export both services for flexibility
export { apiService as rawApiService };
