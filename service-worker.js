// Service Worker for PWA functionality
// **تعديل: زيادة إصدار الـ Cache**
const CACHE_NAME = 'ai-study-assistant-v1.1.0'; 
const CACHE_URLS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/firebase.js',
  '/ai.js',
  '/manifest.json',
  // **تعديل: إضافة ملف الثوابت المحلي (إذا كان موجودًا)**
  '/constants.js',
  '/assets/icons/icon-72x72.png',
  '/assets/icons/icon-192x192.png',
  '/assets/icons/icon-512x512.png',
  // CDN URLs
  'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js',
  'https://cdn.jsdelivr.net/npm/marked/marked.min.js',
  'https://cdn.jsdelivr.net/npm/dompurify@3.0.5/dist/purify.min.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js'
];

// Install event - cache static assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Caching static assets');
        return cache.addAll(CACHE_URLS);
      })
      .then(() => self.skipWaiting())
      .catch(err => console.error('Cache installation failed:', err))
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', event => {
  // Skip non-GET requests and chrome-extension requests
  if (event.request.method !== 'GET' || 
      event.request.url.startsWith('chrome-extension://')) {
    return;
  }

  // **تعديل: إزالة استثناء Firebase من الـ Fetch**
  // (لأنها موجودة الآن في CACHE_URLS، ويمكن تطبيق Stale-While-Revalidate عليها)
  if (event.request.url.includes('openrouter.ai')) {
    // ترك OpenRouter API ليمر مباشرة عبر الشبكة
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // 1. Return cached response if found (Cache First)
        if (response) {
          // **تحسين: Stale-While-Revalidate للـ CDN**
          if (event.request.url.includes('jsdelivr.net') || event.request.url.includes('gstatic.com')) {
            // جلب نسخة جديدة في الخلفية للتحديث التالي
            updateCacheInBackground(event.request);
          }
          return response;
        }

        // 2. Not found in cache, proceed to network
        const fetchRequest = event.request.clone();

        return fetch(fetchRequest)
          .then(response => {
            // Check if we received a valid response
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Clone the response and cache the new response (Network First for uncached items)
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(error => {
            console.log('Fetch failed; attempting fallback:', error);
            
            // Fallback logic
            if (event.request.headers.get('Accept').includes('text/html')) {
              return caches.match('/index.html');
            }
            
            return caches.match(event.request.url);
          });
      })
  );
});

// Helper function for Stale-While-Revalidate strategy
function updateCacheInBackground(request) {
  caches.open(CACHE_NAME).then(cache => {
    return fetch(request).then(response => {
      // Check for a valid response before caching
      if (response.status === 200) {
        return cache.put(request, response.clone());
      }
    });
  }).catch(err => {
    console.warn('Background cache update failed:', err);
  });
}

// Background sync for offline messages
self.addEventListener('sync', event => {
  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages());
  }
});

async function syncMessages() {
  console.log('Syncing offline messages...');
  // Implementation for syncing offline messages with server
  // This would sync any messages saved in IndexedDB while offline
}

// Push notifications
self.addEventListener('push', event => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body || 'New message from AI Study Assistant',
    icon: '/assets/icons/icon-192x192.png',
    badge: '/assets/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/'
    },
    actions: [
      {
        action: 'open',
        title: 'Open App'
      },
      {
        action: 'close',
        title: 'Close'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'AI Study Assistant', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  if (event.action === 'open') {
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then(clientList => {
        for (const client of clientList) {
          if (client.url === '/' && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(event.notification.data.url);
        }
      })
    );
  }
});

// Periodic sync for updates (requires periodic sync permission)
self.addEventListener('periodicsync', event => {
  if (event.tag === 'update-content') {
    event.waitUntil(updateCachedContent());
  }
});

async function updateCachedContent() {
  console.log('Updating cached content...');
  const cache = await caches.open(CACHE_NAME);
  
  // **تحسين: استخدام Promise.all للتحديث المتزامن**
  await Promise.all(CACHE_URLS.map(async (url) => {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await cache.put(url, response);
      }
    } catch (error) {
      console.log(`Failed to update ${url}:`, error);
    }
  }));
}

// Handle messages from the main thread
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});