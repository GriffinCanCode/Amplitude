import { logger } from '@/services/logger';
import { 
  FINGER_TIP_LANDMARKS, 
  FRET_BOUNDARIES, 
  STRING_BOUNDARIES, 
  UKULELE_STRINGS, 
  UKULELE_CHARACTERISTICS,
  CONFIDENCE_WEIGHTS,
  Z_DEPTH_THRESHOLDS
} from '../constants';
import type { 
  FretAnalysis, 
  HandLandmark, 
  UkuleleDetectionResult,
  PositionMapping,
  FretMapping
} from '../types';

/**
 * Fret Analysis Service
 * Responsible for analyzing finger positions and determining fret positions
 */
export class FretAnalyzer {
  private fretMapping: FretMapping; // Remove readonly to allow updates
  
  // Throttling mechanism for debug logs
  private lastLogTime = 0;
  private logThrottleInterval = 1000; // Log once per second maximum
  private analysisCount = 0;

  constructor() {
    // Use improved default boundaries based on user feedback
    const improvedBoundaries = [
      0.08,  // 1st fret - closer to nut
      0.22,  // 2nd fret - improved based on user feedback
      0.32,  // 3rd fret
      0.40,  // 4th fret
      0.47,  // 5th fret
      0.54,  // 6th fret
      0.60,  // 7th fret
      0.66,  // 8th fret
      0.71,  // 9th fret
      0.76,  // 10th fret
      0.81,  // 11th fret
      0.86   // 12th fret
    ];

    this.fretMapping = {
      fretBoundaries: [...improvedBoundaries],
      stringBoundaries: [...STRING_BOUNDARIES],
      strings: [...UKULELE_STRINGS],
    };
  }

  /**
   * Update fret boundaries for calibration
   */
  updateFretBoundaries(newBoundaries: number[]): void {
    if (newBoundaries.length === 12) {
      this.fretMapping.fretBoundaries = [...newBoundaries];
      logger.info('Fret boundaries updated', {
        service: 'fret-analyzer',
        newBoundaries: newBoundaries.map(b => b.toFixed(3))
      });
    } else {
      logger.warn('Invalid fret boundaries length', {
        service: 'fret-analyzer',
        expected: 12,
        received: newBoundaries.length
      });
    }
  }

  /**
   * Analyze fret positions based on hand landmarks and ukulele detection
   */
  analyzeFretPositions(
    handLandmarks: HandLandmark[],
    ukuleleDetection: UkuleleDetectionResult
  ): FretAnalysis[] {
    if (!ukuleleDetection.detected || handLandmarks.length === 0) {
      return [];
    }

    // Throttled debug logging - only log once per second to avoid spam
    this.analysisCount++;
    const now = Date.now();
    const shouldLog = now - this.lastLogTime >= this.logThrottleInterval;
    
    if (shouldLog) {
      logger.debug('Starting fret analysis', {
        service: 'mediapipe',
        handLandmarksCount: handLandmarks.length,
        ukuleleDetected: ukuleleDetection.detected,
        confidence: ukuleleDetection.confidence,
        analysesProcessed: this.analysisCount,
      });
    }

    const fretPositions: FretAnalysis[] = [];

    // Group landmarks by hand (assuming MediaPipe provides them in order)
    const handsCount = Math.floor(handLandmarks.length / 21); // 21 landmarks per hand
    
    for (let handIndex = 0; handIndex < handsCount; handIndex++) {
      const handStart = handIndex * 21;
      const handLandmarksGroup = handLandmarks.slice(handStart, handStart + 21);

      const handAnalysis = this.analyzeHandFretPositions(handLandmarksGroup, ukuleleDetection);
      fretPositions.push(...handAnalysis);
    }

    if (shouldLog) {
      logger.debug('Fret analysis completed', {
        service: 'mediapipe',
        totalFretPositions: fretPositions.length,
        handsAnalyzed: handsCount,
        fps: Math.round(this.analysisCount / ((now - this.lastLogTime) / 1000)),
      });
      this.lastLogTime = now;
      this.analysisCount = 0;
    }

    return fretPositions;
  }

