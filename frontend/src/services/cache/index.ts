/**
 * Cache System - Main Export
 * Provides unified access to all caching functionality
 */

// Core cache system
export { cacheManager } from './cache-manager';
export { cacheMonitor } from './cache-monitor';

// Cache services
export { apiCache } from './api-cache';
export { mediaCache } from './media-cache';
export { practiceCache } from './practice-cache';
export { swManager } from './sw-manager';

// Cache providers
export { MemoryCacheProvider } from './providers/memory-cache';
export { StorageCacheProvider } from './providers/storage-cache';
export { IndexedDBCacheProvider } from './providers/indexeddb-cache';
export { HybridCacheProvider } from './providers/hybrid-cache';

// Types and configurations
export type {
  CacheProvider,
  CacheEntry,
  CacheConfig,
  CacheStats,
  CacheStrategy,
  CacheInvalidationStrategy,
  CacheEventData,
  CacheEventListener,
  CacheConfigKey
} from './types';

export { CACHE_CONFIGS } from './types';

// Composables for Vue integration
export {
  useCache,
  useCachedApi,
  useMediaCache,
  usePracticeCache,
  useCacheStats,
  useCacheInvalidation
} from '../../composables/useCache';

// Initialize cache system
import { cacheManager } from './cache-manager';
import { cacheMonitor } from './cache-monitor';
import { swManager } from './sw-manager';
import { logger } from '@/services/logger';

/**
 * Initialize the complete caching system
 */
export async function initializeCacheSystem(): Promise<void> {
  try {
    logger.info('Initializing cache system', {
      service: 'cache-system',
    });

    // Start cache monitoring in development
    if (import.meta.env.DEV) {
      cacheMonitor.startMonitoring(10000); // 10 seconds in dev
    } else {
      cacheMonitor.startMonitoring(60000); // 1 minute in production
    }

    // Register service worker in production
    if (import.meta.env.PROD) {
      await swManager.register();
    }

    // Warm up cache with essential data
    // This could be expanded based on your app's needs
    await warmupCache();

    logger.info('Cache system initialized successfully', {
      service: 'cache-system',
    });

  } catch (error) {
    logger.error('Failed to initialize cache system', {
      service: 'cache-system',
      errorType: (error as Error).name,
    });
  }
}

/**
 * Warm up cache with frequently accessed data
 */
async function warmupCache(): Promise<void> {
  try {
    // Add warmup tasks here based on your app's most common data
    const warmupTasks = [
      // Example: preload user preferences
      {
        configKey: 'USER_PREFERENCES' as const,
        key: 'theme',
        dataLoader: async () => ({ theme: 'dark', language: 'en' })
      }
    ];

    await cacheManager.warmup(warmupTasks);
    
    logger.debug('Cache warmup completed', {
      service: 'cache-system',
      tasksCount: warmupTasks.length,
    });
  } catch (error) {
    logger.warn('Cache warmup failed', {
      service: 'cache-system',
      errorType: (error as Error).name,
    });
  }
}

/**
 * Get comprehensive cache statistics
 */
export async function getCacheSystemStats() {
  const [managerStats, monitorStats, swStats] = await Promise.allSettled([
    cacheManager.getDetailedStats(),
    cacheMonitor.getDetailedStats(),
    swManager.getCacheStats()
  ]);

  return {
    manager: managerStats.status === 'fulfilled' ? managerStats.value : null,
    monitor: monitorStats.status === 'fulfilled' ? monitorStats.value : null,
    serviceWorker: swStats.status === 'fulfilled' ? swStats.value : null,
    timestamp: Date.now()
  };
}

/**
 * Perform comprehensive cache cleanup
 */
export async function cleanupCacheSystem(): Promise<void> {
  try {
    logger.info('Starting cache system cleanup', {
      service: 'cache-system',
    });

    await Promise.allSettled([
      cacheManager.cleanup(),
      // mediaCache.optimizeStorage(), // TODO: Import mediaCache or use alternative
      swManager.clearCache()
    ]);

    logger.info('Cache system cleanup completed', {
      service: 'cache-system',
    });
  } catch (error) {
    logger.error('Cache system cleanup failed', {
      service: 'cache-system',
      errorType: (error as Error).name,
    });
  }
}

/**
 * Destroy cache system and clean up resources
 */
export function destroyCacheSystem(): void {
  try {
    logger.info('Destroying cache system', {
      service: 'cache-system',
    });

    cacheMonitor.stopMonitoring();
    cacheManager.destroy();

    logger.info('Cache system destroyed', {
      service: 'cache-system',
    });
  } catch (error) {
    logger.error('Failed to destroy cache system', {
      service: 'cache-system',
      errorType: (error as Error).name,
    });
  }
}
