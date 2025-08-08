/**
 * Media Cache Service
 * Specialized caching for audio files, images, and large media assets
 * Supports offline functionality and progressive loading
 */

import { cacheManager } from './cache-manager';
import { logger } from '@/services/logger';

export interface MediaAsset {
  url: string;
  type: 'audio' | 'image' | 'video' | 'document';
  size?: number;
  mimeType?: string;
  metadata?: Record<string, any>;
}

export interface AudioCacheEntry {
  blob: Blob;
  duration?: number;
  sampleRate?: number;
  channels?: number;
  format: string;
  originalUrl: string;
  timestamp: number;
}

export interface MediaCacheOptions {
  priority?: 'high' | 'normal' | 'low';
  offline?: boolean;
  progressive?: boolean;
  quality?: 'high' | 'medium' | 'low';
}

export class MediaCacheService {
  private downloadQueue: Map<string, Promise<Blob>> = new Map();
  private progressCallbacks: Map<string, (progress: number) => void> = new Map();

  /**
   * Cache audio file for offline use
   */
  async cacheAudio(
    url: string,
    options?: MediaCacheOptions & { 
      songId?: string; 
      type?: 'backing_track' | 'reference' | 'sample' 
    }
  ): Promise<AudioCacheEntry> {
    const key = this.buildMediaKey(url, 'audio');
    
    // Check if already cached
    const cached = await cacheManager.get<AudioCacheEntry>('MEDIA_ASSETS', key);
    if (cached && !this.isStale(cached.timestamp)) {
      return cached;
    }

    // Download and cache
    const blob = await this.downloadMedia(url, options);
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    let audioInfo: Partial<AudioCacheEntry> = {};
    
    try {
      // Extract audio metadata
      const arrayBuffer = await blob.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      audioInfo = {
        duration: audioBuffer.duration,
        sampleRate: audioBuffer.sampleRate,
        channels: audioBuffer.numberOfChannels
      };
    } catch (error) {
      logger.warn('Failed to extract audio metadata', {
        service: 'media-cache',
        url,
        errorType: (error as Error).name,
      });
    } finally {
      audioContext.close();
    }

    const entry: AudioCacheEntry = {
      blob,
      ...audioInfo,
      format: this.extractFormat(url, blob.type),
      originalUrl: url,
      timestamp: Date.now()
    };

    const dependencies = ['media', 'audio'];
    if (options?.songId) {
      dependencies.push(`song:${options.songId}`);
    }

    await cacheManager.set('MEDIA_ASSETS', key, entry, {
      dependencies,
      metadata: {
        type: 'audio',
        subtype: options?.type || 'unknown',
        size: blob.size,
        priority: options?.priority || 'normal'
      }
    });

    return entry;
  }

  /**
   * Cache image asset
   */
  async cacheImage(
    url: string,
    options?: MediaCacheOptions & { 
      songId?: string; 
      type?: 'cover' | 'chord_diagram' | 'tab_image' 
    }
  ): Promise<Blob> {
    const key = this.buildMediaKey(url, 'image');
    
    // Check if already cached
    const cached = await cacheManager.get<Blob>('MEDIA_ASSETS', key);
    if (cached && await this.isImageValid(cached)) {
      return cached;
    }

    // Download and cache
    const blob = await this.downloadMedia(url, options);
    
    const dependencies = ['media', 'images'];
    if (options?.songId) {
      dependencies.push(`song:${options.songId}`);
    }

    await cacheManager.set('MEDIA_ASSETS', key, blob, {
      dependencies,
      metadata: {
        type: 'image',
        subtype: options?.type || 'unknown',
        size: blob.size,
        mimeType: blob.type,
        priority: options?.priority || 'normal'
      }
    });

    return blob;
  }

  /**
   * Get cached audio with fallback to network
   */
  async getAudio(url: string, options?: MediaCacheOptions): Promise<AudioCacheEntry | null> {
    const key = this.buildMediaKey(url, 'audio');
    
    try {
      const cached = await cacheManager.get<AudioCacheEntry>('MEDIA_ASSETS', key);
      
      if (cached && !this.isStale(cached.timestamp)) {
        return cached;
      }

      // If offline mode requested and no cache, return null
      if (options?.offline) {
        return null;
      }

      // Otherwise try to fetch and cache
      return await this.cacheAudio(url, options);
    } catch (error) {
      logger.error('Failed to get audio', {
        service: 'media-cache',
        url,
        errorType: (error as Error).name,
      }, error as Error);
      return null;
    }
  }

  /**
   * Get cached image with fallback to network
   */
  async getImage(url: string, options?: MediaCacheOptions): Promise<Blob | null> {
    const key = this.buildMediaKey(url, 'image');
    
    try {
      const cached = await cacheManager.get<Blob>('MEDIA_ASSETS', key);
      
      if (cached && await this.isImageValid(cached)) {
        return cached;
      }

      // If offline mode requested and no cache, return null
      if (options?.offline) {
        return null;
      }

      // Otherwise try to fetch and cache
      return await this.cacheImage(url, options);
    } catch (error) {
      logger.error('Failed to get image', {
        service: 'media-cache',
        url,
        errorType: (error as Error).name,
      }, error as Error);
      return null;
    }
  }