  /**
   * Analyze fret positions for a single hand
   */
  private analyzeHandFretPositions(
    handLandmarks: HandLandmark[],
    ukuleleDetection: UkuleleDetectionResult
  ): FretAnalysis[] {
    const fretPositions: FretAnalysis[] = [];

    // First, determine if this is a fretting hand or picking hand
    const handType = this.determineHandType(handLandmarks, ukuleleDetection);
    
    // STRICT FILTERING: Only process fretting hands, completely ignore everything else
    if (handType !== 'fretting') {
      // Log when we're filtering out hands for debugging
      const now = Date.now();
      if (now - this.lastLogTime >= this.logThrottleInterval) {
        const handCenter = this.calculateHandCenter(handLandmarks);
        logger.debug('Hand filtered out', {
          service: 'fret-analyzer',
          handType,
          handCenter: { x: handCenter.x.toFixed(3), y: handCenter.y.toFixed(3) },
          reason: handType === 'picking' ? 'Hand in picking area' : 'Hand type unknown'
        });
      }
      return fretPositions; // Return empty array - no fret analysis
    }

    // Only get here if hand is definitively fretting
    logger.debug('Processing fretting hand', {
      service: 'fret-analyzer',
      handCenter: this.calculateHandCenter(handLandmarks)
    });

    // Analyze finger positions for fretting
    const fingerTips = this.extractFingerTips(handLandmarks);

    for (const [fingerName, fingerTip] of Object.entries(fingerTips)) {
      if (fingerTip) {
        // Additional position check - ensure finger is actually on fretboard
        const positionMapping = this.calculatePositionMapping(fingerTip, ukuleleDetection);
        if (!this.isFingerOnInstrument(fingerTip, positionMapping)) {
          continue; // Skip fingers not on instrument
        }

        const fretAnalysis = this.analyzeFingerprintPosition(fingerTip, ukuleleDetection);
        if (fretAnalysis) {
          fretPositions.push(fretAnalysis);
        }
      }
    }

    return fretPositions;
  }

  /**
   * Determine if a hand is fretting (on neck) or picking (over body)
   * Uses simple, strict filtering to match CameraView logic exactly
   */
  private determineHandType(
    handLandmarks: HandLandmark[],
    ukuleleDetection: UkuleleDetectionResult
  ): 'fretting' | 'picking' | 'unknown' {
    if (handLandmarks.length === 0) return 'unknown';

    // Use the same simple logic as CameraView: check wrist position (landmark 0)
    // Only left 50% of screen is considered fretting area
    const wrist = handLandmarks[0];
    if (!wrist) return 'unknown';

    // Debug logging (throttled)
    const now = Date.now();
    if (now - this.lastLogTime >= this.logThrottleInterval) {
      logger.debug('Strict hand type analysis (matching CameraView)', {
        service: 'fret-analyzer',
        wristX: wrist.x.toFixed(3),
        decision: wrist.x < 0.5 ? 'fretting' : 'picking'
      });
    }

    // Simple, strict decision: only left 50% is fretting
    return wrist.x < 0.5 ? 'fretting' : 'picking';
  }

