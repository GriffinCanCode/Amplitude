# Frontend Caching System

A comprehensive, modular caching system for the Amplitude frontend built with modern 2025 best practices. Features multiple storage strategies, intelligent invalidation, offline support, and Vue.js integration.

## 🚀 Features

- **Multiple Storage Strategies**: Memory, localStorage, sessionStorage, IndexedDB, and hybrid approaches
- **Intelligent Invalidation**: TTL, dependency-based, versioned, and stale-while-revalidate strategies
- **Offline Support**: Service worker integration with background sync
- **Vue.js Integration**: Reactive composables for seamless component integration
- **Performance Monitoring**: Real-time metrics, alerts, and debugging tools
- **Type Safety**: Full TypeScript support with comprehensive type definitions
- **Modular Architecture**: Clean separation of concerns with pluggable providers

## 📁 Architecture

```
src/services/cache/
├── types.ts                 # Type definitions and configurations
├── cache-manager.ts         # Central cache management
├── cache-monitor.ts         # Performance monitoring and debugging
├── api-cache.ts            # API response caching
├── media-cache.ts          # Audio/media asset caching
├── practice-cache.ts       # Practice session data caching
├── sw-manager.ts           # Service worker management
├── providers/              # Cache storage providers
│   ├── memory-cache.ts     # In-memory caching
│   ├── storage-cache.ts    # localStorage/sessionStorage
│   ├── indexeddb-cache.ts  # IndexedDB for large data
│   └── hybrid-cache.ts     # Intelligent multi-strategy caching
└── index.ts               # Main exports and initialization
```

## 🛠️ Quick Start

### 1. Initialize the Cache System

The cache system is automatically initialized in `main.ts`:

```typescript
import { initializeCacheSystem } from '@/services/cache';

// Initialize cache system
initializeCacheSystem().catch(error => {
  console.error('Failed to initialize cache system:', error);
});
```

### 2. Use in Vue Components

```vue
<script setup lang="ts">
import { useCachedApi, useMediaCache } from '@/composables/useCache';

// Cache API responses
const { data: songs, loading, error } = useCachedApi(
  () => apiService.searchSongs({ artist: 'Beatles', title: 'Yesterday' }),
  { configKey: 'API_RESPONSES', key: 'search-beatles-yesterday' }
);

// Cache media assets
const { objectUrl, progress, load } = useMediaCache(
  'https://example.com/song.mp3',
  'audio',
  { preload: true, priority: 'high' }
);
</script>
```

### 3. Direct Cache Operations

```typescript
import { cacheManager } from '@/services/cache';

// Store data
await cacheManager.set('SONGS', 'song-123', songData);

// Retrieve data
const song = await cacheManager.get('SONGS', 'song-123');

// Invalidate by dependencies
await cacheManager.invalidate(['songs', 'search']);
```

## 📋 Cache Configurations

The system includes predefined configurations for different data types:

```typescript
export const CACHE_CONFIGS = {
  // API responses - short TTL with SWR
  API_RESPONSES: {
    strategy: 'hybrid',
    ttl: 5 * 60 * 1000, // 5 minutes
    invalidationStrategy: 'stale-while-revalidate',
    namespace: 'api'
  },

  // Song data - medium TTL with versioning
  SONGS: {
    strategy: 'localStorage',
    ttl: 30 * 60 * 1000, // 30 minutes
    invalidationStrategy: 'versioned',
    namespace: 'songs',
    compression: true
  },

  // Audio analysis - memory only, short TTL
  AUDIO_ANALYSIS: {
    strategy: 'memory',
    ttl: 2 * 60 * 1000, // 2 minutes
    invalidationStrategy: 'ttl',
    namespace: 'audio'
  },

  // Media assets - IndexedDB for large files
  MEDIA_ASSETS: {
    strategy: 'indexedDB',
    ttl: 7 * 24 * 60 * 60 * 1000, // 7 days
    invalidationStrategy: 'ttl',
    namespace: 'media',
    maxSize: 100 * 1024 * 1024 // 100MB
  }
};
```

## 🎯 Storage Strategies

### Memory Cache
- **Best for**: Frequently accessed, small data
- **Pros**: Fastest access, no serialization overhead
- **Cons**: Lost on page refresh, limited by available RAM

### LocalStorage Cache
- **Best for**: User preferences, session data
- **Pros**: Persistent across sessions, good performance
- **Cons**: 5-10MB limit, synchronous API

### IndexedDB Cache
- **Best for**: Large media files, offline data
- **Pros**: Large storage capacity, asynchronous
- **Cons**: Complex API, slower than localStorage

### Hybrid Cache
- **Best for**: Mixed data types with intelligent routing
- **Pros**: Optimal performance, automatic optimization
- **Cons**: More complex, harder to debug

## 🔄 Invalidation Strategies

### TTL (Time-to-Live)
```typescript
// Automatic expiration after specified time
const config = {
  ttl: 10 * 60 * 1000, // 10 minutes
  invalidationStrategy: 'ttl'
};
```

### Dependency-Based
```typescript
// Invalidate when related data changes
await cacheManager.set('SONGS', 'song-123', data, {
  dependencies: ['songs', 'user-favorites']
});

// Later, invalidate all song-related caches
await cacheManager.invalidate(['songs']);
```

### Stale-While-Revalidate
```typescript
// Serve stale data while fetching fresh data in background
const config = {
  invalidationStrategy: 'stale-while-revalidate',
  ttl: 5 * 60 * 1000 // Consider stale after 5 minutes
};
```

### Versioned
```typescript
// Invalidate when version changes
await cacheManager.set('API_RESPONSES', 'endpoint', data, {
  version: 'v2.1.0'
});

// Invalidate all v2.0.x caches
await cacheManager.invalidateByVersion('API_RESPONSES', 'v2.1.0');
```