  /**
   * Create object URL for cached media
   */
  createObjectURL(blob: Blob): string {
    return URL.createObjectURL(blob);
  }

  /**
   * Revoke object URL to free memory
   */
  revokeObjectURL(url: string): void {
    URL.revokeObjectURL(url);
  }

  /**
   * Preload media assets for a song
   */
  async preloadSongAssets(songId: string, assets: MediaAsset[]): Promise<void> {
    const preloadPromises = assets.map(async asset => {
      try {
        if (asset.type === 'audio') {
          await this.cacheAudio(asset.url, { 
            songId, 
            priority: 'high',
            type: 'backing_track'
          });
        } else if (asset.type === 'image') {
          await this.cacheImage(asset.url, { 
            songId, 
            priority: 'high',
            type: 'cover'
          });
        }
      } catch (error) {
        logger.warn('Failed to preload asset', {
          service: 'media-cache',
          assetType: asset.type,
          url: asset.url,
          songId,
          errorType: (error as Error).name,
        });
      }
    });

    await Promise.allSettled(preloadPromises);
  }

  /**
   * Get storage usage for media assets
   */
  async getStorageUsage(): Promise<{
    used: number;
    available: number;
    percentage: number;
    breakdown: Record<string, number>;
  }> {
    const stats = await cacheManager.getStats('indexedDB');
    
    const breakdown: Record<string, number> = {
      audio: 0,
      images: 0,
      other: 0
    };

    try {
      // Get detailed breakdown by asset type
      const keys = await cacheManager.keys('MEDIA_ASSETS');
      
      for (const key of keys) {
        const entry = await cacheManager.get<AudioCacheEntry | Blob>('MEDIA_ASSETS', key);
        if (entry) {
          const size = 'blob' in entry ? entry.blob.size : entry.size || 0;
          
          if (key.includes('audio:')) {
            breakdown.audio = (breakdown.audio || 0) + size;
          } else if (key.includes('image:')) {
            breakdown.images = (breakdown.images || 0) + size;
          } else {
            breakdown.other = (breakdown.other || 0) + size;
          }
        }
      }
    } catch (error) {
      logger.warn('Failed to get storage breakdown', {
        service: 'media-cache',
        errorType: (error as Error).name,
      });
    }

    // Estimate available storage (100MB default limit)
    const maxStorage = 100 * 1024 * 1024;
    const used = stats.size;
    const available = Math.max(0, maxStorage - used);
    const percentage = maxStorage > 0 ? (used / maxStorage) * 100 : 0;

    return {
      used,
      available,
      percentage,
      breakdown
    };
  }

  /**
   * Clear media cache by type or song
   */
  async clearMediaCache(options?: {
    type?: 'audio' | 'image';
    songId?: string;
    olderThan?: number; // milliseconds
  }): Promise<void> {
    const keys = await cacheManager.keys('MEDIA_ASSETS');
    const keysToDelete: string[] = [];

    for (const key of keys) {
      // Filter by type
      if (options?.type && !key.includes(`${options.type}:`)) {
        continue;
      }

      // Filter by song ID
      if (options?.songId) {
        const entry = await cacheManager.get<any>('MEDIA_ASSETS', key);
        if (!entry?.metadata?.songId || entry.metadata.songId !== options.songId) {
          continue;
        }
      }

      // Filter by age
      if (options?.olderThan) {
        const entry = await cacheManager.get<AudioCacheEntry | { timestamp: number }>('MEDIA_ASSETS', key);
        if (entry && 'timestamp' in entry) {
          const age = Date.now() - entry.timestamp;
          if (age < options.olderThan) {
            continue;
          }
        }
      }

      keysToDelete.push(key);
    }

    // Delete selected keys
    await Promise.allSettled(
      keysToDelete.map(key => cacheManager.delete('MEDIA_ASSETS', key))
    );
  }

  /**
   * Optimize media cache by removing least recently used items
   */
  async optimizeStorage(targetSizeBytes?: number): Promise<void> {
    const usage = await this.getStorageUsage();
    const target = targetSizeBytes || (80 * 1024 * 1024); // 80MB default

    if (usage.used <= target) {
      return; // Already under target
    }

    // Get all media entries with access times
    const keys = await cacheManager.keys('MEDIA_ASSETS');
    const entries: Array<{ key: string; size: number; lastAccess: number; priority: string }> = [];

    for (const key of keys) {
      try {
        const entry = await cacheManager.get<any>('MEDIA_ASSETS', key);
        if (entry) {
          const size = 'blob' in entry ? entry.blob.size : entry.size || 0;
          const lastAccess = entry.timestamp || 0;
          const priority = entry.metadata?.priority || 'normal';
          
          entries.push({ key, size, lastAccess, priority });
        }
      } catch (error) {
        // Invalid entry, mark for deletion
        entries.push({ key, size: 0, lastAccess: 0, priority: 'low' });
      }
    }

    // Sort by priority (low first) and access time (oldest first)
    entries.sort((a, b) => {
      const priorityOrder = { low: 0, normal: 1, high: 2 };
      const priorityDiff = priorityOrder[a.priority as keyof typeof priorityOrder] - 
                          priorityOrder[b.priority as keyof typeof priorityOrder];
      
      if (priorityDiff !== 0) return priorityDiff;
      return a.lastAccess - b.lastAccess;
    });

    // Delete entries until under target size
    let currentSize = usage.used;
    for (const entry of entries) {
      if (currentSize <= target) break;
      
      await cacheManager.delete('MEDIA_ASSETS', entry.key);
      currentSize -= entry.size;
    }
  }

