/**
 * MediaPipe Test Suite
 * Provides testing utilities for MediaPipe hand tracking functionality
 */

import { getMediaPipeService } from '@/services/mediapipe';
import type { ComputerVisionResult } from '@/types';

export interface MediaPipeTestResult {
  success: boolean;
  error?: string;
  processingTime?: number;
  handDetections?: number;
  averageConfidence?: number;
}

/**
 * MediaPipe Test Suite Class
 */
class MediaPipeTestSuite {
  /**
   * Run a basic MediaPipe test
   * @param videoElement - The video element to test with (currently unused but kept for API consistency)
   * @param canvasElement - The canvas element for processing (currently unused but kept for API consistency) 
   * @param duration - Test duration in milliseconds
   * @returns Test results
   */
  async runBasicTest(
    _videoElement: HTMLVideoElement,
    _canvasElement: HTMLCanvasElement,
    duration: number = 3000
  ): Promise<MediaPipeTestResult> {
    const startTime = Date.now();
    let handDetections = 0;
    let totalConfidence = 0;
    let frameCount = 0;

    try {
      const mediaPipeService = getMediaPipeService();

      // Check if MediaPipe is initialized
      if (!mediaPipeService.getIsInitialized()) {
        return {
          success: false,
          error: 'MediaPipe service not initialized',
        };
      }

      // Set up test callback that tracks results
      mediaPipeService.setProcessingCallback((result: ComputerVisionResult) => {
        frameCount++;
        if (result.handLandmarks && result.handLandmarks.length > 0) {
          handDetections++;
          totalConfidence += result.confidence || 0;
        }
      });

      // Wait for test duration
      await new Promise(resolve => setTimeout(resolve, duration));

      const processingTime = Date.now() - startTime;
      const averageConfidence = handDetections > 0 ? totalConfidence / handDetections : 0;

      return {
        success: true,
        processingTime,
        handDetections,
        averageConfidence,
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown test error',
        processingTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Test MediaPipe initialization
   * @param videoElement - The video element to test with
   * @param canvasElement - The canvas element for processing
   * @returns Test results
   */
  async testInitialization(
    videoElement: HTMLVideoElement,
    canvasElement: HTMLCanvasElement
  ): Promise<MediaPipeTestResult> {
    try {
      const mediaPipeService = getMediaPipeService();
      
      // Test initialization
      await mediaPipeService.initialize(videoElement, canvasElement);
      
      if (!mediaPipeService.getIsInitialized()) {
        return {
          success: false,
          error: 'MediaPipe failed to initialize',
        };
      }

      // Test starting
      await mediaPipeService.start();
      
      if (!mediaPipeService.isRunning()) {
        return {
          success: false,
          error: 'MediaPipe failed to start',
        };
      }

      return {
        success: true,
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Initialization test failed',
      };
    }
  }

  /**
   * Test MediaPipe configuration updates
   * @returns Test results
   */
  async testConfigurationUpdate(): Promise<MediaPipeTestResult> {
    try {
      const mediaPipeService = getMediaPipeService();
      
      if (!mediaPipeService.getIsInitialized()) {
        return {
          success: false,
          error: 'MediaPipe not initialized for configuration test',
        };
      }

      // Test configuration update
      mediaPipeService.updateConfig({
        maxNumHands: 1,
        minDetectionConfidence: 0.9,
      });

      return {
        success: true,
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Configuration test failed',
      };
    }
  }
}

// Export singleton instance
export const mediaPipeTestSuite = new MediaPipeTestSuite();

// Export individual test functions for convenience
export const {
  runBasicTest,
  testInitialization,
  testConfigurationUpdate,
} = mediaPipeTestSuite;
