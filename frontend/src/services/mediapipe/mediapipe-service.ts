import type { ComputerVisionResult } from '@/types';
import { logger } from '@/services/logger';
import { MEDIAPIPE_CDN_URLS, DEFAULT_MEDIAPIPE_CONFIG } from './constants';
import type { MediaPipeConfig, HandResults } from './types';
import { loadMediaPipeModules } from './utils';
import { HandProcessor } from './core';
import { CameraManager } from './core';

/**
 * MediaPipe Service - Refactored with modular architecture
 * Main orchestrator for MediaPipe-based computer vision functionality
 */
export class MediaPipeService {
  private hands: any | null = null;
  private isInitialized = false;
  private processingCallback: ((result: ComputerVisionResult) => void) | null = null;
  private canvasElement: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;
  
  // Modular components
  private handProcessor: HandProcessor;
  private cameraManager: CameraManager | null = null;

  constructor(private config: MediaPipeConfig = DEFAULT_MEDIAPIPE_CONFIG) {
    this.handProcessor = new HandProcessor();
  }

  /**
   * Initialize MediaPipe service with video and canvas elements
   */
  async initialize(
    videoElement: HTMLVideoElement,
    canvasElement: HTMLCanvasElement
  ): Promise<void> {
    try {
      logger.info('Starting MediaPipe initialization', {
        service: 'mediapipe',
        hasVideoElement: !!videoElement,
        hasCanvasElement: !!canvasElement,
        videoReadyState: videoElement.readyState,
        videoSrc: videoElement.src,
        canvasWidth: canvasElement.width,
        canvasHeight: canvasElement.height,
      });

      // Load MediaPipe modules first
      const modules = await loadMediaPipeModules();
      logger.info('MediaPipe modules loaded, proceeding with initialization', {
        service: 'mediapipe',
        hasHands: !!modules.Hands,
        hasCamera: !!modules.Camera,
      });
      
      this.canvasElement = canvasElement;
      this.canvasCtx = canvasElement.getContext('2d');
      
      if (!this.canvasCtx) {
        throw new Error('Could not get canvas context');
      }

      logger.info('Canvas context obtained, initializing MediaPipe Hands', {
        service: 'mediapipe',
        canvasContext: !!this.canvasCtx,
      });

      // Initialize MediaPipe Hands with better error handling
      this.hands = new modules.Hands({
        locateFile: (file: string) => {
          // Use CDN for MediaPipe assets to avoid service worker conflicts
          const url = `${MEDIAPIPE_CDN_URLS.HANDS_MODELS}${file}`;
          logger.debug('MediaPipe locateFile called', {
            service: 'mediapipe',
            file,
            url,
          });
          return url;
        }
      });

      logger.info('MediaPipe Hands instance created, setting options', {
        service: 'mediapipe',
        config: this.config,
      });

      this.hands.setOptions({
        maxNumHands: this.config.maxNumHands,
        modelComplexity: this.config.modelComplexity,
        minDetectionConfidence: this.config.minDetectionConfidence,
        minTrackingConfidence: this.config.minTrackingConfidence,
      });

      logger.info('MediaPipe options set, configuring callbacks', {
        service: 'mediapipe',
      });

      // Set up drawing functions for hand processor
      this.handProcessor.setDrawingFunctions(modules.drawConnectors, modules.drawLandmarks);

      // Set up results callback
      this.hands.onResults((results: HandResults) => {
        this.processResults(results);
      });

      logger.info('MediaPipe results callback configured, initializing camera manager', {
        service: 'mediapipe',
        videoElement: {
          width: videoElement.videoWidth,
          height: videoElement.videoHeight,
          readyState: videoElement.readyState,
        },
      });

      // Initialize camera manager
      this.cameraManager = new CameraManager(videoElement, this.config);
      await this.cameraManager.initialize(this.hands, modules.Camera);

      logger.info('Camera manager initialized, marking service as ready', {
        service: 'mediapipe',
        hasCameraManager: !!this.cameraManager,
      });

      this.isInitialized = true;
      logger.info('MediaPipe service initialized successfully', {
        service: 'mediapipe',
        config: this.config,
      });

    } catch (error) {
      logger.error('Failed to initialize MediaPipe', {
        service: 'mediapipe',
        config: this.config,
        errorType: (error as Error).name,
        errorMessage: (error as Error).message,
        stack: (error as Error).stack,
        hasVideoElement: !!videoElement,
        hasCanvasElement: !!canvasElement,
        videoReadyState: videoElement?.readyState,
      }, error as Error);
      
      // Clean up any partial initialization
      this.cleanup();
      
      throw new Error(`MediaPipe initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Start MediaPipe processing
   */
  async start(): Promise<void> {
    if (!this.isInitialized || !this.cameraManager) {
      throw new Error('MediaPipe service not initialized');
    }

    try {
      await this.cameraManager.start();
      logger.info('MediaPipe camera started', {
        service: 'mediapipe',
        isInitialized: this.isInitialized,
      });
    } catch (error) {
      logger.error('Failed to start MediaPipe camera', {
        service: 'mediapipe',
      }, error as Error);
      throw error;
    }
  }

  /**
   * Stop MediaPipe processing
   */
  stop(): void {
    if (this.cameraManager) {
      this.cameraManager.stop();
      logger.info('MediaPipe camera stopped', {
        service: 'mediapipe',
        wasRunning: this.cameraManager.isRunning(),
      });
    }
  }

  /**
   * Set callback for processing results
   */
  setProcessingCallback(callback: (result: ComputerVisionResult) => void): void {
    this.processingCallback = callback;
  }

  /**
   * Update MediaPipe configuration
   */
  updateConfig(newConfig: Partial<MediaPipeConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    if (this.cameraManager && this.isInitialized) {
      this.cameraManager.updateConfig(this.config);
    }
  }

  /**
   * Update fret boundaries for calibration
   */
  updateFretBoundaries(boundaries: number[]): void {
    if (this.handProcessor) {
      this.handProcessor.updateFretBoundaries(boundaries);
    }
  }

  /**
   * Process MediaPipe results using hand processor
   */
  private processResults(results: HandResults): void {
    if (!this.canvasElement || !this.canvasCtx) return;

    this.handProcessor.processResults(
      results,
      this.canvasElement,
      this.canvasCtx,
      this.processingCallback
    );
  }

  /**
   * Clean up partial initialization
   */
  private cleanup(): void {
    this.isInitialized = false;
    this.hands = null;
    this.cameraManager?.dispose();
    this.cameraManager = null;
    this.canvasElement = null;
    this.canvasCtx = null;
  }

  // Utility methods for external use
  public getIsInitialized(): boolean {
    return this.isInitialized;
  }

  isRunning(): boolean {
    return this.cameraManager?.isRunning() || false;
  }

  getConfig(): MediaPipeConfig {
    return { ...this.config };
  }

  /**
   * Get service status
   */
  getStatus(): {
    isInitialized: boolean;
    isRunning: boolean;
    config: MediaPipeConfig;
    cameraStatus?: ReturnType<CameraManager['getStatus']>;
  } {
    return {
      isInitialized: this.isInitialized,
      isRunning: this.isRunning(),
      config: this.getConfig(),
      cameraStatus: this.cameraManager?.getStatus(),
    };
  }

  /**
   * Clean up all resources
   */
  dispose(): void {
    this.stop();
    
    if (this.hands) {
      this.hands.close();
      this.hands = null;
    }
    
    this.cameraManager?.dispose();
    this.cameraManager = null;
    this.handProcessor?.dispose();
    this.canvasElement = null;
    this.canvasCtx = null;
    this.processingCallback = null;
    this.isInitialized = false;
    
    logger.info('MediaPipe service disposed', {
      service: 'mediapipe',
      wasInitialized: this.isInitialized,
    });
  }
}

// Singleton instance
let mediaPipeInstance: MediaPipeService | null = null;

export const getMediaPipeService = (): MediaPipeService => {
  if (!mediaPipeInstance) {
    mediaPipeInstance = new MediaPipeService();
  }
  return mediaPipeInstance;
};

export const createMediaPipeService = (config?: Partial<MediaPipeConfig>): MediaPipeService => {
  const fullConfig: MediaPipeConfig = {
    ...DEFAULT_MEDIAPIPE_CONFIG,
    ...config
  };
  return new MediaPipeService(fullConfig);
};
