import { createChildLogger, LogContext } from '@/config/logger';
import { CacheManager } from './cache-manager';
import { CacheInvalidationEvent, CacheKey } from './types';
import { CacheNamespaces } from './cache-config';

/**
 * Advanced Cache Invalidation System
 * Handles complex invalidation patterns and distributed cache coordination
 */
export class CacheInvalidationManager {
  private cache: CacheManager;
  private invalidationQueue: CacheInvalidationEvent[] = [];
  private processingQueue = false;
  private logger = createChildLogger({ context: LogContext.CACHE, component: 'CacheInvalidationManager' });

  constructor(cacheManager: CacheManager) {
    this.cache = cacheManager;
    this.startQueueProcessor();
  }

  /**
   * Invalidate cache entries based on patterns
   */
  async invalidatePattern(
    namespace: string, 
    pattern: string, 
    options?: { immediate?: boolean }
  ): Promise<number> {
    const event: CacheInvalidationEvent = {
      namespace,
      pattern,
      timestamp: Date.now()
    };

    if (options?.immediate) {
      return this.processInvalidation(event);
    } else {
      this.invalidationQueue.push(event);
      return 0; // Will be processed asynchronously
    }
  }

  /**
   * Invalidate specific cache key
   */
  async invalidateKey(
    key: CacheKey, 
    options?: { immediate?: boolean; broadcast?: boolean }
  ): Promise<boolean> {
    const event: CacheInvalidationEvent = {
      namespace: key.namespace,
      key: key.identifier,
      timestamp: Date.now()
    };

    if (options?.broadcast !== false) {
      // Broadcast to other instances via pub/sub
      await this.cache.invalidate(event);
    }

    if (options?.immediate) {
      const result = await this.cache.del(key);
      return result;
    } else {
      this.invalidationQueue.push(event);
      return true;
    }
  }

  /**
   * Invalidate all cache entries in a namespace
   */
  async invalidateNamespace(
    namespace: string, 
    options?: { immediate?: boolean; broadcast?: boolean }
  ): Promise<number> {
    const event: CacheInvalidationEvent = {
      namespace,
      timestamp: Date.now()
    };

    if (options?.broadcast !== false) {
      await this.cache.invalidate(event);
    }

    if (options?.immediate) {
      return this.cache.clearNamespace(namespace);
    } else {
      this.invalidationQueue.push(event);
      return 0;
    }
  }

  /**
   * Smart invalidation based on data relationships
   */
  async smartInvalidate(context: {
    type: 'song' | 'audio' | 'user' | 'progression';
    id?: string;
    related?: string[];
    cascade?: boolean;
  }): Promise<void> {
    const invalidations: Promise<any>[] = [];

    switch (context.type) {
      case 'song':
        if (context.id) {
          // Invalidate specific song
          invalidations.push(
            this.invalidateKey(
              this.cache.generateKey(CacheNamespaces.SONGS, context.id)
            )
          );
          
          // Invalidate related search results
          invalidations.push(
            this.invalidatePattern(CacheNamespaces.SEARCH, `*${context.id}*`)
          );
        }
        
        // Invalidate popular songs (might have changed)
        invalidations.push(
          this.invalidateNamespace(CacheNamespaces.POPULAR)
        );
        
        if (context.cascade) {
          // Invalidate route caches that might include this song
          invalidations.push(
            this.invalidateNamespace(CacheNamespaces.ROUTES)
          );
        }
        break;

      case 'audio':
        if (context.id) {
          // Invalidate specific audio analysis
          invalidations.push(
            this.invalidateKey(
              this.cache.generateKey(CacheNamespaces.AUDIO, context.id)
            )
          );
        } else {
          // Clear all audio analysis cache
          invalidations.push(
            this.invalidateNamespace(CacheNamespaces.AUDIO)
          );
        }
        break;

      case 'user':
        if (context.id) {
          // Invalidate user-specific caches
          invalidations.push(
            this.invalidatePattern(CacheNamespaces.USERS, `*${context.id}*`)
          );
        }
        break;

      case 'progression':
        if (context.id) {
          // Invalidate specific progression
          invalidations.push(
            this.invalidateKey(
              this.cache.generateKey(CacheNamespaces.PROGRESSIONS, context.id)
            )
          );
        } else {
          // Clear all progressions
          invalidations.push(
            this.invalidateNamespace(CacheNamespaces.PROGRESSIONS)
          );
        }
        break;
    }

    // Handle related invalidations
    if (context.related && context.related.length > 0) {
      for (const relatedId of context.related) {
        invalidations.push(
          this.smartInvalidate({
            type: context.type,
            id: relatedId,
            cascade: false // Prevent infinite recursion
          })
        );
      }
    }

    await Promise.allSettled(invalidations);
  }

  /**
   * Time-based invalidation scheduler
   */
  scheduleInvalidation(
    key: CacheKey, 
    delay: number, 
    options?: { recurring?: boolean; interval?: number }
  ): NodeJS.Timeout {
    const timeout = setTimeout(async () => {
      await this.invalidateKey(key, { immediate: true });
      
      if (options?.recurring && options?.interval) {
        // Reschedule for recurring invalidation
        this.scheduleInvalidation(key, options.interval, options);
      }
    }, delay);

    return timeout;
  }