  /**
   * Check if media is available offline
   */
  async isAvailableOffline(url: string, type: 'audio' | 'image'): Promise<boolean> {
    const key = this.buildMediaKey(url, type);
    return cacheManager.has('MEDIA_ASSETS', key);
  }

  /**
   * Get offline media URLs for a song
   */
  async getOfflineAssets(songId: string): Promise<{
    audio: string[];
    images: string[];
  }> {
    const keys = await cacheManager.keys('MEDIA_ASSETS');
    const assets = { audio: [] as string[], images: [] as string[] };

    for (const key of keys) {
      try {
        const entry = await cacheManager.get<any>('MEDIA_ASSETS', key);
        if (entry?.metadata?.songId === songId) {
          if (key.includes('audio:') && entry.originalUrl) {
            assets.audio.push(entry.originalUrl);
          } else if (key.includes('image:') && entry.originalUrl) {
            assets.images.push(entry.originalUrl);
          }
        }
      } catch (error) {
        logger.warn('Failed to get offline asset info', {
          service: 'media-cache',
          key,
          songId,
          errorType: (error as Error).name,
        });
      }
    }

    return assets;
  }

  // Private methods

  private async downloadMedia(
    url: string, 
    options?: MediaCacheOptions
  ): Promise<Blob> {
    // Check if download is already in progress
    if (this.downloadQueue.has(url)) {
      return this.downloadQueue.get(url)!;
    }

    const downloadPromise = this.performDownload(url, options);
    this.downloadQueue.set(url, downloadPromise);

    try {
      const result = await downloadPromise;
      return result;
    } finally {
      this.downloadQueue.delete(url);
    }
  }

  private async performDownload(
    url: string,
    options?: MediaCacheOptions
  ): Promise<Blob> {
    const response = await fetch(url, {
      mode: 'cors',
      cache: 'no-cache' // We handle caching ourselves
    });

    if (!response.ok) {
      throw new Error(`Failed to download media: ${response.status} ${response.statusText}`);
    }

    // Handle progressive loading
    if (options?.progressive && response.body) {
      return this.downloadWithProgress(response, url);
    }

    return response.blob();
  }

  private async downloadWithProgress(response: Response, url: string): Promise<Blob> {
    const contentLength = response.headers.get('content-length');
    const total = contentLength ? parseInt(contentLength, 10) : 0;
    let loaded = 0;

    const reader = response.body!.getReader();
    const chunks: Uint8Array[] = [];

    try {
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) break;
        
        chunks.push(value);
        loaded += value.length;

        // Emit progress event
        if (total > 0) {
          const progress = (loaded / total) * 100;
          const callback = this.progressCallbacks.get(url);
          if (callback) {
            callback(progress);
          }
        }
      }
    } finally {
      reader.releaseLock();
      this.progressCallbacks.delete(url);
    }

    // Combine chunks into single blob
    const allChunks = new Uint8Array(loaded);
    let offset = 0;
    
    for (const chunk of chunks) {
      allChunks.set(chunk, offset);
      offset += chunk.length;
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    return new Blob([allChunks], { type: contentType });
  }

  private buildMediaKey(url: string, type: string): string {
    // Create a hash of the URL for the key
    const hash = this.hashString(url);
    return `${type}:${hash}`;
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
  }

  private extractFormat(url: string, mimeType: string): string {
    if (mimeType) {
      const format = mimeType.split('/')[1];
      if (format) return format;
    }
    
    // Fallback to URL extension
    const extension = url.split('.').pop()?.toLowerCase();
    return extension || 'unknown';
  }

  private isStale(timestamp: number): boolean {
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    return Date.now() - timestamp > maxAge;
  }

  private async isImageValid(blob: Blob): Promise<boolean> {
    try {
      // Quick validation - check if it's actually an image
      return blob.type.startsWith('image/') && blob.size > 0;
    } catch {
      return false;
    }
  }

  /**
   * Set progress callback for downloads
   */
  setProgressCallback(url: string, callback: (progress: number) => void): void {
    this.progressCallbacks.set(url, callback);
  }
}

// Singleton instance
export const mediaCache = new MediaCacheService();
