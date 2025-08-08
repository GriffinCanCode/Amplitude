import { logger } from '@/services/logger';
import { MEDIAPIPE_CDN_URLS, SCRIPT_LOAD_TIMEOUT, MEDIAPIPE_INIT_DELAY } from '../constants';

// Dynamic imports to avoid Vite ES module issues with MediaPipe
let Hands: any;
let Camera: any;
let drawConnectors: any;
let drawLandmarks: any;

export interface MediaPipeModules {
  Hands: any;
  Camera: any;
  drawConnectors: any;
  drawLandmarks: any;
}

/**
 * Helper function to load scripts dynamically with timeout support
 */
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // Check if script is already loaded
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.crossOrigin = 'anonymous';
    
    // Set up timeout
    const timeoutId = setTimeout(() => {
      logger.error(`Script loading timeout: ${src}`, { service: 'mediapipe' });
      reject(new Error(`Script loading timeout: ${src}`));
    }, SCRIPT_LOAD_TIMEOUT);
    
    script.onload = () => {
      clearTimeout(timeoutId);
      logger.info(`Successfully loaded script: ${src}`, { service: 'mediapipe' });
      resolve();
    };
    
    script.onerror = (error) => {
      clearTimeout(timeoutId);
      logger.error(`Failed to load script: ${src}`, { service: 'mediapipe', error });
      reject(new Error(`Failed to load script: ${src}`));
    };
    
    document.head.appendChild(script);
  });
}

/**
 * Load all MediaPipe modules from CDN
 */
export async function loadMediaPipeModules(): Promise<MediaPipeModules> {
  if (Hands && Camera && drawConnectors && drawLandmarks) {
    return { Hands, Camera, drawConnectors, drawLandmarks };
  }

  try {
    logger.info('Starting MediaPipe module loading via CDN', {
      service: 'mediapipe',
      userAgent: navigator.userAgent,
      isSecureContext: window.isSecureContext,
      location: window.location.href,
      serviceWorkerController: !!navigator.serviceWorker?.controller,
    });

    // Load MediaPipe scripts from CDN with correct versioning
    await Promise.all([
      loadScript(MEDIAPIPE_CDN_URLS.CAMERA_UTILS),
      loadScript(MEDIAPIPE_CDN_URLS.DRAWING_UTILS),
      loadScript(MEDIAPIPE_CDN_URLS.HANDS),
    ]);

    // Wait a bit for scripts to initialize
    await new Promise(resolve => setTimeout(resolve, MEDIAPIPE_INIT_DELAY));

    // Log all available window properties for debugging
    const windowProps = Object.getOwnPropertyNames(window).filter(prop => 
      prop.toLowerCase().includes('hands') || 
      prop.toLowerCase().includes('camera') || 
      prop.toLowerCase().includes('drawing') ||
      prop.toLowerCase().includes('mediapipe')
    );
    
    logger.info('Available window properties after loading MediaPipe scripts', {
      service: 'mediapipe',
      windowProps,
      allProps: Object.getOwnPropertyNames(window).length
    });

    // Access globals set by the loaded scripts - MediaPipe uses these exact names
    if (typeof (window as any).Camera !== 'undefined') {
      Camera = (window as any).Camera;
    }
    
    if (typeof (window as any).drawConnectors !== 'undefined') {
      drawConnectors = (window as any).drawConnectors;
    }
    
    if (typeof (window as any).drawLandmarks !== 'undefined') {
      drawLandmarks = (window as any).drawLandmarks;
    }
    
    if (typeof (window as any).Hands !== 'undefined') {
      Hands = (window as any).Hands;
    }

    logger.info('Checking loaded MediaPipe modules', {
      service: 'mediapipe',
      hasHands: !!Hands,
      hasCamera: !!Camera,
      hasDrawConnectors: !!drawConnectors,
      hasDrawLandmarks: !!drawLandmarks,
      windowKeys: Object.keys(window).filter(k => 
        k.toLowerCase().includes('mediapipe') || 
        k.toLowerCase().includes('hands') || 
        k.toLowerCase().includes('camera') || 
        k.toLowerCase().includes('drawing')
      ),
    });
    
    // Final verification
    if (!Hands || !Camera || !drawConnectors || !drawLandmarks) {
      const missing = [];
      if (!Hands) missing.push('Hands');
      if (!Camera) missing.push('Camera');
      if (!drawConnectors) missing.push('drawConnectors');
      if (!drawLandmarks) missing.push('drawLandmarks');
      throw new Error(`MediaPipe modules failed to load properly: ${missing.join(', ')}`);
    }
    
    logger.info('All MediaPipe modules loaded successfully via CDN', {
      service: 'mediapipe',
      loadedModules: {
        hands: !!Hands,
        camera: !!Camera,
        drawConnectors: !!drawConnectors,
        drawLandmarks: !!drawLandmarks,
      },
    });

    return { Hands, Camera, drawConnectors, drawLandmarks };

  } catch (error) {
    logger.error('Failed to load MediaPipe modules via CDN', {
      service: 'mediapipe',
      errorType: (error as Error).name,
      errorMessage: (error as Error).message,
      userAgent: navigator.userAgent,
      isSecureContext: window.isSecureContext,
    }, error as Error);
    throw new Error(`MediaPipe modules failed to load: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Get already loaded MediaPipe modules (without loading)
 */
export function getLoadedModules(): MediaPipeModules | null {
  if (Hands && Camera && drawConnectors && drawLandmarks) {
    return { Hands, Camera, drawConnectors, drawLandmarks };
  }
  return null;
}

/**
 * Check if MediaPipe modules are loaded
 */
export function areModulesLoaded(): boolean {
  return !!(Hands && Camera && drawConnectors && drawLandmarks);
}