  /**
   * Analyze hand orientation to determine if it's positioned for fretting
   */
  private calculateHandOrientation(handLandmarks: HandLandmark[]): 'fretting' | 'picking' | 'unknown' {
    if (handLandmarks.length < 21) return 'unknown';

    // Get key landmarks for orientation analysis
    const wrist = handLandmarks[0];
    const indexTip = handLandmarks[FINGER_TIP_LANDMARKS.INDEX];
    const middleTip = handLandmarks[FINGER_TIP_LANDMARKS.MIDDLE];
    const ringTip = handLandmarks[FINGER_TIP_LANDMARKS.RING];

    if (!wrist || !indexTip || !middleTip || !ringTip) return 'unknown';

    // Calculate if fingers are spread horizontally (fretting) or vertically (picking)
    const fingerPositions = [indexTip, middleTip, ringTip];
    const horizontalSpread = Math.max(...fingerPositions.map(f => f.x)) - 
                            Math.min(...fingerPositions.map(f => f.x));
    const verticalSpread = Math.max(...fingerPositions.map(f => f.y)) - 
                          Math.min(...fingerPositions.map(f => f.y));

    // Fretting hands have fingers spread more horizontally across strings
    // Picking hands have fingers more vertically oriented
    if (horizontalSpread > verticalSpread * 1.2) {
      return 'fretting';
    } else {
      return 'picking';
    }
  }

  /**
   * Calculate the center position of a hand
   */
  private calculateHandCenter(handLandmarks: HandLandmark[]): { x: number; y: number } {
    const sumX = handLandmarks.reduce((sum, landmark) => sum + landmark.x, 0);
    const sumY = handLandmarks.reduce((sum, landmark) => sum + landmark.y, 0);
    
    return {
      x: sumX / handLandmarks.length,
      y: sumY / handLandmarks.length
    };
  }

  /**
   * Calculate finger spread (vertical distribution) to help identify fretting vs picking
   */
  private calculateFingerSpread(handLandmarks: HandLandmark[]): number {
    if (handLandmarks.length === 0) return 0;

    const yPositions = handLandmarks.map(landmark => landmark.y);
    const minY = Math.min(...yPositions);
    const maxY = Math.max(...yPositions);
    
    return maxY - minY;
  }

  /**
   * Extract finger tip landmarks
   */
  private extractFingerTips(handLandmarks: HandLandmark[]): Record<string, HandLandmark | null> {
    return {
      thumb: handLandmarks[FINGER_TIP_LANDMARKS.THUMB] || null,
      index: handLandmarks[FINGER_TIP_LANDMARKS.INDEX] || null,
      middle: handLandmarks[FINGER_TIP_LANDMARKS.MIDDLE] || null,
      ring: handLandmarks[FINGER_TIP_LANDMARKS.RING] || null,
      pinky: handLandmarks[FINGER_TIP_LANDMARKS.PINKY] || null,
    };
  }

  /**
   * Analyze individual finger position for fret detection
   */
  private analyzeFingerprintPosition(
    fingerTip: HandLandmark,
    ukuleleDetection: UkuleleDetectionResult
  ): FretAnalysis | null {
    // Enhanced fret position analysis with better heuristics
    const positionMapping = this.calculatePositionMapping(fingerTip, ukuleleDetection);
    
    // Check if finger is within instrument bounds
    if (!this.isFingerOnInstrument(fingerTip, positionMapping)) {
      return null;
    }

    const string = this.determineString(positionMapping.relativeY);
    const fret = this.determineFret(positionMapping.relativeX);
    const confidence = this.calculateConfidence(fingerTip, ukuleleDetection, positionMapping);
    const pressure = this.calculatePressure(fingerTip);

    return {
      string,
      fret: Math.max(0, Math.min(12, fret)),
      confidence,
      fingerPosition: {
        x: fingerTip.x,
        y: fingerTip.y,
        pressure,
      },
    };
  }

