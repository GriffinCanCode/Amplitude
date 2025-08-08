// Baritone Ukulele tuning constants (D-G-B-E)
export const BARITONE_UKULELE_TUNING = {
  strings: ['D', 'G', 'B', 'E'] as const,
  frequencies: {
    D: 146.83, // D3
    G: 196.00, // G3
    B: 246.94, // B3
    E: 329.63, // E4
  },
  octaves: {
    D: 3,
    G: 3,
    B: 3,
    E: 4,
  },
} as const;

// Computer vision constants
export const VISION_CONFIG = {
  imageWidth: 640,
  imageHeight: 480,
  confidenceThreshold: 0.8,
  maxHands: 2,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.5,
  modelComplexity: 1, // 0 = lite, 1 = full
} as const;

// Audio processing constants
export const AUDIO_CONFIG = {
  sampleRate: 44100,
  bufferSize: 4096,
  windowSize: 2048,
  hopSize: 512,
  minFrequency: 80, // Below low D
  maxFrequency: 2000, // Well above high E
  tuningTolerance: 10, // cents
  confidenceThreshold: 0.7,
} as const;