  /**
   * Dependency-based invalidation
   * Invalidate cache entries that depend on other entries
   */
  async invalidateDependencies(
    _sourceKey: CacheKey,
    dependencies: Array<{ namespace: string; pattern?: string; key?: string }>
  ): Promise<void> {
    const invalidations = dependencies.map(dep => {
      if (dep.key) {
        return this.invalidateKey(
          this.cache.generateKey(dep.namespace, dep.key)
        );
      } else if (dep.pattern) {
        return this.invalidatePattern(dep.namespace, dep.pattern);
      } else {
        return this.invalidateNamespace(dep.namespace);
      }
    });

    await Promise.allSettled(invalidations);
  }

  /**
   * Conditional invalidation
   * Only invalidate if certain conditions are met
   */
  async conditionalInvalidate(
    key: CacheKey,
    condition: () => Promise<boolean> | boolean,
    options?: { immediate?: boolean }
  ): Promise<boolean> {
    const shouldInvalidate = await condition();
    
    if (shouldInvalidate) {
      await this.invalidateKey(key, options);
      return true;
    }
    
    return false;
  }

  /**
   * Bulk invalidation with batching
   */
  async bulkInvalidate(
    keys: CacheKey[],
    options?: { batchSize?: number; immediate?: boolean }
  ): Promise<number> {
    const batchSize = options?.batchSize || 100;
    const batches = [];
    
    for (let i = 0; i < keys.length; i += batchSize) {
      batches.push(keys.slice(i, i + batchSize));
    }

    let totalInvalidated = 0;

    if (options?.immediate) {
      // Process all batches in parallel for immediate invalidation
      const results = await Promise.allSettled(
        batches.map(batch => this.cache.mdel(batch))
      );
      
      results.forEach(result => {
        if (result.status === 'fulfilled') {
          totalInvalidated += result.value;
        }
      });
    } else {
      // Queue for async processing
      for (const batch of batches) {
        for (const key of batch) {
          this.invalidationQueue.push({
            namespace: key.namespace,
            key: key.identifier,
            timestamp: Date.now()
          });
        }
      }
    }

    return totalInvalidated;
  }

  /**
   * Tag-based invalidation
   * Invalidate all cache entries with specific tags
   */
  async invalidateByTags(
    tags: string[],
    options?: { immediate?: boolean }
  ): Promise<void> {
    // This would require storing tag metadata with cache entries
    // For now, we'll implement a simple pattern-based approach
    const invalidations = tags.map(tag => 
      this.invalidatePattern('*', `*tag:${tag}*`, options)
    );

    await Promise.allSettled(invalidations);
  }

  /**
   * Process invalidation queue
   */
  private async processInvalidation(event: CacheInvalidationEvent): Promise<number> {
    try {
      if (event.key) {
        // Invalidate specific key
        const key = this.cache.generateKey(event.namespace, event.key);
        const result = await this.cache.del(key);
        return result ? 1 : 0;
      } else if (event.pattern) {
        // Invalidate by pattern
        const keys = await this.cache.getNamespaceKeys(event.namespace);
        const matchingKeys = keys.filter(key => 
          new RegExp(event.pattern!.replace(/\*/g, '.*')).test(key)
        );
        
        if (matchingKeys.length > 0) {
          const cacheKeys = matchingKeys.map(key => {
            const parts = key.split(':');
            const namespace = parts[0];
            const identifier = parts.slice(1).join(':');
            return namespace ? this.cache.generateKey(namespace, identifier) : null;
          }).filter((key): key is NonNullable<typeof key> => key !== null);
          
          if (cacheKeys.length > 0) {
            return this.cache.mdel(cacheKeys);
          }
        }
        return 0;
      } else {
        // Clear entire namespace
        return this.cache.clearNamespace(event.namespace);
      }
    } catch (error) {
      this.logger.error({ err: error, namespace: event.namespace, pattern: event.pattern }, 'Cache invalidation failed');
      return 0;
    }
  }

  /**
   * Start the background queue processor
   */
  private startQueueProcessor(): void {
    setInterval(async () => {
      if (this.processingQueue || this.invalidationQueue.length === 0) {
        return;
      }

      this.processingQueue = true;

      try {
        // Process up to 50 invalidations per batch
        const batch = this.invalidationQueue.splice(0, 50);
        
        await Promise.allSettled(
          batch.map(event => this.processInvalidation(event))
        );
      } catch (error) {
        this.logger.error({ err: error, queueSize: this.invalidationQueue.length }, 'Queue processing failed');
      } finally {
        this.processingQueue = false;
      }
    }, 1000); // Process every second
  }

  /**
   * Get invalidation queue stats
   */
  getQueueStats(): { queueLength: number; processing: boolean } {
    return {
      queueLength: this.invalidationQueue.length,
      processing: this.processingQueue
    };
  }

  /**
   * Clear invalidation queue
   */
  clearQueue(): void {
    this.invalidationQueue.length = 0;
  }
}

/**
 * Factory function to create invalidation manager
 */
export function createInvalidationManager(cacheManager: CacheManager): CacheInvalidationManager {
  return new CacheInvalidationManager(cacheManager);
}
