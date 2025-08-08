import { logger } from '@/services/logger';
import type { ComputerVisionResult } from '@/types';
import { HAND_CONNECTIONS } from '../constants';
import type { 
  HandResults, 
  NormalizedLandmark, 
  HandLandmark, 
  DrawingOptions,
  UkuleleDetectionResult,
  FretAnalysis
} from '../types';
import { UkuleleDetector } from '../detection/ukulele-detector';
import { FretAnalyzer } from '../analysis/fret-analyzer';

/**
 * Hand Processing Service
 * Responsible for processing MediaPipe hand results and generating computer vision data
 */
export class HandProcessor {
  private ukuleleDetector: UkuleleDetector;
  private fretAnalyzer: FretAnalyzer;
  private drawConnectors: any = null;
  private drawLandmarks: any = null;
  
  // Throttling mechanism for debug logs
  private lastLogTime = 0;
  private logThrottleInterval = 1000; // Log once per second maximum
  private frameCount = 0;

  constructor() {
    this.ukuleleDetector = new UkuleleDetector();
    this.fretAnalyzer = new FretAnalyzer();
  }

  /**
   * Set drawing functions from loaded MediaPipe modules
   */
  setDrawingFunctions(drawConnectors: any, drawLandmarks: any): void {
    this.drawConnectors = drawConnectors;
    this.drawLandmarks = drawLandmarks;
    
    logger.debug('Drawing functions set for hand processor', {
      service: 'mediapipe',
      hasDrawConnectors: !!this.drawConnectors,
      hasDrawLandmarks: !!this.drawLandmarks,
    });
  }

  /**
   * Update fret boundaries for calibration
   */
  updateFretBoundaries(boundaries: number[]): void {
    this.fretAnalyzer.updateFretBoundaries(boundaries);
  }

  /**
   * Process MediaPipe hand results and generate computer vision result
   */
  processResults(
    results: HandResults,
    canvasElement: HTMLCanvasElement,
    canvasCtx: CanvasRenderingContext2D,
    processingCallback: ((result: ComputerVisionResult) => void) | null
  ): void {
    if (!canvasElement || !canvasCtx) {
      logger.warn('Canvas elements not available for hand processing', {
        service: 'mediapipe',
        hasCanvas: !!canvasElement,
        hasContext: !!canvasCtx,
      });
      return;
    }

    try {
      // Clear and draw base image
      this.drawBaseImage(results, canvasElement, canvasCtx);

      // Process hand landmarks
      const handLandmarks = this.extractHandLandmarks(results);
      
      // Draw hand visualizations
      this.drawHandVisualization(results, canvasCtx);

      // Detect ukulele in the image
      const ukuleleDetection = this.ukuleleDetector.detectUkulele(results.image);
      
      // Analyze fret positions based on hand landmarks
      const fretPositions = this.fretAnalyzer.analyzeFretPositions(handLandmarks, ukuleleDetection);

      // Create computer vision result
      const cvResult = this.createComputerVisionResult(
        ukuleleDetection,
        handLandmarks,
        fretPositions
      );

      // Send result to callback
      if (processingCallback) {
        processingCallback(cvResult);
      }

      // Throttled debug logging - only log once per second to avoid spam
      this.frameCount++;
      const now = Date.now();
      if (now - this.lastLogTime >= this.logThrottleInterval) {
        logger.debug('Hand processing completed', {
          service: 'mediapipe',
          handLandmarksCount: handLandmarks.length,
          fretPositionsCount: fretPositions.length,
          instrumentDetected: ukuleleDetection.detected,
          confidence: ukuleleDetection.confidence,
          framesProcessed: this.frameCount,
          fps: Math.round(this.frameCount / ((now - this.lastLogTime) / 1000)),
        });
        this.lastLogTime = now;
        this.frameCount = 0;
      }

    } catch (error) {
      logger.error('Error processing hand results', {
        service: 'mediapipe',
        hasResults: !!results,
        hasImage: !!results?.image,
        hasLandmarks: !!results?.multiHandLandmarks,
      }, error as Error);
    }
  }

  /**
   * Draw base image on canvas
   */
  private drawBaseImage(
    results: HandResults,
    canvasElement: HTMLCanvasElement,
    canvasCtx: CanvasRenderingContext2D
  ): void {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);
  }

  /**
   * Extract and normalize hand landmarks
   */
  private extractHandLandmarks(results: HandResults): HandLandmark[] {
    const handLandmarks: HandLandmark[] = [];
    
    if (results.multiHandLandmarks) {
      for (const landmarks of results.multiHandLandmarks) {
        // Convert landmarks to our format
        landmarks.forEach((landmark: NormalizedLandmark) => {
          handLandmarks.push({
            x: landmark.x,
            y: landmark.y,
            z: landmark.z || 0,
          });
        });
      }
    }

    return handLandmarks;
  }

  /**
   * Draw hand visualization on canvas
   */
  private drawHandVisualization(
    results: HandResults,
    canvasCtx: CanvasRenderingContext2D
  ): void {
    if (!this.drawConnectors || !this.drawLandmarks) {
      logger.warn('Drawing functions not available', {
        service: 'mediapipe',
        hasDrawConnectors: !!this.drawConnectors,
        hasDrawLandmarks: !!this.drawLandmarks,
      });
      return;
    }

    if (results.multiHandLandmarks) {
      for (const landmarks of results.multiHandLandmarks) {
        // Draw hand connections
        this.drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
          color: '#00FF00',
          lineWidth: 2
        } as DrawingOptions);
        
        // Draw hand landmarks
        this.drawLandmarks(canvasCtx, landmarks, {
          color: '#FF0000',
          lineWidth: 1,
          radius: 3
        } as DrawingOptions);
      }
    }

    canvasCtx.restore();
  }

  /**
   * Create computer vision result from processed data
   */
  private createComputerVisionResult(
    ukuleleDetection: UkuleleDetectionResult,
    handLandmarks: HandLandmark[],
    fretPositions: FretAnalysis[]
  ): ComputerVisionResult {
    return {
      instrumentDetected: ukuleleDetection.detected,
      confidence: ukuleleDetection.confidence,
      boundingBox: ukuleleDetection.boundingBox || { x: 0, y: 0, width: 0, height: 0 },
      handLandmarks,
      fretPositions,
    };
  }

  /**
   * Update processing configuration
   */
  updateConfiguration(config: {
    ukuleleDetection?: boolean;
    fretAnalysis?: boolean;
    handVisualization?: boolean;
  }): void {
    logger.info('Hand processor configuration updated', {
      service: 'mediapipe',
      config,
    });
  }

  /**
   * Get processing statistics
   */
  getProcessingStats(): {
    totalProcessed: number;
    averageProcessingTime: number;
    lastProcessingTime: number;
  } {
    // In a real implementation, you'd track these metrics
    return {
      totalProcessed: 0,
      averageProcessingTime: 0,
      lastProcessingTime: 0,
    };
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.drawConnectors = null;
    this.drawLandmarks = null;
    
    logger.info('Hand processor disposed', {
      service: 'mediapipe',
    });
  }
}