  /**
   * Calculate position mapping relative to instrument
   */
  private calculatePositionMapping(
    fingerTip: HandLandmark,
    ukuleleDetection: UkuleleDetectionResult
  ): PositionMapping {
    // If no ukulele detected, use fallback positioning based on typical ukulele placement
    let neckLeft: number, neckRight: number, neckTop: number, neckBottom: number;
    
    if (ukuleleDetection.detected && ukuleleDetection.boundingBox) {
      const { boundingBox } = ukuleleDetection;
      // Improve neck boundary detection for better fret accuracy
      // The neck starts from the nut (left side) and extends to about 60% of the body width
      neckLeft = boundingBox.x / 100;
      neckRight = (boundingBox.x + boundingBox.width * 0.6) / 100; // Only use 60% for neck
      neckTop = (boundingBox.y + boundingBox.height * 0.1) / 100; // Start slightly below top
      neckBottom = (boundingBox.y + boundingBox.height * 0.9) / 100; // End slightly above bottom
      
      // Debug logging for neck boundaries
      const now = Date.now();
      if (now - this.lastLogTime >= this.logThrottleInterval) {
        logger.debug('Neck boundaries calculated', {
          service: 'fret-analyzer',
          neckLeft: neckLeft.toFixed(3),
          neckRight: neckRight.toFixed(3),
          neckTop: neckTop.toFixed(3),
          neckBottom: neckBottom.toFixed(3),
          originalBoundingBox: {
            x: boundingBox.x,
            y: boundingBox.y,
            width: boundingBox.width,
            height: boundingBox.height
          }
        });
      }
    } else {
      // Fallback: assume ukulele is held in typical position
      const fallback = UKULELE_CHARACTERISTICS.FALLBACK_BOUNDS;
      neckLeft = fallback.LEFT;
      neckRight = fallback.RIGHT;
      neckTop = fallback.TOP;
      neckBottom = fallback.BOTTOM;
      
      // Debug logging for fallback boundaries
      const now = Date.now();
      if (now - this.lastLogTime >= this.logThrottleInterval) {
        logger.debug('Using fallback neck boundaries', {
          service: 'fret-analyzer',
          fallbackBounds: fallback,
          ukuleleDetected: ukuleleDetection.detected
        });
      }
    }

    // Enhanced position mapping with bounds checking
    const neckWidth = neckRight - neckLeft;
    const neckHeight = neckBottom - neckTop;
    
    const relativeX = neckWidth > 0 ? Math.max(0, Math.min(1, (fingerTip.x - neckLeft) / neckWidth)) : 0;
    const relativeY = neckHeight > 0 ? Math.max(0, Math.min(1, (fingerTip.y - neckTop) / neckHeight)) : 0;

    // Debug logging for position mapping
    const now = Date.now();
    if (now - this.lastLogTime >= this.logThrottleInterval) {
      logger.debug('Position mapping calculated', {
        service: 'fret-analyzer',
        fingerTip: { x: fingerTip.x.toFixed(3), y: fingerTip.y.toFixed(3) },
        relativeX: relativeX.toFixed(3),
        relativeY: relativeY.toFixed(3),
        neckWidth: neckWidth.toFixed(3),
        neckHeight: neckHeight.toFixed(3)
      });
    }

    return {
      relativeX,
      relativeY,
      neckBounds: {
        left: neckLeft,
        right: neckRight,
        top: neckTop,
        bottom: neckBottom,
      },
    };
  }

  /**
   * Check if finger is positioned on the instrument
   */
  private isFingerOnInstrument(
    fingerTip: HandLandmark,
    positionMapping: PositionMapping
  ): boolean {
    const { neckBounds } = positionMapping;
    const margin = UKULELE_CHARACTERISTICS.POSITION_MARGIN;

    return !(
      fingerTip.x < (neckBounds.left - margin) || 
      fingerTip.x > (neckBounds.right + margin) ||
      fingerTip.y < (neckBounds.top - margin) || 
      fingerTip.y > (neckBounds.bottom + margin)
    );
  }

  /**
   * Determine which string the finger is positioned on
   */
  private determineString(relativeY: number): 'D' | 'G' | 'B' | 'E' {
    // Use more precise string boundaries (strings aren't evenly spaced)
    let stringIndex: number;
    
    if (relativeY < this.fretMapping.stringBoundaries[0]) {
      stringIndex = 0; // D string (top)
    } else if (relativeY < this.fretMapping.stringBoundaries[1]) {
      stringIndex = 1; // G string
    } else if (relativeY < this.fretMapping.stringBoundaries[2]) {
      stringIndex = 2; // B string
    } else {
      stringIndex = 3; // E string (bottom)
    }
    
    return this.fretMapping.strings[stringIndex];
  }

