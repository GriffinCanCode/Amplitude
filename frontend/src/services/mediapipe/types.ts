// Types for MediaPipe
export interface HandResults {
  multiHandLandmarks?: Array<Array<{ x: number; y: number; z?: number }>>;
  image: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement | ImageBitmap;
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface MediaPipeConfig {
  maxNumHands: number;
  modelComplexity: 0 | 1;
  minDetectionConfidence: number;
  minTrackingConfidence: number;
}

export interface UkuleleDetectionResult {
  detected: boolean;
  confidence: number;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  neckAngle?: number | undefined;
  strings?: Array<{
    start: { x: number; y: number };
    end: { x: number; y: number };
    confidence: number;
  }>;
}

export interface FretAnalysis {
  string: 'D' | 'G' | 'B' | 'E';
  fret: number;
  confidence: number;
  fingerPosition: {
    x: number;
    y: number;
    pressure: number;
  };
}

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface CameraOptions {
  onFrame: () => Promise<void>;
  width: number;
  height: number;
}

export interface DrawingOptions {
  color: string;
  lineWidth: number;
  radius?: number;
}

export interface ScriptLoadOptions {
  src: string;
  crossOrigin?: string;
  onLoad?: () => void;
  onError?: (error: Event) => void;
}

export interface DetectionAnalysisContext {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  imageData: ImageData;
  width: number;
  height: number;
}

export interface ColorRange {
  r: { min: number; max: number };
  g: { min: number; max: number };
  b: { min: number; max: number };
}

export interface PositionMapping {
  relativeX: number;
  relativeY: number;
  neckBounds: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
}

export interface FretMapping {
  fretBoundaries: number[];
  stringBoundaries: number[];
  strings: ('D' | 'G' | 'B' | 'E')[];
}
