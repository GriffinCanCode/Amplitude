import { logger } from '@/services/logger';
import { VISION_CONFIG } from '@/utils/constants';
import { 
  DETECTION_THRESHOLDS, 
  UKULELE_CHARACTERISTICS, 
  COLOR_RANGES 
} from '../constants';
import type { 
  UkuleleDetectionResult, 
  DetectionAnalysisContext, 
  ColorRange 
} from '../types';

/**
 * Ukulele Detection Service
 * Responsible for detecting ukulele instruments in video frames
 */
export class UkuleleDetector {
  // Throttling mechanism for debug logs
  private lastLogTime = 0;
  private logThrottleInterval = 1000; // Log once per second maximum
  private detectionCount = 0;
  /**
   * Detect ukulele in the provided image
   */
  detectUkulele(image: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement | ImageBitmap): UkuleleDetectionResult {
    // Improved ukulele detection algorithm using multiple heuristics
    // This works better with real instruments in various lighting conditions
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return this.createFailureResult();
    }

    canvas.width = VISION_CONFIG.imageWidth;
    canvas.height = VISION_CONFIG.imageHeight;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const analysisContext: DetectionAnalysisContext = {
        canvas,
        ctx,
        imageData,
        width: canvas.width,
        height: canvas.height,
      };

