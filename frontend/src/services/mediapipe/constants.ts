// Define HAND_CONNECTIONS locally to avoid MediaPipe export issues
export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], 
  [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], 
  [17, 18], [18, 19], [19, 20]
];

// MediaPipe CDN URLs
export const MEDIAPIPE_CDN_URLS = {
  CAMERA_UTILS: 'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils@0.3/camera_utils.js',
  DRAWING_UTILS: 'https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils@0.3/drawing_utils.js',
  HANDS: 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/hands.js',
  HANDS_MODELS: 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/'
} as const;

// Default MediaPipe configuration
export const DEFAULT_MEDIAPIPE_CONFIG = {
  maxNumHands: 2,
  modelComplexity: 1 as 0 | 1,
  minDetectionConfidence: 0.8,
  minTrackingConfidence: 0.5,
} as const;

// Script loading timeout
export const SCRIPT_LOAD_TIMEOUT = 10000; // 10 seconds

// Initialization delay for MediaPipe scripts
export const MEDIAPIPE_INIT_DELAY = 500; // 500ms

// Hand landmark indices for finger tips
export const FINGER_TIP_LANDMARKS = {
  THUMB: 4,
  INDEX: 8,
  MIDDLE: 12,
  RING: 16,
  PINKY: 20,
} as const;

// Ukulele detection thresholds
export const DETECTION_THRESHOLDS = {
  CONFIDENCE_THRESHOLD: 0.25,
  WOOD_COLOR_WEIGHT: 0.3,
  STRING_COLOR_WEIGHT: 0.2,
  EDGE_DENSITY_WEIGHT: 0.25,
  ASPECT_RATIO_WEIGHT: 0.15,
  FEATURE_PRESENCE_WEIGHT: 0.1,
  EDGE_DETECTION_THRESHOLD: 40,
  LIGHT_EDGE_THRESHOLD: 30,
  HORIZONTAL_LINE_THRESHOLD: 100,
  VERTICAL_LINE_THRESHOLD: 100,
} as const;

// Ukulele physical characteristics
export const UKULELE_CHARACTERISTICS = {
  ASPECT_RATIO: {
    MIN: 0.8,
    MAX: 2.5,
  },
  NECK_PORTION: 0.65, // Upper 65% is likely the neck
  BOUNDING_BOX_PADDING: 20,
  FALLBACK_BOUNDS: {
    LEFT: 0.2,
    RIGHT: 0.8,
    TOP: 0.25,
    BOTTOM: 0.75,
  },
  POSITION_MARGIN: 0.05, // 5% margin for finger detection
} as const;

// Fret position mapping
export const FRET_BOUNDARIES = [
  0.15, 0.25, 0.35, 0.44, 0.52, 0.6, 0.67, 0.73, 0.79, 0.84, 0.89, 0.93
] as const;

// String position mapping (relative Y positions)
export const STRING_BOUNDARIES = [0.2, 0.45, 0.7] as const; // Boundaries between strings

// String names in order from top to bottom
export const UKULELE_STRINGS = ['D', 'G', 'B', 'E'] as const;

// Confidence calculation weights
export const CONFIDENCE_WEIGHTS = {
  BASE_CONFIDENCE: 0.5,
  Z_DEPTH_CLOSE: 0.3, // z < -0.1
  Z_DEPTH_MODERATE: 0.2, // z < 0
  POSITION_WEIGHT: 0.2,
  DETECTION_WEIGHT: 0.1,
} as const;

// Z-depth thresholds for finger pressure
export const Z_DEPTH_THRESHOLDS = {
  CLOSE: -0.1,
  MODERATE: 0,
  PRESSURE_MULTIPLIER: 10,
  PRESSURE_OFFSET: 0.05,
} as const;

// Color detection ranges
export const COLOR_RANGES = {
  WOOD: {
    BROWN: {
      r: { min: 80, max: 200 },
      g: { min: 50, max: 150 },
      b: { min: 20, max: 120 },
    },
    TAN: {
      r: { min: 150, max: 220 },
      g: { min: 120, max: 180 },
      b: { min: 80, max: 140 },
    },
    DARK_WOOD: {
      r: { min: 40, max: 120 },
      g: { min: 25, max: 90 },
      b: { min: 15, max: 70 },
    },
    LIGHT_WOOD: {
      r: { min: 180, max: 250 },
      g: { min: 160, max: 230 },
      b: { min: 120, max: 200 },
    },
    NATURAL: {
      r: { min: 120, max: 200 },
      g: { min: 100, max: 180 },
      b: { min: 70, max: 150 },
    },
    SUNBURST: {
      YELLOW_ORANGE: {
        r: { min: 150, max: 255 },
        g: { min: 100, max: 255 },
        b: { min: 0, max: 80 },
      },
      BROWN_ORANGE: {
        r: { min: 100, max: 255 },
        g: { min: 60, max: 255 },
        b: { min: 0, max: 50 },
      },
    },
  },
  STRINGS: {
    METALLIC: {
      brightness: 350, // Total RGB
      similarity: 30, // Max difference between RGB values
      minimum: 100, // Minimum individual RGB value
    },
    NYLON: {
      r: { min: 200, max: 255 },
      g: { min: 200, max: 255 },
      b: { min: 180, max: 255 },
      difference: 50, // Max difference between r-g
    },
    FLUOROCARBON: {
      r: { min: 180, max: 255 },
      g: { min: 180, max: 255 },
      b: { min: 160, max: 255 },
      gradient: 50, // Max r-b difference
    },
  },
} as const;
