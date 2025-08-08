/**
 * Hybrid Cache Provider
 * Combines multiple cache strategies for optimal performance
 * Uses memory for hot data, storage for persistence, and IndexedDB for large data
 */

import type { CacheProvider, CacheEntry, CacheConfig, CacheStats } from '../types';
import { logger } from '@/services/logger';
import { MemoryCacheProvider } from './memory-cache';
import { StorageCacheProvider } from './storage-cache';
import { IndexedDBCacheProvider } from './indexeddb-cache';

export class HybridCacheProvider implements CacheProvider {
  private memoryCache: MemoryCacheProvider;
  private storageCache: StorageCacheProvider;
  private indexedDBCache: IndexedDBCacheProvider;
  
  // Configuration for size thresholds
  private readonly MEMORY_SIZE_LIMIT = 1024 * 1024; // 1MB
  private readonly STORAGE_SIZE_LIMIT = 5 * 1024 * 1024; // 5MB
  
  constructor() {
    this.memoryCache = new MemoryCacheProvider();
    this.storageCache = new StorageCacheProvider('localStorage');
    this.indexedDBCache = new IndexedDBCacheProvider();
  }

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    // Try memory cache first (fastest)
    const memoryEntry = await this.memoryCache.get<T>(key);
    if (memoryEntry) {
      return memoryEntry;
    }

    // Try storage cache
    const storageEntry = await this.storageCache.get<T>(key);
    if (storageEntry) {
      // Promote to memory cache if data is small enough
      if (this.getDataSize(storageEntry.data) <= this.MEMORY_SIZE_LIMIT) {
        await this.memoryCache.set(key, storageEntry.data, {
          ttl: Math.max(0, storageEntry.ttl - (Date.now() - storageEntry.timestamp)),
          version: storageEntry.version,
          dependencies: storageEntry.dependencies
        });
      }
      return storageEntry;
    }

    // Try IndexedDB cache
    const indexedDBEntry = await this.indexedDBCache.get<T>(key);
    if (indexedDBEntry) {
      const dataSize = this.getDataSize(indexedDBEntry.data);
      const remainingTTL = Math.max(0, indexedDBEntry.ttl - (Date.now() - indexedDBEntry.timestamp));
      
      // Promote to appropriate cache based on size
      if (dataSize <= this.MEMORY_SIZE_LIMIT) {
        await this.memoryCache.set(key, indexedDBEntry.data, {
          ttl: remainingTTL,
          version: indexedDBEntry.version,
          dependencies: indexedDBEntry.dependencies
        });
      } else if (dataSize <= this.STORAGE_SIZE_LIMIT) {
        await this.storageCache.set(key, indexedDBEntry.data, {
          ttl: remainingTTL,
          version: indexedDBEntry.version,
          dependencies: indexedDBEntry.dependencies
        });
      }
      return indexedDBEntry;
    }