      return this.performDetectionAnalysis(analysisContext);

    } catch (error) {
      logger.error('Error in ukulele detection', {
        service: 'mediapipe',
        imageWidth: VISION_CONFIG.imageWidth,
        imageHeight: VISION_CONFIG.imageHeight,
      }, error as Error);
      return this.createFailureResult();
    }
  }

  /**
   * Perform comprehensive detection analysis
   */
  private performDetectionAnalysis(context: DetectionAnalysisContext): UkuleleDetectionResult {
    const { imageData, width, height } = context;
    const data = imageData.data;

    // Multi-factor detection approach
    let woodColorCount = 0;
    let stringColorCount = 0;
    let edgeCount = 0;
    let horizontalLineCount = 0;
    let verticalLineCount = 0;
    const totalPixels = data.length / 4;
    
    // Track regions for better bounding box estimation
    let minX = width, maxX = 0, minY = height, maxY = 0;
    let detectedFeatures = 0;

    // Scan image for ukulele features
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        if (r !== undefined && g !== undefined && b !== undefined) {
          // Enhanced wood/instrument color detection
          if (this.isInstrumentColor(r, g, b)) {
            woodColorCount++;
            if (woodColorCount % 100 === 0) { // Sample points for bounding box
              minX = Math.min(minX, x);
              maxX = Math.max(maxX, x);
              minY = Math.min(minY, y);
              maxY = Math.max(maxY, y);
              detectedFeatures++;
            }
          }

          // String detection (looking for thin metallic/nylon colors)
          if (this.isStringColor(r, g, b)) {
            stringColorCount++;
          }

          // Enhanced edge detection with directional bias
          const edgeResults = this.detectEdges(data, i, x, y, width, height);
          if (edgeResults) {
            horizontalLineCount += edgeResults.horizontal;
            verticalLineCount += edgeResults.vertical;
            edgeCount += edgeResults.total;
          }
        }
      }
    }

    return this.calculateDetectionResult({
      woodColorCount,
      stringColorCount,
      edgeCount,
      horizontalLineCount,
      verticalLineCount,
      totalPixels,
      detectedFeatures,
      minX,
      maxX,
      minY,
      maxY,
      width,
      height,
      imageData,
    });
  }

  /**
   * Detect edges in the image with directional bias
   */
  private detectEdges(
    data: Uint8ClampedArray, 
    i: number, 
    x: number, 
    y: number, 
    width: number, 
    height: number
  ): { horizontal: number; vertical: number; total: number } | null {
    if (x >= width - 1 || y >= height - 1) return null;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const rightR = data[i + 4] || 0;
    const rightG = data[i + 5] || 0;
    const rightB = data[i + 6] || 0;
    
    const downR = data[i + (width * 4)] || 0;
    const downG = data[i + (width * 4) + 1] || 0;
    const downB = data[i + (width * 4) + 2] || 0;

    const horizontalDiff = Math.abs(r - rightR) + Math.abs(g - rightG) + Math.abs(b - rightB);
    const verticalDiff = Math.abs(r - downR) + Math.abs(g - downG) + Math.abs(b - downB);

    return {
      horizontal: horizontalDiff > DETECTION_THRESHOLDS.EDGE_DETECTION_THRESHOLD ? 1 : 0,
      vertical: verticalDiff > DETECTION_THRESHOLDS.EDGE_DETECTION_THRESHOLD ? 1 : 0,
      total: (horizontalDiff > DETECTION_THRESHOLDS.LIGHT_EDGE_THRESHOLD || 
              verticalDiff > DETECTION_THRESHOLDS.LIGHT_EDGE_THRESHOLD) ? 1 : 0,
    };
  }

  /**
   * Calculate final detection result with confidence scoring
   */
  private calculateDetectionResult(params: {
    woodColorCount: number;
    stringColorCount: number;
    edgeCount: number;
    horizontalLineCount: number;
    verticalLineCount: number;
    totalPixels: number;
    detectedFeatures: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
    imageData: ImageData;
  }): UkuleleDetectionResult {
    const {
      woodColorCount,
      stringColorCount,
      edgeCount,
      horizontalLineCount,
      verticalLineCount,
      totalPixels,
      detectedFeatures,
      minX,
      maxX,
      minY,
      maxY,
      width,
      height,
      imageData,
    } = params;

    // Calculate ratios and confidence factors
    const woodRatio = woodColorCount / totalPixels;
    const stringRatio = stringColorCount / totalPixels;
    const edgeRatio = edgeCount / totalPixels;
    const aspectRatio = detectedFeatures > 0 ? (maxX - minX) / (maxY - minY) : 0;
    
    // Multi-factor confidence calculation
    let confidence = 0;
    
    // Wood/instrument material presence
    confidence += Math.min(1, woodRatio * 20) * DETECTION_THRESHOLDS.WOOD_COLOR_WEIGHT;
    
    // String-like features
    confidence += Math.min(1, stringRatio * 50) * DETECTION_THRESHOLDS.STRING_COLOR_WEIGHT;
    
    // Edge density suggesting instrument structure
    confidence += Math.min(1, edgeRatio * 10) * DETECTION_THRESHOLDS.EDGE_DENSITY_WEIGHT;
    
    // Aspect ratio typical of ukulele
    if (aspectRatio > UKULELE_CHARACTERISTICS.ASPECT_RATIO.MIN && 
        aspectRatio < UKULELE_CHARACTERISTICS.ASPECT_RATIO.MAX) {
      confidence += DETECTION_THRESHOLDS.ASPECT_RATIO_WEIGHT;
    }
    
    // Presence of both horizontal and vertical features
    if (horizontalLineCount > DETECTION_THRESHOLDS.HORIZONTAL_LINE_THRESHOLD && 
        verticalLineCount > DETECTION_THRESHOLDS.VERTICAL_LINE_THRESHOLD) {
      confidence += DETECTION_THRESHOLDS.FEATURE_PRESENCE_WEIGHT;
    }

    const detected = confidence > DETECTION_THRESHOLDS.CONFIDENCE_THRESHOLD;

    const boundingBox = this.calculateBoundingBox({
      detected,
      detectedFeatures,
      minX,
      maxX,
      minY,
      maxY,
      width,
      height,
    });

    // Throttled debug logging - only log once per second to avoid spam
    this.detectionCount++;
    const now = Date.now();
    if (now - this.lastLogTime >= this.logThrottleInterval) {
      logger.debug('Ukulele detection analysis', {
        service: 'mediapipe',
        woodRatio: woodRatio.toFixed(4),
        stringRatio: stringRatio.toFixed(4),
        edgeRatio: edgeRatio.toFixed(4),
        aspectRatio: aspectRatio.toFixed(2),
        confidence: confidence.toFixed(3),
        detected,
        detectedFeatures,
        boundingBox,
        detectionsProcessed: this.detectionCount,
        fps: Math.round(this.detectionCount / ((now - this.lastLogTime) / 1000)),
      });
      this.lastLogTime = now;
      this.detectionCount = 0;
    }

    return {
      detected,
      confidence,
      boundingBox,
      neckAngle: detected ? this.estimateNeckAngle(imageData) : undefined,
    };
  }

  /**
   * Calculate bounding box for detected ukulele
   */
  private calculateBoundingBox(params: {
    detected: boolean;
    detectedFeatures: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  }) {
    const { detected, detectedFeatures, minX, maxX, minY, maxY, width, height } = params;

    if (detected && detectedFeatures > 0) {
      // Use actual detected features for bounding box
      const padding = UKULELE_CHARACTERISTICS.BOUNDING_BOX_PADDING;
      return {
        x: Math.max(0, ((minX - padding) / width) * 100),
        y: Math.max(0, ((minY - padding) / height) * 100),
        width: Math.min(100, ((maxX - minX + padding * 2) / width) * 100),
        height: Math.min(100, ((maxY - minY + padding * 2) / height) * 100),
      };
    } else if (detected) {
      // Fallback bounding box
      return {
        x: 25,
        y: 20,
        width: 50,
        height: 60,
      };
    }

    return { x: 0, y: 0, width: 0, height: 0 };
  }

  /**
   * Check if color matches wood characteristics
   */
  private isWoodColor(r: number, g: number, b: number): boolean {
    const { BROWN, TAN } = COLOR_RANGES.WOOD;
    
    // Check for typical wood colors (browns, tans, light browns)
    const isInBrownRange = (
      r > BROWN.r.min && r < BROWN.r.max &&
      g > BROWN.g.min && g < BROWN.g.max &&
      b > BROWN.b.min && b < BROWN.b.max &&
      r > g && g > b // Brown typically has R > G > B
    );

    const isInTanRange = (
      r > TAN.r.min && r < TAN.r.max &&
      g > TAN.g.min && g < TAN.g.max &&
      b > TAN.b.min && b < TAN.b.max
    );

    return isInBrownRange || isInTanRange;
  }

  /**
   * Enhanced color detection for various ukulele finishes
   */
  private isInstrumentColor(r: number, g: number, b: number): boolean {
    // Traditional wood colors (browns, tans)
    if (this.isWoodColor(r, g, b)) {
      return true;
    }

    const { DARK_WOOD, LIGHT_WOOD, NATURAL, SUNBURST } = COLOR_RANGES.WOOD;

    // Dark woods (mahogany, rosewood, ebony)
    const isDarkWood = (
      r > DARK_WOOD.r.min && r < DARK_WOOD.r.max &&
      g > DARK_WOOD.g.min && g < DARK_WOOD.g.max &&
      b > DARK_WOOD.b.min && b < DARK_WOOD.b.max &&
      r >= g && g >= b
    );

    // Light woods (maple, spruce, cedar)
    const isLightWood = (
      r > LIGHT_WOOD.r.min && r < LIGHT_WOOD.r.max &&
      g > LIGHT_WOOD.g.min && g < LIGHT_WOOD.g.max &&
      b > LIGHT_WOOD.b.min && b < LIGHT_WOOD.b.max &&
      Math.abs(r - g) < 40 && Math.abs(g - b) < 40
    );

    // Natural/matte finishes
    const isNaturalFinish = (
      r > NATURAL.r.min && r < NATURAL.r.max &&
      g > NATURAL.g.min && g < NATURAL.g.max &&
      b > NATURAL.b.min && b < NATURAL.b.max &&
      Math.abs(r - g) < 60
    );

    // Sunburst and gradient finishes
    const isSunburst = (
      ((r > SUNBURST.YELLOW_ORANGE.r.min && g > SUNBURST.YELLOW_ORANGE.g.min && b < SUNBURST.YELLOW_ORANGE.b.max) || // Yellow-orange
       (r > SUNBURST.BROWN_ORANGE.r.min && g > SUNBURST.BROWN_ORANGE.g.min && b < SUNBURST.BROWN_ORANGE.b.max)) && // Brown-orange
      r > g && g > b
    );

    return isDarkWood || isLightWood || isNaturalFinish || isSunburst;
  }

  /**
   * Detect string-like colors (metallic, nylon, fluorocarbon)
   */
  private isStringColor(r: number, g: number, b: number): boolean {
    const { METALLIC, NYLON, FLUOROCARBON } = COLOR_RANGES.STRINGS;
    
    // Metallic strings (silver, bronze, phosphor bronze)
    const isMetallic = (
      Math.abs(r - g) < METALLIC.similarity && 
      Math.abs(g - b) < METALLIC.similarity && // Similar RGB values
      r > METALLIC.minimum && g > METALLIC.minimum && b > METALLIC.minimum && // Bright enough
      (r + g + b) > METALLIC.brightness // High total brightness
    );

    // Nylon strings (white, cream, clear)
    const isNylon = (
      r > NYLON.r.min && g > NYLON.g.min && b > NYLON.b.min && // Light colors
      Math.abs(r - g) < NYLON.difference && Math.abs(r - b) < 70
    );

    // Fluorocarbon strings (clear, slightly yellowish)
    const isFluorocarbon = (
      r > FLUOROCARBON.r.min && g > FLUOROCARBON.g.min && b > FLUOROCARBON.b.min &&
      r >= g && g >= b &&
      (r - b) < FLUOROCARBON.gradient
    );

    return isMetallic || isNylon || isFluorocarbon;
  }

  /**
   * Estimate neck angle (simplified implementation)
   */
  private estimateNeckAngle(_imageData: ImageData): number {
    // Simplified neck angle estimation
    // In production, you'd use more sophisticated computer vision
    return Math.random() * 30 - 15; // Random angle between -15 and 15 degrees
  }

  /**
   * Create a failure result
   */
  private createFailureResult(): UkuleleDetectionResult {
    return { 
      detected: false, 
      confidence: 0, 
      boundingBox: { x: 0, y: 0, width: 0, height: 0 }, 
      neckAngle: undefined 
    };
  }
}
