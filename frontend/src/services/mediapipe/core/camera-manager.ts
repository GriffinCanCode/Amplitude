import { logger } from '@/services/logger';
import { VISION_CONFIG } from '@/utils/constants';
import { MEDIAPIPE_CDN_URLS } from '../constants';
import type { CameraOptions, MediaPipeConfig } from '../types';

/**
 * Camera Management Service
 * Responsible for managing MediaPipe camera operations and frame processing
 */
export class CameraManager {
  private camera: any = null;
  private hands: any = null;
  private isActive = false;
  private frameProcessor: (() => Promise<void>) | null = null;

  constructor(
    private videoElement: HTMLVideoElement,
    private config: MediaPipeConfig
  ) {}

  /**
   * Initialize camera with MediaPipe hands instance
   */
  async initialize(hands: any, Camera: any): Promise<void> {
    try {
      logger.info('Initializing camera manager', {
        service: 'mediapipe',
        hasVideoElement: !!this.videoElement,
        hasHands: !!hands,
        hasCamera: !!Camera,
        videoReadyState: this.videoElement.readyState,
        videoSrc: this.videoElement.src,
      });

      this.hands = hands;

      // Set up frame processor
      this.frameProcessor = async () => {
        if (this.hands && this.isActive) {
          try {
            await this.hands.send({ image: this.videoElement });
          } catch (error) {
            logger.error('Error sending frame to MediaPipe', {
              service: 'mediapipe',
              errorType: (error as Error).name,
            }, error as Error);
          }
        }
      };

      // Initialize MediaPipe camera
      this.camera = new Camera(this.videoElement, {
        onFrame: this.frameProcessor,
        width: VISION_CONFIG.imageWidth,
        height: VISION_CONFIG.imageHeight,
      } as CameraOptions);

      logger.info('Camera manager initialized successfully', {
        service: 'mediapipe',
        cameraWidth: VISION_CONFIG.imageWidth,
        cameraHeight: VISION_CONFIG.imageHeight,
        hasCamera: !!this.camera,
      });

    } catch (error) {
      logger.error('Failed to initialize camera manager', {
        service: 'mediapipe',
        config: this.config,
        errorType: (error as Error).name,
        errorMessage: (error as Error).message,
        hasVideoElement: !!this.videoElement,
        videoReadyState: this.videoElement?.readyState,
      }, error as Error);

      // Clean up on failure
      this.camera = null;
      this.hands = null;
      this.frameProcessor = null;
      
      throw new Error(`Camera manager initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Start camera capture and processing
   */
  async start(): Promise<void> {
    if (!this.camera) {
      throw new Error('Camera manager not initialized');
    }

    try {
      this.isActive = true;
      await this.camera.start();
      
      logger.info('Camera started successfully', {
        service: 'mediapipe',
        isActive: this.isActive,
        hasCamera: !!this.camera,
      });
    } catch (error) {
      this.isActive = false;
      logger.error('Failed to start camera', {
        service: 'mediapipe',
        wasActive: this.isActive,
      }, error as Error);
      throw error;
    }
  }

  /**
   * Stop camera capture and processing
   */
  stop(): void {
    if (this.camera) {
      this.isActive = false;
      this.camera.stop();
      
      logger.info('Camera stopped', {
        service: 'mediapipe',
        wasActive: this.isActive,
        hasCamera: !!this.camera,
      });
    }
  }

  /**
   * Update camera configuration
   */
  updateConfig(newConfig: Partial<MediaPipeConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    if (this.hands) {
      this.hands.setOptions({
        maxNumHands: this.config.maxNumHands,
        modelComplexity: this.config.modelComplexity,
        minDetectionConfidence: this.config.minDetectionConfidence,
        minTrackingConfidence: this.config.minTrackingConfidence,
      });
      
      logger.info('Camera configuration updated', {
        service: 'mediapipe',
        newConfig: this.config,
      });
    }
  }

  /**
   * Set custom frame processor
   */
  setFrameProcessor(processor: () => Promise<void>): void {
    this.frameProcessor = processor;
    
    if (this.camera) {
      // Reinitialize camera with new processor
      this.camera = new (this.camera.constructor)(this.videoElement, {
        onFrame: this.frameProcessor,
        width: VISION_CONFIG.imageWidth,
        height: VISION_CONFIG.imageHeight,
      } as CameraOptions);
    }
    
    logger.debug('Frame processor updated', {
      service: 'mediapipe',
      hasProcessor: !!this.frameProcessor,
    });
  }

  /**
   * Get camera status
   */
  getStatus(): {
    isInitialized: boolean;
    isActive: boolean;
    hasCamera: boolean;
    hasHands: boolean;
    videoReadyState: number;
    config: MediaPipeConfig;
  } {
    return {
      isInitialized: !!this.camera,
      isActive: this.isActive,
      hasCamera: !!this.camera,
      hasHands: !!this.hands,
      videoReadyState: this.videoElement?.readyState || 0,
      config: { ...this.config },
    };
  }

  /**
   * Get video element dimensions
   */
  getVideoDimensions(): {
    width: number;
    height: number;
    videoWidth: number;
    videoHeight: number;
  } {
    return {
      width: this.videoElement?.width || 0,
      height: this.videoElement?.height || 0,
      videoWidth: this.videoElement?.videoWidth || 0,
      videoHeight: this.videoElement?.videoHeight || 0,
    };
  }

  /**
   * Check if camera is running
   */
  isRunning(): boolean {
    return this.isActive && !!this.camera;
  }

  /**
   * Get current configuration
   */
  getConfig(): MediaPipeConfig {
    return { ...this.config };
  }

  /**
   * Restart camera with new settings
   */
  async restart(): Promise<void> {
    if (this.isActive) {
      this.stop();
      await new Promise(resolve => setTimeout(resolve, 100)); // Brief pause
      await this.start();
    }
  }

  /**
   * Pause camera processing without stopping
   */
  pause(): void {
    this.isActive = false;
    logger.info('Camera paused', {
      service: 'mediapipe',
      hasCamera: !!this.camera,
    });
  }

  /**
   * Resume camera processing
   */
  resume(): void {
    if (this.camera) {
      this.isActive = true;
      logger.info('Camera resumed', {
        service: 'mediapipe',
        isActive: this.isActive,
      });
    }
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.stop();
    this.camera = null;
    this.hands = null;
    this.frameProcessor = null;
    this.isActive = false;
    
    logger.info('Camera manager disposed', {
      service: 'mediapipe',
      wasActive: this.isActive,
    });
  }
}
