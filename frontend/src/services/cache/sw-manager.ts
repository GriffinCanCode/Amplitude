/**
 * Service Worker Manager
 * Handles service worker registration, updates, and communication
 * Integrates with the caching system for advanced offline functionality
 */

import { logger } from '@/services/logger';

export interface ServiceWorkerMessage {
  type: string;
  payload?: any;
}

export interface ServiceWorkerResponse {
  type: string;
  payload?: any;
}

export class ServiceWorkerManager {
  private registration: ServiceWorkerRegistration | null = null;
  private updateAvailable = false;
  private messageHandlers: Map<string, (payload: any) => void> = new Map();

  /**
   * Register the service worker
   */
  async register(): Promise<void> {
    if (!('serviceWorker' in navigator)) {
      logger.warn('Service Worker not supported', {
        service: 'sw-manager',
      });
      return;
    }

    try {
      logger.info('Registering service worker', {
        service: 'sw-manager',
      });

      this.registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      logger.info('Service worker registered successfully', {
        service: 'sw-manager',
        scope: this.registration.scope,
      });

      // Set up event listeners
      this.setupEventListeners();

      // Check for updates
      this.checkForUpdates();

    } catch (error) {
      logger.error('Service worker registration failed', {
        service: 'sw-manager',
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Unregister the service worker
   */
  async unregister(): Promise<void> {
    if (this.registration) {
      try {
        await this.registration.unregister();
        logger.info('Service worker unregistered', {
          service: 'sw-manager',
        });
      } catch (error) {
        logger.error('Failed to unregister service worker', {
          service: 'sw-manager',
          errorType: (error as Error).name,
        }, error as Error);
      }
    }
  }

  /**
   * Update the service worker
   */
  async update(): Promise<void> {
    if (!this.registration) {
      logger.warn('No service worker registration to update', {
        service: 'sw-manager',
      });
      return;
    }

    try {
      await this.registration.update();
      logger.info('Service worker update initiated', {
        service: 'sw-manager',
      });
    } catch (error) {
      logger.error('Service worker update failed', {
        service: 'sw-manager',
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Skip waiting and activate new service worker
   */
  async skipWaiting(): Promise<void> {
    if (this.registration?.waiting) {
      this.postMessage({ type: 'SKIP_WAITING' });
      logger.info('Skip waiting message sent to service worker', {
        service: 'sw-manager',
      });
    }
  }

  /**
   * Send message to service worker
   */
  postMessage(message: ServiceWorkerMessage): void {
    if (this.registration?.active) {
      this.registration.active.postMessage(message);
    } else {
      logger.warn('No active service worker to send message to', {
        service: 'sw-manager',
        messageType: message.type,
      });
    }
  }

  /**
   * Send message to service worker and wait for response
   */
  async sendMessage(message: ServiceWorkerMessage): Promise<ServiceWorkerResponse> {
    return new Promise((resolve, reject) => {
      if (!this.registration?.active) {
        reject(new Error('No active service worker'));
        return;
      }

      const channel = new MessageChannel();
      
      channel.port1.onmessage = (event) => {
        resolve(event.data);
      };

      this.registration.active.postMessage(message, [channel.port2]);

      // Timeout after 10 seconds
      setTimeout(() => {
        reject(new Error('Service worker message timeout'));
      }, 10000);
    });
  }

  /**
   * Clear cache via service worker
   */
  async clearCache(cacheName?: string): Promise<void> {
    try {
      this.postMessage({
        type: 'CACHE_CLEAR',
        payload: { cacheName }
      });
      
      logger.info('Cache clear request sent to service worker', {
        service: 'sw-manager',
        cacheName: cacheName || 'all',
      });
    } catch (error) {
      logger.error('Failed to clear cache via service worker', {
        service: 'sw-manager',
        cacheName: cacheName || 'all',
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Get cache statistics from service worker
   */
  async getCacheStats(): Promise<Record<string, any>> {
    try {
      const response = await this.sendMessage({
        type: 'CACHE_STATS'
      });
      
      return response.payload || {};
    } catch (error) {
      logger.error('Failed to get cache stats from service worker', {
        service: 'sw-manager',
        errorType: (error as Error).name,
      }, error as Error);
      return {};
    }
  }

  /**
   * Register background sync
   */
  async registerBackgroundSync(tag: string): Promise<void> {
    if (!this.registration) {
      logger.warn('No service worker registration for background sync', {
        service: 'sw-manager',
        tag,
      });
      return;
    }

    try {
      if ('sync' in this.registration) {
        await (this.registration as any).sync.register(tag);
        logger.info('Background sync registered', {
          service: 'sw-manager',
          tag,
        });
      } else {
        logger.warn('Background sync not supported', {
          service: 'sw-manager',
        });
      }
    } catch (error) {
      logger.error('Failed to register background sync', {
        service: 'sw-manager',
        tag,
        errorType: (error as Error).name,
      }, error as Error);
    }
  }

  /**
   * Request notification permission and register for push notifications
   */
  async requestNotificationPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      logger.warn('Notifications not supported', {
        service: 'sw-manager',
      });
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      
      if (permission === 'granted') {
        logger.info('Notification permission granted', {
          service: 'sw-manager',
        });
        return true;
      } else {
        logger.info('Notification permission denied', {
          service: 'sw-manager',
          permission,
        });
        return false;
      }
    } catch (error) {
      logger.error('Failed to request notification permission', {
        service: 'sw-manager',
        errorType: (error as Error).name,
      }, error as Error);
      return false;
    }
  }

  /**
   * Subscribe to push notifications
   */
  async subscribeToPush(vapidPublicKey?: string): Promise<PushSubscription | null> {
    if (!this.registration) {
      logger.warn('No service worker registration for push subscription', {
        service: 'sw-manager',
      });
      return null;
    }

    try {
      const subscription = await this.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidPublicKey ? new Uint8Array(this.urlBase64ToUint8Array(vapidPublicKey)) : undefined
      });

      logger.info('Push subscription created', {
        service: 'sw-manager',
        endpoint: subscription.endpoint,
      });

      return subscription;
    } catch (error) {
      logger.error('Failed to create push subscription', {
        service: 'sw-manager',
        errorType: (error as Error).name,
      }, error as Error);
      return null;
    }
  }

  /**
   * Check if service worker is supported
   */
  static isSupported(): boolean {
    return 'serviceWorker' in navigator;
  }

  /**
   * Check if the app is running in standalone mode (PWA)
   */
  static isStandalone(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches ||
           (window.navigator as any).standalone === true;
  }

  /**
   * Check if update is available
   */
  isUpdateAvailable(): boolean {
    return this.updateAvailable;
  }

  /**
   * Get service worker registration
   */
  getRegistration(): ServiceWorkerRegistration | null {
    return this.registration;
  }

  /**
   * Add message handler
   */
  onMessage(type: string, handler: (payload: any) => void): void {
    this.messageHandlers.set(type, handler);
  }

  /**
   * Remove message handler
   */
  offMessage(type: string): void {
    this.messageHandlers.delete(type);
  }

  // Private methods

  private setupEventListeners(): void {
    if (!this.registration) return;

    // Listen for service worker updates
    this.registration.addEventListener('updatefound', () => {
      const newWorker = this.registration!.installing;
      
      if (newWorker) {
        logger.info('New service worker installing', {
          service: 'sw-manager',
        });

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              // New service worker installed, update available
              this.updateAvailable = true;
              logger.info('Service worker update available', {
                service: 'sw-manager',
              });
              
              // Emit custom event
              window.dispatchEvent(new CustomEvent('sw-update-available'));
            } else {
              // First time installation
              logger.info('Service worker installed for the first time', {
                service: 'sw-manager',
              });
            }
          }
        });
      }
    });

    // Listen for service worker messages
    navigator.serviceWorker.addEventListener('message', (event) => {
      const { type, payload } = event.data;
      const handler = this.messageHandlers.get(type);
      
      if (handler) {
        handler(payload);
      } else {
        logger.debug('Unhandled service worker message', {
          service: 'sw-manager',
          messageType: type,
        });
      }
    });

    // Listen for controller change (new service worker activated)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      logger.info('Service worker controller changed', {
        service: 'sw-manager',
      });
      
      // Reload the page to use the new service worker
      window.location.reload();
    });
  }

  private checkForUpdates(): void {
    // Check for updates every hour
    setInterval(() => {
      if (this.registration) {
        this.registration.update().catch(error => {
          logger.warn('Periodic service worker update check failed', {
            service: 'sw-manager',
            errorType: (error as Error).name,
          });
        });
      }
    }, 60 * 60 * 1000); // 1 hour
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}

// Singleton instance
export const swManager = new ServiceWorkerManager();

// Auto-register in production
if (import.meta.env.PROD && ServiceWorkerManager.isSupported()) {
  swManager.register().catch(error => {
    logger.error('Failed to auto-register service worker', {
      service: 'sw-manager',
      errorType: (error as Error).name,
    }, error as Error);
  });
}
