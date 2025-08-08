/**
 * Amplitude Service Worker
 * Advanced caching strategies for offline functionality
 * Implements network-first, cache-first, and stale-while-revalidate patterns
 */

/* jshint esversion: 10 */

const CACHE_NAME = 'amplitude-cache-v1';
const STATIC_CACHE = 'amplitude-static-v1';
const DYNAMIC_CACHE = 'amplitude-dynamic-v1';
const API_CACHE = 'amplitude-api-v1';

// Cache strategies configuration
const CACHE_STRATEGIES = {
  // Static assets - cache first with long TTL
  static: {
    pattern: /\.(js|css|woff2?|ttf|eot|svg|ico|png|jpg|jpeg|gif|webp)$/,
    strategy: 'cacheFirst',
    cacheName: STATIC_CACHE,
    maxAge: 365 * 24 * 60 * 60 * 1000, // 1 year
  },
  
  // API responses - network first with fallback
  api: {
    pattern: /\/api\//,
    strategy: 'networkFirst',
    cacheName: API_CACHE,
    maxAge: 5 * 60 * 1000, // 5 minutes
    networkTimeout: 3000,
  },
  
  // Audio files - cache first for offline support
  audio: {
    pattern: /\.(mp3|wav|ogg|m4a|aac)$/,
    strategy: 'cacheFirst',
    cacheName: DYNAMIC_CACHE,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  },
  
  // HTML pages - stale while revalidate
  pages: {
    pattern: /\.html$|\/$/,
    strategy: 'staleWhileRevalidate',
    cacheName: DYNAMIC_CACHE,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  }
};

// Install event - cache essential resources
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll([
          '/',
          '/index.html',
          '/manifest.json',
          '/favicon.svg',
        ]);
      })
      .then(() => {
        console.log('[SW] Static assets cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Failed to cache static assets:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME && 
                cacheName !== STATIC_CACHE && 
                cacheName !== DYNAMIC_CACHE && 
                cacheName !== API_CACHE) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('[SW] Service worker activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests and chrome-extension requests
  if (request.method !== 'GET' || url.protocol === 'chrome-extension:') {
    return;
  }
  
  // Skip MediaPipe module requests from Vite dev server and CDN (let them pass through)
  if (url.pathname.includes('@mediapipe/') || 
      url.hostname === 'cdn.jsdelivr.net' || 
      url.hostname === 'storage.googleapis.com') {
    console.log('[SW] Skipping MediaPipe module:', url.href);
    return; // Let the browser handle these directly
  }
  
  // Skip Vite's special @fs/ URLs during development
  if (url.pathname.includes('/@fs/') && url.pathname.includes('@mediapipe/')) {
    console.log('[SW] Skipping Vite @fs MediaPipe URL:', url.href);
    return;
  }
  
  // Find matching cache strategy
  const strategy = findCacheStrategy(request);
  
  if (strategy) {
    event.respondWith(handleRequest(request, strategy));
  }
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync:', event.tag);
  
  if (event.tag === 'practice-session-sync') {
    event.waitUntil(syncPracticeSessions());
  }
});

// Push notifications for practice reminders
self.addEventListener('push', (event) => {
  console.log('[SW] Push notification received');
  
  const options = {
    body: event.data ? event.data.text() : 'Time for your practice session!',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: 'practice-reminder',
    actions: [
      {
        action: 'start-practice',
        title: 'Start Practice'
      },
      {
        action: 'dismiss',
        title: 'Dismiss'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification('Amplitude - Practice Time!', options)
  );
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  if (event.action === 'start-practice') {
    event.waitUntil(
      clients.openWindow('/practice')
    );
  }
});

// Helper functions

function findCacheStrategy(request) {
  const url = new URL(request.url);
  
  for (const [name, config] of Object.entries(CACHE_STRATEGIES)) {
    if (config.pattern.test(url.pathname) || config.pattern.test(url.href)) {
      return { name, ...config };
    }
  }
  
  return null;
}

async function handleRequest(request, strategy) {
  switch (strategy.strategy) {
    case 'cacheFirst':
      return cacheFirst(request, strategy);
    case 'networkFirst':
      return networkFirst(request, strategy);
    case 'staleWhileRevalidate':
      return staleWhileRevalidate(request, strategy);
    default:
      return fetch(request);
  }
}

async function cacheFirst(request, strategy) {
  try {
    const cache = await caches.open(strategy.cacheName);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      // Check if cached response is still fresh
      const cachedDate = new Date(cachedResponse.headers.get('date') || 0);
      const now = new Date();
      const age = now.getTime() - cachedDate.getTime();
      
      if (age < strategy.maxAge) {
        console.log('[SW] Cache hit (fresh):', request.url);
        return cachedResponse;
      } else {
        console.log('[SW] Cache hit (stale):', request.url);
        // Return stale content but update in background
        updateCacheInBackground(request, cache);
        return cachedResponse;
      }
    }
    
    // Cache miss - fetch from network
    console.log('[SW] Cache miss, fetching:', request.url);
    const networkResponse = await fetch(request);
    
    if (networkResponse && networkResponse.status === 200) {
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.error('[SW] Cache first strategy failed:', error);
    
    // Try to return cached version as fallback
    const cache = await caches.open(strategy.cacheName);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      console.log('[SW] Returning stale cache due to network error');
      return cachedResponse;
    }
    
    throw error;
  }
}

async function networkFirst(request, strategy) {
  try {
    // Try network first with timeout
    const networkPromise = fetch(request);
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Network timeout')), strategy.networkTimeout || 3000);
    });
    
    const networkResponse = await Promise.race([networkPromise, timeoutPromise]);
    
    if (networkResponse && networkResponse.status === 200) {
      console.log('[SW] Network success:', request.url);
      
      // Update cache with fresh response
      const cache = await caches.open(strategy.cacheName);
      cache.put(request, networkResponse.clone());
      
      return networkResponse;
    }
    
    throw new Error('Network response not ok');
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    
    // Fallback to cache
    const cache = await caches.open(strategy.cacheName);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      console.log('[SW] Cache fallback success');
      return cachedResponse;
    }
    
    // If no cache, return error response
    console.error('[SW] Network first strategy failed completely:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Network unavailable and no cached version available',
        offline: true 
      }),
      { 
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

async function staleWhileRevalidate(request, strategy) {
  const cache = await caches.open(strategy.cacheName);
  const cachedResponse = await cache.match(request);
  
  // Always try to fetch fresh version
  const fetchPromise = fetch(request).then((networkResponse) => {
    if (networkResponse && networkResponse.status === 200) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  }).catch((error) => {
    console.log('[SW] Background fetch failed:', error);
    return null;
  });
  
  // Return cached version immediately if available
  if (cachedResponse) {
    console.log('[SW] Stale while revalidate (cached):', request.url);
    
    // Check cache age
    const cachedDate = new Date(cachedResponse.headers.get('date') || 0);
    const now = new Date();
    const age = now.getTime() - cachedDate.getTime();
    
    if (age < strategy.maxAge) {
      // Fresh cache, don't wait for network
      void fetchPromise; // Fire and forget
      return cachedResponse;
    } else {
      // Stale cache, prefer network but don't wait too long
      try {
        const networkResponse = await Promise.race([
          fetchPromise,
          new Promise((resolve) => setTimeout(() => resolve(null), 1000))
        ]);
        
        return networkResponse || cachedResponse;
      } catch {
        return cachedResponse;
      }
    }
  }
  
  // No cache, wait for network
  console.log('[SW] Stale while revalidate (network):', request.url);
  try {
    return await fetchPromise;
  } catch (error) {
    console.error('[SW] Stale while revalidate failed:', error);
    throw error;
  }
}

async function updateCacheInBackground(request, cache) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.status === 200) {
      cache.put(request, networkResponse.clone());
      console.log('[SW] Background cache update successful');
    }
  } catch (error) {
    console.log('[SW] Background cache update failed:', error);
  }
}