## 📊 Monitoring and Debugging

### Cache Statistics
```typescript
import { useCacheStats } from '@/composables/useCache';

const { stats, totalHitRate, totalSize } = useCacheStats();

// Get detailed breakdown
const detailedStats = await cacheManager.getDetailedStats();
```

### Performance Monitoring
```typescript
import { cacheMonitor } from '@/services/cache';

// Start monitoring
cacheMonitor.startMonitoring();

// Get performance metrics
const metrics = await cacheMonitor.getMetrics();

// Get alerts
const alerts = cacheMonitor.getAlerts();
```

### Debug Panel Component
```vue
<template>
  <!-- Cache debug panel has been removed -->
  <!-- Use browser dev tools or custom logging for cache debugging -->
</template>

<script setup lang="ts">
// CacheDebugPanel has been removed
// Use cache composables directly for debugging if needed
</script>
```

## 🔧 Service Worker Integration

The system includes a service worker for advanced caching:

```javascript
// public/sw.js
// Implements cache-first, network-first, and stale-while-revalidate strategies
// Provides offline support and background sync
```

### Background Sync
```typescript
import { swManager } from '@/services/cache';

// Register for background sync
await swManager.registerBackgroundSync('practice-session-sync');

// Data will be synced when network is available
```

## 🎵 Music App Specific Features

### Audio File Caching
```typescript
import { mediaCache } from '@/services/cache';

// Cache audio for offline playback
const audioEntry = await mediaCache.cacheAudio(
  'https://example.com/backing-track.mp3',
  { songId: 'song-123', type: 'backing_track', priority: 'high' }
);

// Create playable URL
const audioUrl = mediaCache.createObjectURL(audioEntry.blob);
```

### Practice Session Caching
```typescript
import { practiceCache } from '@/services/cache';

// Cache practice session (works offline)
await practiceCache.cachePracticeSession({
  songId: 'song-123',
  accuracy: 85,
  duration: 300000,
  mistakes: [/* ... */]
}, true); // offline = true

// Sync when online
await practiceCache.syncOfflineData();
```

### Smart API Caching
```typescript
import { cachedApiService } from '@/services/cached-api';

// Automatically cached with intelligent invalidation
const songs = await cachedApiService.searchSongs({
  artist: 'Beatles',
  title: 'Yesterday'
});

// Background refresh for frequently accessed data
const popularSongs = await cachedApiService.getPopularSongs({
  backgroundRefresh: true
});
```

## 🧪 Testing

### Cache Testing Utilities
```typescript
// Clear all caches for clean test state
await cacheManager.clear();

// Mock cache responses
const mockCache = new MemoryCacheProvider();
mockCache.set('test-key', mockData);
```

### Performance Testing
```typescript
// Measure cache performance
const startTime = performance.now();
const data = await cacheManager.get('SONGS', 'song-123');
const cacheTime = performance.now() - startTime;

console.log(`Cache retrieval took ${cacheTime}ms`);
```

## 🚨 Error Handling

The system includes comprehensive error handling:

```typescript
// Graceful fallbacks
try {
  const data = await cacheManager.get('SONGS', 'song-123');
} catch (error) {
  // Falls back to network request
  const data = await apiService.getSong('song-123');
}

// Stale data fallback
const data = await apiCache.cachedCall({
  key: 'song-123',
  configKey: 'SONGS',
  fetcher: () => apiService.getSong('song-123')
}); // Returns stale data if network fails
```

## 📈 Performance Optimization

### Best Practices

1. **Use appropriate cache strategies**:
   - Memory for hot data
   - localStorage for persistent small data
   - IndexedDB for large files

2. **Set appropriate TTLs**:
   - Short TTL for frequently changing data
   - Long TTL for static assets

3. **Implement dependency tracking**:
   - Group related data with dependencies
   - Batch invalidations for efficiency

4. **Monitor cache performance**:
   - Track hit rates and optimize accordingly
   - Set up alerts for performance degradation

### Memory Management
```typescript
// Automatic cleanup
cacheManager.cleanup(); // Removes expired entries

// Manual optimization
cacheManager.optimize(); // Promotes/demotes based on access patterns

// Storage limits
await mediaCache.optimizeStorage(80 * 1024 * 1024); // Keep under 80MB
```

## 🔒 Security Considerations

- Sensitive data is never cached in persistent storage
- Cache keys are namespaced to prevent conflicts
- Automatic cleanup of expired sensitive data
- Optional encryption for stored data

## 📚 API Reference

### CacheManager
- `get<T>(configKey, key): Promise<T | null>`
- `set<T>(configKey, key, data, options?): Promise<void>`
- `delete(configKey, key): Promise<void>`
- `clear(configKey?): Promise<void>`
- `invalidate(dependencies): Promise<void>`

### Cache Composables
- `useCache<T>(configKey, key, options?)`
- `useCachedApi<T>(fetcher, cacheKey, options?)`
- `useMediaCache(url, type, options?)`
- `usePracticeCache(songId)`
- `useCacheStats()`

### Performance Monitoring
- `cacheMonitor.startMonitoring(intervalMs?)`
- `cacheMonitor.getMetrics(strategy?)`
- `cacheMonitor.getAlerts(unresolved?)`
- `cacheMonitor.analyzePerformance()`

## 🤝 Contributing

1. Follow the established patterns for new cache providers
2. Add comprehensive TypeScript types
3. Include performance monitoring integration
4. Write tests for new functionality
5. Update documentation

## 📄 License

This caching system is part of the Amplitude project and follows the same license terms.