  /**
   * Determine which fret the finger is positioned on
   */
  private determineFret(relativeX: number): number {
    // Enhanced fret calculation using dynamic boundaries for calibration
    
    // Debug logging for calibration
    const now = Date.now();
    if (now - this.lastLogTime >= this.logThrottleInterval) {
      logger.debug('Fret position analysis', {
        service: 'fret-analyzer',
        relativeX: relativeX.toFixed(3),
        boundaries: this.fretMapping.fretBoundaries.map(b => b.toFixed(3)),
      });
    }
    
    if (relativeX < this.fretMapping.fretBoundaries[0]) {
      return 0; // Open string
    }

    // Use dynamic fret boundaries that can be updated via calibration
    for (let i = 0; i < this.fretMapping.fretBoundaries.length; i++) {
      if (relativeX < this.fretMapping.fretBoundaries[i]) {
        const fretNumber = i + 1;
        
        // Additional debug logging for detected fret
        if (now - this.lastLogTime >= this.logThrottleInterval) {
          logger.debug('Fret detected', {
            service: 'fret-analyzer',
            fretNumber,
            relativeX: relativeX.toFixed(3),
            boundary: this.fretMapping.fretBoundaries[i].toFixed(3),
          });
        }
        
        return fretNumber;
      }
    }

    return 12; // 12th fret or higher
  }

  /**
   * Calculate confidence score for fret detection
   */
  private calculateConfidence(
    fingerTip: HandLandmark,
    ukuleleDetection: UkuleleDetectionResult,
    positionMapping: PositionMapping
  ): number {
    let confidence = CONFIDENCE_WEIGHTS.BASE_CONFIDENCE;
    
    // Z-depth indicates finger pressure/proximity to fretboard
    if (fingerTip.z < Z_DEPTH_THRESHOLDS.CLOSE) {
      confidence += CONFIDENCE_WEIGHTS.Z_DEPTH_CLOSE;
    } else if (fingerTip.z < Z_DEPTH_THRESHOLDS.MODERATE) {
      confidence += CONFIDENCE_WEIGHTS.Z_DEPTH_MODERATE;
    }
    
    // Position confidence - higher confidence for central positions
    const positionConfidence = 1 - Math.abs(positionMapping.relativeX - 0.5) - Math.abs(positionMapping.relativeY - 0.5);
    confidence += positionConfidence * CONFIDENCE_WEIGHTS.POSITION_WEIGHT;
    
    // Instrument detection confidence contributes to fret confidence
    if (ukuleleDetection.detected) {
      confidence += ukuleleDetection.confidence * CONFIDENCE_WEIGHTS.DETECTION_WEIGHT;
    }
    
    return Math.max(0.1, Math.min(1, confidence));
  }

  /**
   * Calculate finger pressure based on Z-depth
   */
  private calculatePressure(fingerTip: HandLandmark): number {
    return Math.max(0, Math.min(1, 
      (Z_DEPTH_THRESHOLDS.PRESSURE_OFFSET - fingerTip.z) * Z_DEPTH_THRESHOLDS.PRESSURE_MULTIPLIER
    ));
  }

  /**
   * Update fret mapping configuration
   */
  updateFretMapping(newMapping: Partial<FretMapping>): void {
    Object.assign(this.fretMapping, newMapping);
    logger.info('Fret mapping updated', {
      service: 'mediapipe',
      newMapping,
    });
  }

  /**
   * Get current fret mapping configuration
   */
  getFretMapping(): FretMapping {
    return { ...this.fretMapping };
  }
}
