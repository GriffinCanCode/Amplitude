/**
 * Memory Cache Provider
 * Fastest cache implementation using in-memory storage
 * Data is lost on page refresh but provides instant access
 */

import type { CacheProvider, CacheEntry, CacheConfig, CacheStats } from '../types';
// import { logger } from '@/services/logger'; // Unused for now

export class MemoryCacheProvider implements CacheProvider {
  private cache = new Map<string, CacheEntry>();
  private stats = {
    hits: 0,
    misses: 0,
    lastAccess: Date.now()
  };

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      return null;
    }

    // Check TTL
    if (entry.ttl !== Infinity && Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      this.stats.misses++;
      return null;
    }

    this.stats.hits++;
    this.stats.lastAccess = Date.now();
    return entry as CacheEntry<T>;
  }

  async set<T>(key: string, data: T, config?: Partial<CacheConfig>): Promise<void> {
    const entry: CacheEntry<T> = {
      key,
      data,
      timestamp: Date.now(),
      ttl: config?.ttl ?? 5 * 60 * 1000, // Default 5 minutes
      version: config?.version,
      dependencies: config?.dependencies,
      metadata: {
        strategy: 'memory',
        ...config
      }
    };

    this.cache.set(key, entry);

    // Implement basic LRU eviction if maxSize is exceeded
    if (config?.maxSize && this.cache.size > config.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }
  }

  async delete(key: string): Promise<void> {
    this.cache.delete(key);
  }

  async clear(namespace?: string): Promise<void> {
    if (namespace) {
      const keysToDelete = Array.from(this.cache.keys())
        .filter(key => key.startsWith(`${namespace}:`));
      keysToDelete.forEach(key => this.cache.delete(key));
    } else {
      this.cache.clear();
    }
  }

  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;

    // Check TTL
    if (entry.ttl !== Infinity && Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  async keys(pattern?: string): Promise<string[]> {
    const allKeys = Array.from(this.cache.keys());
    
    if (!pattern) return allKeys;

    // Simple pattern matching (supports * wildcards)
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    return allKeys.filter(key => regex.test(key));
  }

  async getStats(): Promise<CacheStats> {
    const totalRequests = this.stats.hits + this.stats.misses;
    
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      size: this.getMemoryUsage(),
      hitRate: totalRequests > 0 ? this.stats.hits / totalRequests : 0,
      lastAccess: this.stats.lastAccess,
      entries: this.cache.size
    };
  }

  async invalidate(dependencies: string[]): Promise<void> {
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (entry.dependencies?.some(dep => dependencies.includes(dep))) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.cache.delete(key));
  }

  /**
   * Estimate memory usage of cache entries
   */
  private getMemoryUsage(): number {
    let size = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      // Rough estimation: key + JSON.stringify of data
      size += key.length * 2; // UTF-16 characters
      size += JSON.stringify(entry.data).length * 2;
      size += 100; // Overhead for entry metadata
    }
    
    return size;
  }

  /**
   * Clean up expired entries
   */
  cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (entry.ttl !== Infinity && now - entry.timestamp > entry.ttl) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.cache.delete(key));
  }
}
