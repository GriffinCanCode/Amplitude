/**
 * IndexedDB Cache Provider
 * Implements caching using IndexedDB for large data storage
 * Ideal for media assets, audio files, and large datasets
 */

import type { CacheProvider, CacheEntry, CacheConfig, CacheStats } from '../types';
import { logger } from '@/services/logger';

interface IndexedDBSchema {
  cache: {
    key: string;
    value: CacheEntry;
  };
}

export class IndexedDBCacheProvider implements CacheProvider {
  private dbName: string;
  private dbVersion: number;
  private db: IDBDatabase | null = null;
  private stats = {
    hits: 0,
    misses: 0,
    lastAccess: Date.now()
  };

  constructor(dbName = 'amplitude-cache', dbVersion = 1) {
    this.dbName = dbName;
    this.dbVersion = dbVersion;
  }

  /**
   * Initialize the IndexedDB connection
   */
  private async initDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => {
        reject(new Error(`Failed to open IndexedDB: ${request.error?.message}`));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create object store if it doesn't exist
        if (!db.objectStoreNames.contains('cache')) {
          const store = db.createObjectStore('cache', { keyPath: 'key' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('namespace', 'namespace', { unique: false });
        }
      };
    });
  }

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');
      
      return new Promise((resolve, reject) => {
        const request = store.get(key);
        
        request.onerror = () => {
          this.stats.misses++;
          reject(new Error(`Failed to get cache entry: ${request.error?.message}`));
        };
        
        request.onsuccess = () => {
          const result = request.result;
          
          if (!result) {
            this.stats.misses++;
            resolve(null);
            return;
          }

          // Check TTL
          if (result.ttl !== Infinity && Date.now() - result.timestamp > result.ttl) {
            // Entry expired, delete it
            this.delete(key);
            this.stats.misses++;
            resolve(null);
            return;
          }

          this.stats.hits++;
          this.stats.lastAccess = Date.now();
          resolve(result as CacheEntry<T>);
        };
      });
    } catch (error) {
      logger.warn('Failed to retrieve cache entry', {
        service: 'indexeddb-cache',
        key,
        errorType: (error as Error).name,
      });
      this.stats.misses++;
      return null;
    }
  }

  async set<T>(key: string, data: T, config?: Partial<CacheConfig>): Promise<void> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');

      const entry: CacheEntry<T> & { namespace?: string } = {
        key,
        data,
        timestamp: Date.now(),
        ttl: config?.ttl ?? 24 * 60 * 60 * 1000, // Default 24 hours
        version: config?.version,
        dependencies: config?.dependencies,
        namespace: config?.namespace,
        metadata: {
          strategy: 'indexedDB',
          ...config
        }
      };

      return new Promise((resolve, reject) => {
        const request = store.put(entry);
        
        request.onerror = () => {
          reject(new Error(`Failed to set cache entry: ${request.error?.message}`));
        };
        
        request.onsuccess = () => {
          resolve();
        };

        // Handle quota exceeded error
        transaction.onerror = (event) => {
          if (transaction.error?.name === 'QuotaExceededError') {
            logger.warn('IndexedDB quota exceeded, attempting cleanup', {
              service: 'indexeddb-cache',
              key,
            });
            this.cleanup().then(() => {
              // Retry the operation
              this.set(key, data, config).then(resolve).catch(reject);
            }).catch(reject);
          } else {
            reject(transaction.error);
          }
        };
      });
    } catch (error) {
      logger.error('Failed to set cache entry', {
        service: 'indexeddb-cache',
        key,
        errorType: (error as Error).name,
      });
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');

      return new Promise((resolve, reject) => {
        const request = store.delete(key);
        
        request.onerror = () => {
          reject(new Error(`Failed to delete cache entry: ${request.error?.message}`));
        };
        
        request.onsuccess = () => {
          resolve();
        };
      });
    } catch (error) {
      logger.error('Failed to delete cache entry', {
        service: 'indexeddb-cache',
        key,
        errorType: (error as Error).name,
      });
      throw error;
    }
  }

  async clear(namespace?: string): Promise<void> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');

      if (namespace) {
        // Clear specific namespace
        const index = store.index('namespace');
        const keys = await this.getKeysByNamespace(namespace);
        
        return new Promise((resolve, reject) => {
          let completed = 0;
          const total = keys.length;

          if (total === 0) {
            resolve();
            return;
          }

          keys.forEach(key => {
            const request = store.delete(key);
            request.onsuccess = () => {
              completed++;
              if (completed === total) resolve();
            };
            request.onerror = () => reject(request.error);
          });
        });
      } else {
        // Clear all entries
        return new Promise((resolve, reject) => {
          const request = store.clear();
          request.onerror = () => reject(request.error);
          request.onsuccess = () => resolve();
        });
      }
    } catch (error) {
      logger.error('Failed to clear cache', {
        service: 'indexeddb-cache',
        errorType: (error as Error).name,
      });
      throw error;
    }
  }

  async has(key: string): Promise<boolean> {
    const entry = await this.get(key);
    return entry !== null;
  }

  async keys(pattern?: string): Promise<string[]> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');

      return new Promise((resolve, reject) => {
        const request = store.getAllKeys();
        
        request.onerror = () => {
          reject(new Error(`Failed to get keys: ${request.error?.message}`));
        };
        
        request.onsuccess = () => {
          let keys = request.result as string[];
          
          if (pattern) {
            const regex = new RegExp(pattern.replace(/\*/g, '.*'));
            keys = keys.filter(key => regex.test(key));
          }
          
          resolve(keys);
        };
      });
    } catch (error) {
      logger.error('Failed to get cache keys', {
        service: 'indexeddb-cache',
        errorType: (error as Error).name,
      });
      return [];
    }
  }

  async getStats(): Promise<CacheStats> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');

      return new Promise((resolve, reject) => {
        const request = store.count();
        
        request.onerror = () => {
          reject(new Error(`Failed to get stats: ${request.error?.message}`));
        };
        
        request.onsuccess = async () => {
          const entryCount = request.result;
          const totalRequests = this.stats.hits + this.stats.misses;
          const storageSize = await this.estimateStorageSize();

          resolve({
            hits: this.stats.hits,
            misses: this.stats.misses,
            size: storageSize,
            hitRate: totalRequests > 0 ? this.stats.hits / totalRequests : 0,
            lastAccess: this.stats.lastAccess,
            entries: entryCount
          });
        };
      });
    } catch (error) {
      logger.error('Failed to get cache stats', {
        service: 'indexeddb-cache',
        errorType: (error as Error).name,
      });
      return {
        hits: this.stats.hits,
        misses: this.stats.misses,
        size: 0,
        hitRate: 0,
        lastAccess: this.stats.lastAccess,
        entries: 0
      };
    }
  }

  async invalidate(dependencies: string[]): Promise<void> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');

      return new Promise((resolve, reject) => {
        const request = store.getAll();
        
        request.onerror = () => {
          reject(new Error(`Failed to get all entries: ${request.error?.message}`));
        };
        
        request.onsuccess = () => {
          const entries = request.result as CacheEntry[];
          const keysToDelete: string[] = [];

          entries.forEach(entry => {
            if (entry.dependencies?.some(dep => dependencies.includes(dep))) {
              keysToDelete.push(entry.key);
            }
          });

          // Delete matching entries
          let completed = 0;
          const total = keysToDelete.length;

          if (total === 0) {
            resolve();
            return;
          }

          keysToDelete.forEach(key => {
            const deleteRequest = store.delete(key);
            deleteRequest.onsuccess = () => {
              completed++;
              if (completed === total) resolve();
            };
            deleteRequest.onerror = () => reject(deleteRequest.error);
          });
        };
      });
    } catch (error) {
      logger.error('Failed to invalidate cache entries', {
        service: 'indexeddb-cache',
        errorType: (error as Error).name,
      });
      throw error;
    }
  }

  /**
   * Clean up expired entries
   */
  private async cleanup(): Promise<void> {
    try {
      const db = await this.initDB();
      const transaction = db.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const now = Date.now();

      return new Promise((resolve, reject) => {
        const request = store.getAll();
        
        request.onerror = () => {
          reject(new Error(`Failed to get all entries for cleanup: ${request.error?.message}`));
        };
        
        request.onsuccess = () => {
          const entries = request.result as CacheEntry[];
          const keysToDelete: string[] = [];

          entries.forEach(entry => {
            if (entry.ttl !== Infinity && now - entry.timestamp > entry.ttl) {
              keysToDelete.push(entry.key);
            }
          });

          if (keysToDelete.length === 0) {
            resolve();
            return;
          }

          let completed = 0;
          const total = keysToDelete.length;

          keysToDelete.forEach(key => {
            const deleteRequest = store.delete(key);
            deleteRequest.onsuccess = () => {
              completed++;
              if (completed === total) resolve();
            };
            deleteRequest.onerror = () => reject(deleteRequest.error);
          });
        };
      });
    } catch (error) {
      logger.error('Failed to cleanup cache', {
        service: 'indexeddb-cache',
        errorType: (error as Error).name,
      });
      throw error;
    }
  }

  /**
   * Get keys by namespace
   */
  private async getKeysByNamespace(namespace: string): Promise<string[]> {
    const db = await this.initDB();
    const transaction = db.transaction(['cache'], 'readonly');
    const store = transaction.objectStore('cache');

    return new Promise((resolve, reject) => {
      const request = store.getAll();
      
      request.onerror = () => {
        reject(new Error(`Failed to get entries by namespace: ${request.error?.message}`));
      };
      
      request.onsuccess = () => {
        const entries = request.result as Array<CacheEntry & { namespace?: string }>;
        const keys = entries
          .filter(entry => entry.namespace === namespace)
          .map(entry => entry.key);
        
        resolve(keys);
      };
    });
  }

  /**
   * Estimate storage size
   */
  private async estimateStorageSize(): Promise<number> {
    try {
      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        return estimate.usage || 0;
      }
      return 0;
    } catch (error) {
      logger.warn('Failed to estimate storage size', {
        service: 'indexeddb-cache',
        errorType: (error as Error).name,
      });
      return 0;
    }
  }

  /**
   * Close the database connection
   */
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}