async function syncPracticeSessions() {
  try {
    console.log('[SW] Syncing practice sessions...');
    
    // Get offline practice sessions from IndexedDB
    // This would integrate with your practice cache service
    const db = await openIndexedDB();
    const sessions = await getOfflineSessions(db);
    
    for (const session of sessions) {
      try {
        // Sync each session
        await syncSession(session);
        await markSessionSynced(db, session.id);
      } catch (error) {
        console.error('[SW] Failed to sync session:', session.id, error);
      }
    }
    
    console.log('[SW] Practice session sync completed');
  } catch (error) {
    console.error('[SW] Practice session sync failed:', error);
  }
}

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('amplitude-cache', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function getOfflineSessions(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['cache'], 'readonly');
    const store = transaction.objectStore('cache');
    const request = store.getAll();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const sessions = request.result.filter(item => 
        item.key.includes('practice:') && !item.synced
      );
      resolve(sessions);
    };
  });
}

async function syncSession(session) {
  const response = await fetch('/api/practice/sessions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(session.data)
  });
  
  if (!response.ok) {
    throw new Error(`Sync failed: ${response.status}`);
  }
  
  return response.json();
}

async function markSessionSynced(db, sessionId) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['cache'], 'readwrite');
    const store = transaction.objectStore('cache');
    
    const getRequest = store.get(sessionId);
    getRequest.onsuccess = () => {
      const session = getRequest.result;
      if (session) {
        session.synced = true;
        const putRequest = store.put(session);
        putRequest.onerror = () => reject(putRequest.error);
        putRequest.onsuccess = () => resolve();
      } else {
        resolve();
      }
    };
    getRequest.onerror = () => reject(getRequest.error);
  });
}

// Cache management utilities
self.addEventListener('message', (event) => {
  const { type, payload } = event.data;
  
  switch (type) {
    case 'CACHE_CLEAR':
      clearCache(payload.cacheName);
      break;
    case 'CACHE_STATS':
      getCacheStats().then(stats => {
        event.ports[0].postMessage({ type: 'CACHE_STATS_RESPONSE', payload: stats });
      });
      break;
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
  }
});

async function clearCache(cacheName) {
  try {
    if (cacheName) {
      await caches.delete(cacheName);
      console.log('[SW] Cleared cache:', cacheName);
    } else {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map(name => caches.delete(name)));
      console.log('[SW] Cleared all caches');
    }
  } catch (error) {
    console.error('[SW] Failed to clear cache:', error);
  }
}

async function getCacheStats() {
  try {
    const cacheNames = await caches.keys();
    const stats = {};
    
    for (const cacheName of cacheNames) {
      const cache = await caches.open(cacheName);
      const keys = await cache.keys();
      stats[cacheName] = {
        entries: keys.length,
        name: cacheName
      };
    }
    
    return stats;
  } catch (error) {
    console.error('[SW] Failed to get cache stats:', error);
    return {};
  }
}