    return null;
  }

  async set<T>(key: string, data: T, config?: Partial<CacheConfig>): Promise<void> {
    const dataSize = this.getDataSize(data);
    const ttl = config?.ttl ?? 30 * 60 * 1000; // Default 30 minutes

    // Determine which cache(s) to use based on data size and TTL
    if (dataSize <= this.MEMORY_SIZE_LIMIT && ttl <= 10 * 60 * 1000) {
      // Small data with short TTL: memory only
      await this.memoryCache.set(key, data, config);
    } else if (dataSize <= this.STORAGE_SIZE_LIMIT) {
      // Medium data: storage + memory (if small enough)
      await this.storageCache.set(key, data, config);
      
      if (dataSize <= this.MEMORY_SIZE_LIMIT) {
        await this.memoryCache.set(key, data, {
          ...config,
          ttl: Math.min(ttl, 5 * 60 * 1000) // Shorter TTL for memory
        });
      }
    } else {
      // Large data: IndexedDB + storage (if medium sized)
      await this.indexedDBCache.set(key, data, config);
      
      if (dataSize <= this.STORAGE_SIZE_LIMIT) {
        await this.storageCache.set(key, data, {
          ...config,
          ttl: Math.min(ttl, 60 * 60 * 1000) // Shorter TTL for storage
        });
      }
    }
  }

  async delete(key: string): Promise<void> {
    // Delete from all caches
    await Promise.allSettled([
      this.memoryCache.delete(key),
      this.storageCache.delete(key),
      this.indexedDBCache.delete(key)
    ]);
  }

  async clear(namespace?: string): Promise<void> {
    // Clear from all caches
    await Promise.allSettled([
      this.memoryCache.clear(namespace),
      this.storageCache.clear(namespace),
      this.indexedDBCache.clear(namespace)
    ]);
  }

  async has(key: string): Promise<boolean> {
    // Check all caches
    const results = await Promise.allSettled([
      this.memoryCache.has(key),
      this.storageCache.has(key),
      this.indexedDBCache.has(key)
    ]);

    return results.some(result => 
      result.status === 'fulfilled' && result.value === true
    );
  }

  async keys(pattern?: string): Promise<string[]> {
    // Get keys from all caches and deduplicate
    const results = await Promise.allSettled([
      this.memoryCache.keys(pattern),
      this.storageCache.keys(pattern),
      this.indexedDBCache.keys(pattern)
    ]);

    const allKeys = new Set<string>();
    
    results.forEach(result => {
      if (result.status === 'fulfilled') {
        result.value.forEach(key => allKeys.add(key));
      }
    });

    return Array.from(allKeys);
  }

  async getStats(): Promise<CacheStats> {
    // Aggregate stats from all caches
    const results = await Promise.allSettled([
      this.memoryCache.getStats(),
      this.storageCache.getStats(),
      this.indexedDBCache.getStats()
    ]);

    const stats = {
      hits: 0,
      misses: 0,
      size: 0,
      hitRate: 0,
      lastAccess: 0,
      entries: 0
    };

    results.forEach(result => {
      if (result.status === 'fulfilled') {
        stats.hits += result.value.hits;
        stats.misses += result.value.misses;
        stats.size += result.value.size;
        stats.entries += result.value.entries;
        stats.lastAccess = Math.max(stats.lastAccess, result.value.lastAccess);
      }
    });

    const totalRequests = stats.hits + stats.misses;
    stats.hitRate = totalRequests > 0 ? stats.hits / totalRequests : 0;

    return stats;
  }

  async invalidate(dependencies: string[]): Promise<void> {
    // Invalidate in all caches
    await Promise.allSettled([
      this.memoryCache.invalidate(dependencies),
      this.storageCache.invalidate(dependencies),
      this.indexedDBCache.invalidate(dependencies)
    ]);
  }

  /**
   * Get detailed stats from each cache layer
   */
  async getDetailedStats(): Promise<{
    memory: CacheStats;
    storage: CacheStats;
    indexedDB: CacheStats;
    hybrid: CacheStats;
  }> {
    const [memory, storage, indexedDB, hybrid] = await Promise.all([
      this.memoryCache.getStats(),
      this.storageCache.getStats(),
      this.indexedDBCache.getStats(),
      this.getStats()
    ]);

    return { memory, storage, indexedDB, hybrid };
  }

  /**
   * Optimize cache by promoting/demoting entries based on access patterns
   */
  async optimize(): Promise<void> {
    try {
      // Get frequently accessed keys from storage and promote to memory
      const storageKeys = await this.storageCache.keys();
      
      for (const key of storageKeys) {
        const entry = await this.storageCache.get(key);
        if (entry && this.shouldPromoteToMemory(entry)) {
          await this.memoryCache.set(key, entry.data, {
            ttl: Math.min(entry.ttl - (Date.now() - entry.timestamp), 5 * 60 * 1000),
            version: entry.version,
            dependencies: entry.dependencies
          });
        }
      }

      // Clean up expired entries in all caches
      await this.cleanup();
    } catch (error) {
      logger.warn('Cache optimization failed', {
        service: 'hybrid-cache',
        errorType: (error as Error).name,
      });
    }
  }

  /**
   * Clean up expired entries in all caches
   */
  async cleanup(): Promise<void> {
    await Promise.allSettled([
      this.memoryCache.cleanup?.(),
      this.storageCache['cleanup']?.(),
      this.indexedDBCache['cleanup']?.()
    ]);
  }

  /**
   * Estimate data size in bytes
   */
  private getDataSize(data: any): number {
    try {
      return JSON.stringify(data).length * 2; // UTF-16 characters
    } catch {
      return 0;
    }
  }

  /**
   * Determine if entry should be promoted to memory cache
   */
  private shouldPromoteToMemory(entry: CacheEntry): boolean {
    const dataSize = this.getDataSize(entry.data);
    const age = Date.now() - entry.timestamp;
    const remainingTTL = entry.ttl - age;

    return (
      dataSize <= this.MEMORY_SIZE_LIMIT &&
      remainingTTL > 60 * 1000 && // At least 1 minute remaining
      age < 5 * 60 * 1000 // Recently accessed (within 5 minutes)
    );
  }

  /**
   * Close all cache connections
   */
  close(): void {
    this.indexedDBCache.close();
  }
}
