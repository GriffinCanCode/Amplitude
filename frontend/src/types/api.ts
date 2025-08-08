/**
 * Shared API Types
 * These types should match the backend Zod schemas exactly
 * to ensure type safety across the full stack
 */

// Core domain types that match backend
export interface Chord {
  name: string;
  frets: number[]; // -1 for muted strings, 0-24 for frets
  fingers: number[]; // 0 for open, 1-4 for fingers
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface ChordProgression {
  id: string; // UUID
  name: string;
  pattern: string[];
  key: string;
  commonKeys: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  description?: string;
}

export interface TabLine {
  string: 'D' | 'G' | 'B' | 'E'; // Baritone ukulele strings
  frets: number[]; // -1 for muted, 0-24 for frets
  timing?: number[];
  techniques?: ('strum' | 'pick' | 'hammer' | 'pull' | 'slide' | 'bend')[];
}

export interface Song {
  id: string; // UUID
  title: string;
  artist: string;
  key: string;
  tempo: number; // 60-200 BPM
  timeSignature: [number, number]; // Default [4, 4]
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  progression: string[];
  tabs: TabLine[];
  chords: Chord[];
  duration?: number; // In seconds
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Audio and tuning types
export interface Tuning {
  string: 'D' | 'G' | 'B' | 'E';
  frequency: number;
  note: string;
  octave: number; // 2-7
  cents: number; // -50 to +50 deviation from perfect pitch
}

export interface PitchDetectionResult {
  frequency: number;
  confidence: number; // 0-1
  clarity: number; // 0-1
  cents: number;
  note: string;
  octave: number;
  algorithm: 'yin' | 'autocorrelation' | 'fft' | 'hybrid';
  timestamp: number;
}

export interface TuningAnalysis {
  string: 'D' | 'G' | 'B' | 'E';
  targetFrequency: number;
  detectedFrequency: number;
  cents: number;
  inTune: boolean;
  confidence: number; // 0-1
  recommendation: 'tune_up' | 'tune_down' | 'perfect' | 'unclear';
}

export interface BaritoneUkuleleStrings {
  D: { frequency: 146.83; note: 'D3' };
  G: { frequency: 196.00; note: 'G3' };
  B: { frequency: 246.94; note: 'B3' };
  E: { frequency: 329.63; note: 'E4' };
}

export interface AudioAnalysis {
  frequency: number;
  amplitude: number; // 0-1
  confidence: number; // 0-1
  timestamp: number;
}

// Computer vision types
export interface ComputerVisionResult {
  instrumentDetected: boolean;
  confidence: number; // 0-1
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  handLandmarks?: Array<{
    x: number;
    y: number;
    z: number;
  }>;
  fretPositions?: Array<{
    string: 'D' | 'G' | 'B' | 'E';
    fret: number; // 0-24
    confidence: number; // 0-1
    fingerPosition: {
      x: number;
      y: number;
      pressure: number;
    };
  }>;
}

// API Request types (matching backend Zod schemas)
export interface SearchSongRequest {
  artist: string; // min length 1
  title: string; // min length 1
  source?: 'ultimate-guitar' | 'songsterr' | 'auto'; // Default 'auto'
}

export interface TuningRequest {
  audioData: number[]; // Float32Array converted to number array
  sampleRate: number; // Default 44100
  bufferSize?: number; // Default 4096
}

export interface RealTimeTuningRequest {
  audioData: number[];
  sampleRate: number; // Default 44100
  targetString?: 'D' | 'G' | 'B' | 'E';
  sensitivity?: number; // 0-1, default 0.8
}

export interface ComputerVisionRequest {
  imageData: string; // Base64 encoded image
  analysisType?: 'instrument-detection' | 'hand-tracking' | 'fret-analysis' | 'full'; // Default 'full'
}

// API Response types
export interface SearchResults {
  songs: Song[];
  total: number;
  page: number;
  limit: number;
}

export interface TuningResponse {
  pitch: PitchDetectionResult;
  tuning: TuningAnalysis[];
}

// Backend API wrapper
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  error?: string;
  details?: unknown;
}

// Popular songs response
export interface PopularSong {
  id: string;
  title: string;
  artist: string;
}

// Cache management types
export interface CacheHealthResponse {
  status: string;
  redis: { connected: boolean; uptime: number };
  memory: { used: number; total: number };
}

export interface CacheMetricsResponse {
  hits: number;
  misses: number;
  hitRate: number;
  totalKeys: number;
  memoryUsage: number;
}

export interface CacheInvalidationRequest {
  pattern?: string;
}

export interface CacheInvalidationResponse {
  invalidated: number;
  pattern: string;
}

// System status types
export interface ApiStatusResponse {
  message: string;
  features: Record<string, boolean>;
}

export interface TuningHealthResponse {
  service: string;
  activeSessions: number;
  timestamp: number;
}

export interface TuningReferenceResponse {
  tuning: BaritoneUkuleleStrings;
  accuracy: string;
  algorithms: string[];
}

// Chord detection types
export interface ChordDetectionResult {
  chord: string;
  confidence: number;
  notes: string[];
  timestamp: number;
  frequency: number;
  clarity: number;
}

export interface ChordProgressionResult {
  progression: ChordDetectionResult[];
  key?: string;
  confidence: number;
  timeWindow: number; // seconds
}

export interface ChordAnalysisRequest {
  audioData: number[];
  sampleRate: number;
  analysisType?: 'realtime' | 'progression' | 'full';
}

export interface ChordAnalysisResponse {
  currentChord?: ChordDetectionResult;
  progression?: ChordProgressionResult;
  suggestedChords?: string[];
}
