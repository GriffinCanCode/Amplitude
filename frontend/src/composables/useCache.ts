/**
 * Vue Composables for Cache Management
 * Provides reactive cache integration for Vue components
 */

import { ref, computed, watch, onMounted, onUnmounted, type Ref } from 'vue';
import { useLogging } from '@/composables/useLogging';
import { cacheManager } from '@/services/cache/cache-manager';
import { apiCache } from '@/services/cache/api-cache';
import { mediaCache } from '@/services/cache/media-cache';
import { practiceCache } from '@/services/cache/practice-cache';
import type { CacheConfigKey, CacheEventListener, CacheStats } from '@/services/cache/types';

export interface UseCacheOptions<T> {
  immediate?: boolean;
  watch?: Ref<any>[];
  onError?: (error: Error) => void;
  onSuccess?: (data: T) => void;
  dependencies?: string[];
  version?: string;
}

/**
 * Core cache composable for reactive cache operations
 */
export function useCache<T>(
  configKey: CacheConfigKey,
  key: Ref<string> | string,
  options: UseCacheOptions<T> = {}
) {
  // const logger = useLogging({ componentName: 'useCache' }); // Reserved for future use
  const data = ref<T | null>(null) as Ref<T | null>;
  const loading = ref(false);
  const error = ref<string | null>(null);
  const exists = ref(false);

  const keyRef = typeof key === 'string' ? ref(key) : key;

  // Reactive cache operations
  const get = async (): Promise<T | null> => {
    if (!keyRef.value) return null;

    loading.value = true;
    error.value = null;

    try {
      const result = await cacheManager.get<T>(configKey, keyRef.value);
      data.value = result;
      exists.value = result !== null;
      
      if (result && options.onSuccess) {
        options.onSuccess(result);
      }
      
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Cache operation failed';
      error.value = errorMessage;
      
      if (options.onError) {
        options.onError(err instanceof Error ? err : new Error(errorMessage));
      }
      
      return null;
    } finally {
      loading.value = false;
    }
  };

  const set = async (value: T): Promise<void> => {
    if (!keyRef.value) return;

    loading.value = true;
    error.value = null;

    try {
      await cacheManager.set(configKey, keyRef.value, value, {
        dependencies: options.dependencies,
        version: options.version
      });
      
      data.value = value;
      exists.value = true;
      
      if (options.onSuccess) {
        options.onSuccess(value);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Cache set failed';
      error.value = errorMessage;
      
      if (options.onError) {
        options.onError(err instanceof Error ? err : new Error(errorMessage));
      }
    } finally {
      loading.value = false;
    }
  };

  const remove = async (): Promise<void> => {
    if (!keyRef.value) return;

    loading.value = true;
    error.value = null;

    try {
      await cacheManager.delete(configKey, keyRef.value);
      data.value = null;
      exists.value = false;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Cache delete failed';
      error.value = errorMessage;
      
      if (options.onError) {
        options.onError(err instanceof Error ? err : new Error(errorMessage));
      }
    } finally {
      loading.value = false;
    }
  };

  const refresh = async (): Promise<T | null> => {
    return get();
  };

  // Watch for key changes
  watch(keyRef, () => {
    if (keyRef.value) {
      get();
    }
  }, { immediate: options.immediate !== false });

  // Watch for additional dependencies
  if (options.watch) {
    watch(options.watch, () => {
      if (keyRef.value) {
        get();
      }
    });
  }

  return {
    data,
    loading,
    error,
    exists,
    get,
    set,
    remove,
    refresh
  };
}

/**
 * Composable for cached API calls with automatic retry and background refresh
 */
export function useCachedApi<T>(
  fetcher: () => Promise<T>,
  cacheKey: { configKey: CacheConfigKey; key: string },
  options: {
    staleWhileRevalidate?: boolean;
    retryOnError?: boolean;
    maxRetries?: number;
    dependencies?: string[];
    version?: string;
  } = {}
) {
  const data = ref<T | null>(null) as Ref<T | null>;
  const loading = ref(false);
  const error = ref<string | null>(null);
  const isStale = ref(false);
  const retryCount = ref(0);

  const maxRetries = options.maxRetries || 3;

  const execute = async (force = false): Promise<T | null> => {
    loading.value = true;
    error.value = null;
    isStale.value = false;

    try {
      const result = await apiCache.cachedCall({
        key: cacheKey.key,
        configKey: cacheKey.configKey,
        fetcher,
        dependencies: options.dependencies,
        version: options.version
      }, {
        forceRefresh: force,
        backgroundRefresh: options.staleWhileRevalidate
      });

      data.value = result;
      retryCount.value = 0;
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'API call failed';
      error.value = errorMessage;

      // Try to get stale data if available
      if (!force) {
        const staleData = await cacheManager.get<T>(cacheKey.configKey, cacheKey.key);
        if (staleData) {
          data.value = staleData;
          isStale.value = true;
        }
      }

      // Retry logic
      if (options.retryOnError && retryCount.value < maxRetries) {
        retryCount.value++;
        setTimeout(() => execute(force), 1000 * retryCount.value);
      }

      return data.value;
    } finally {
      loading.value = false;
    }
  };

  const refresh = () => execute(true);
  const retry = () => execute(false);

  // Auto-execute on mount
  onMounted(() => execute());

  return {
    data,
    loading,
    error,
    isStale,
    retryCount,
    execute,
    refresh,
    retry
  };
}

/**
 * Composable for media caching with progress tracking
 */
export function useMediaCache(
  url: Ref<string> | string,
  type: 'audio' | 'image',
  options: {
    preload?: boolean;
    progressive?: boolean;
    priority?: 'high' | 'normal' | 'low';
  } = {}
) {
  const urlRef = typeof url === 'string' ? ref(url) : url;
  const data = ref<Blob | null>(null);
  const objectUrl = ref<string | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const progress = ref(0);
  const isAvailableOffline = ref(false);

  const load = async (): Promise<Blob | null> => {
    if (!urlRef.value) return null;

    loading.value = true;
    error.value = null;
    progress.value = 0;

    try {
      // Set up progress callback
      if (options.progressive) {
        mediaCache.setProgressCallback(urlRef.value, (progressValue) => {
          progress.value = progressValue;
        });
      }

      let result: Blob | null;
      
      if (type === 'audio') {
        const audioEntry = await mediaCache.getAudio(urlRef.value, {
          priority: options.priority
        });
        result = audioEntry?.blob || null;
      } else {
        result = await mediaCache.getImage(urlRef.value, {
          priority: options.priority
        });
      }

      if (result) {
        data.value = result;
        objectUrl.value = mediaCache.createObjectURL(result);
        progress.value = 100;
      }

      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Media load failed';
      error.value = errorMessage;
      return null;
    } finally {
      loading.value = false;
    }
  };

  const checkOfflineAvailability = async () => {
    if (urlRef.value) {
      isAvailableOffline.value = await mediaCache.isAvailableOffline(urlRef.value, type);
    }
  };

  const cleanup = () => {
    if (objectUrl.value) {
      mediaCache.revokeObjectURL(objectUrl.value);
      objectUrl.value = null;
    }
  };

  // Watch URL changes
  watch(urlRef, (newUrl, oldUrl) => {
    if (oldUrl && oldUrl !== newUrl) {
      cleanup();
    }
    if (newUrl) {
      checkOfflineAvailability();
      if (options.preload) {
        load();
      }
    }
  }, { immediate: true });

  // Cleanup on unmount
  onUnmounted(() => {
    cleanup();
  });

  return {
    data,
    objectUrl,
    loading,
    error,
    progress,
    isAvailableOffline,
    load,
    cleanup,
    checkOfflineAvailability
  };
}

/**
 * Composable for practice session caching
 */
export function usePracticeCache(songId: Ref<string> | string) {
  const songIdRef = typeof songId === 'string' ? ref(songId) : songId;
  const sessions = ref<any[]>([]);
  const progress = ref<any | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const loadSessions = async () => {
    if (!songIdRef.value) return;

    loading.value = true;
    error.value = null;

    try {
      sessions.value = await practiceCache.getSongPracticeSessions(songIdRef.value);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load sessions';
    } finally {
      loading.value = false;
    }
  };

  const loadProgress = async () => {
    if (!songIdRef.value) return;

    try {
      progress.value = await practiceCache.getPracticeProgress(songIdRef.value);
    } catch (err) {
      console.warn('Failed to load practice progress', { operation: 'loadProgress', songId: songIdRef.value }, err);
    }
  };

  const saveSession = async (session: any) => {
    try {
      await practiceCache.cachePracticeSession(session);
      await loadSessions();
      await loadProgress();
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to save session';
    }
  };

  // Watch song ID changes
  watch(songIdRef, () => {
    if (songIdRef.value) {
      loadSessions();
      loadProgress();
    }
  }, { immediate: true });

  return {
    sessions,
    progress,
    loading,
    error,
    loadSessions,
    loadProgress,
    saveSession
  };
}

/**
 * Composable for cache statistics and monitoring
 */
export function useCacheStats() {
  const stats = ref<Record<string, CacheStats>>({});
  const loading = ref(false);
  const error = ref<string | null>(null);
  const lastUpdate = ref<Date | null>(null);

  const eventListener: CacheEventListener = (event) => {
    // Trigger stats refresh on cache events
    if (event.action === 'set' || event.action === 'delete' || event.action === 'clear') {
      loadStats();
    }
  };

  const loadStats = async () => {
    loading.value = true;
    error.value = null;

    try {
      stats.value = await cacheManager.getDetailedStats();
      lastUpdate.value = new Date();
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load stats';
    } finally {
      loading.value = false;
    }
  };

  const optimize = async () => {
    try {
      await cacheManager.optimize();
      await loadStats();
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Optimization failed';
    }
  };

  const cleanup = async () => {
    try {
      await cacheManager.cleanup();
      await loadStats();
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Cleanup failed';
    }
  };

  // Computed values
  const totalHitRate = computed(() => {
    const allStats = Object.values(stats.value);
    if (allStats.length === 0) return 0;
    
    const totalHits = allStats.reduce((sum, stat) => sum + stat.hits, 0);
    const totalRequests = allStats.reduce((sum, stat) => sum + stat.hits + stat.misses, 0);
    
    return totalRequests > 0 ? (totalHits / totalRequests) * 100 : 0;
  });

  const totalSize = computed(() => {
    return Object.values(stats.value).reduce((sum, stat) => sum + stat.size, 0);
  });

  const totalEntries = computed(() => {
    return Object.values(stats.value).reduce((sum, stat) => sum + stat.entries, 0);
  });

  // Set up event listener
  onMounted(() => {
    cacheManager.addEventListener(eventListener);
    loadStats();
  });

  onUnmounted(() => {
    cacheManager.removeEventListener(eventListener);
  });

  return {
    stats,
    loading,
    error,
    lastUpdate,
    totalHitRate,
    totalSize,
    totalEntries,
    loadStats,
    optimize,
    cleanup
  };
}

/**
 * Composable for cache invalidation
 */
export function useCacheInvalidation() {
  const invalidating = ref(false);
  const error = ref<string | null>(null);

  const invalidate = async (dependencies: string[]) => {
    invalidating.value = true;
    error.value = null;

    try {
      await cacheManager.invalidate(dependencies);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Invalidation failed';
    } finally {
      invalidating.value = false;
    }
  };

  const invalidateByVersion = async (configKey: CacheConfigKey, version: string) => {
    invalidating.value = true;
    error.value = null;

    try {
      await cacheManager.invalidateByVersion(configKey, version);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Version invalidation failed';
    } finally {
      invalidating.value = false;
    }
  };

  const clear = async (configKey?: CacheConfigKey) => {
    invalidating.value = true;
    error.value = null;

    try {
      await cacheManager.clear(configKey);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Clear failed';
    } finally {
      invalidating.value = false;
    }
  };

  return {
    invalidating,
    error,
    invalidate,
    invalidateByVersion,
    clear
  };
}
