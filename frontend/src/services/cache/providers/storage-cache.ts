/**
 * Storage Cache Provider
 * Implements caching using localStorage or sessionStorage
 * Provides persistent storage across browser sessions
 */

import type { CacheProvider, CacheEntry, CacheConfig, CacheStats } from '../types';
import { logger } from '@/services/logger';

type StorageType = 'localStorage' | 'sessionStorage';

export class StorageCacheProvider implements CacheProvider {
  private storage: Storage;
  private storageType: StorageType;
  private stats = {
    hits: 0,
    misses: 0,
    lastAccess: Date.now()
  };

  constructor(storageType: StorageType = 'localStorage') {
    this.storageType = storageType;
    this.storage = storageType === 'localStorage' ? localStorage : sessionStorage;
  }

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    try {
      const item = this.storage.getItem(key);
      
      if (!item) {
        this.stats.misses++;
        return null;
      }

      const entry: CacheEntry<T> = JSON.parse(item);

      // Check TTL
      if (entry.ttl !== Infinity && Date.now() - entry.timestamp > entry.ttl) {
        this.storage.removeItem(key);
        this.stats.misses++;
        return null;
      }

      this.stats.hits++;
      this.stats.lastAccess = Date.now();
      return entry;
    } catch (error) {
      logger.warn('Failed to retrieve cache entry', {
        service: 'storage-cache',
        storageType: this.storageType,
        key,
        errorType: (error as Error).name,
        error: (error as Error).message,
      });
      this.stats.misses++;
      return null;
    }
  }

  async set<T>(key: string, data: T, config?: Partial<CacheConfig>): Promise<void> {
    const entry: CacheEntry<T> = {
      key,
      data,
      timestamp: Date.now(),
      ttl: config?.ttl ?? 30 * 60 * 1000, // Default 30 minutes
      version: config?.version || '1.0.0',
      dependencies: config?.dependencies || [],
      metadata: {
        strategy: this.storageType,
        compressed: config?.compression,
        ...config
      }
    };

    let serializedData = JSON.stringify(entry);

    // Apply compression if enabled
    if (config?.compression) {
      serializedData = await this.compress(serializedData);
    }

    try {
      this.storage.setItem(key, serializedData);

      // Check storage limits and cleanup if necessary
      await this.enforceStorageLimits(config?.maxSize);
    } catch (error) {
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        logger.warn('Storage quota exceeded, attempting cleanup', {
          service: 'storage-cache',
          storageType: this.storageType,
          key,
          dataSize: serializedData.length,
        });
        await this.cleanup();
        
        // Try again after cleanup
        try {
          const entry: CacheEntry<T> = {
            key,
            data,
            timestamp: Date.now(),
            ttl: config?.ttl ?? 30 * 60 * 1000,
            version: config?.version || '1.0.0',
            dependencies: config?.dependencies || []
          };
          this.storage.setItem(key, JSON.stringify(entry));
        } catch (retryError) {
          logger.error('Failed to set cache entry after cleanup', {
            service: 'storage-cache',
            storageType: this.storageType,
            key,
            errorType: (retryError as Error).name,
          }, retryError as Error);
          throw retryError;
        }
      } else {
        logger.error('Failed to set cache entry', {
          service: 'storage-cache',
          storageType: this.storageType,
          key,
          errorType: (error as Error).name,
        }, error as Error);
        throw error;
      }
    }
  }

  async delete(key: string): Promise<void> {
    this.storage.removeItem(key);
  }

  async clear(namespace?: string): Promise<void> {
    if (namespace) {
      const keysToDelete = await this.keys(`${namespace}:*`);
      keysToDelete.forEach(key => this.storage.removeItem(key));
    } else {
      this.storage.clear();
    }
  }

  async has(key: string): Promise<boolean> {
    const entry = await this.get(key);
    return entry !== null;
  }

  async keys(pattern?: string): Promise<string[]> {
    const allKeys: string[] = [];
    
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (key) allKeys.push(key);
    }

    if (!pattern) return allKeys;

    // Simple pattern matching (supports * wildcards)
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    return allKeys.filter(key => regex.test(key));
  }

  async getStats(): Promise<CacheStats> {
    const totalRequests = this.stats.hits + this.stats.misses;
    const storageSize = this.getStorageSize();
    const entryCount = this.storage.length;

    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      size: storageSize,
      hitRate: totalRequests > 0 ? this.stats.hits / totalRequests : 0,
      lastAccess: this.stats.lastAccess,
      entries: entryCount
    };
  }

  async invalidate(dependencies: string[]): Promise<void> {
    const keys = await this.keys();
    const keysToDelete: string[] = [];

    for (const key of keys) {
      try {
        const item = this.storage.getItem(key);
        if (item) {
          const entry: CacheEntry = JSON.parse(item);
          if (entry.dependencies?.some(dep => dependencies.includes(dep))) {
            keysToDelete.push(key);
          }
        }
      } catch (error) {
        // Invalid entry, mark for deletion
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.storage.removeItem(key));
  }

  /**
   * Clean up expired entries and invalid data
   */
  private async cleanup(): Promise<void> {
    const keys = await this.keys();
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const key of keys) {
      try {
        const item = this.storage.getItem(key);
        if (!item) continue;

        const entry: CacheEntry = JSON.parse(item);
        
        // Remove expired entries
        if (entry.ttl !== Infinity && now - entry.timestamp > entry.ttl) {
          keysToDelete.push(key);
        }
      } catch (error) {
        // Invalid JSON, remove it
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.storage.removeItem(key));
  }

  /**
   * Enforce storage size limits by removing oldest entries
   */
  private async enforceStorageLimits(maxSize?: number): Promise<void> {
    if (!maxSize) return;

    const currentSize = this.getStorageSize();
    if (currentSize <= maxSize) return;

    const keys = await this.keys();
    const entries: Array<{ key: string; timestamp: number }> = [];

    // Get all entries with timestamps
    for (const key of keys) {
      try {
        const item = this.storage.getItem(key);
        if (item) {
          const entry: CacheEntry = JSON.parse(item);
          entries.push({ key, timestamp: entry.timestamp });
        }
      } catch (error) {
        // Invalid entry, will be cleaned up
        entries.push({ key, timestamp: 0 });
      }
    }

    // Sort by timestamp (oldest first)
    entries.sort((a, b) => a.timestamp - b.timestamp);

    // Remove oldest entries until under limit
    let currentSizeAfterDeletion = currentSize;
    for (const { key } of entries) {
      if (currentSizeAfterDeletion <= maxSize) break;
      
      const item = this.storage.getItem(key);
      if (item) {
        currentSizeAfterDeletion -= item.length * 2; // UTF-16 characters
        this.storage.removeItem(key);
      }
    }
  }

  /**
   * Get approximate storage size in bytes
   */
  private getStorageSize(): number {
    let size = 0;
    
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      const value = key ? this.storage.getItem(key) : null;
      
      if (key && value) {
        size += (key.length + value.length) * 2; // UTF-16 characters
      }
    }
    
    return size;
  }

  /**
   * Simple compression using built-in compression
   */
  private async compress(data: string): Promise<string> {
    // In a real implementation, you might use a compression library
    // For now, we'll just return the data as-is
    // You could integrate libraries like pako for gzip compression
    return data;
  }

  /**
   * Get storage type
   */
  getStorageType(): StorageType {
    return this.storageType;
  }
}
