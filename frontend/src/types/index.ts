// Re-export shared API types for consistency with backend
export * from './api';

// Import specific types that are used in frontend-specific interfaces
import type {
  Song,
  Tuning,
  AudioAnalysis,
  ComputerVisionResult,
  SearchResults as ApiSearchResults
} from './api';

// Frontend-specific types
export interface AppState {
  isLoading: boolean;
  error: string | null;
  currentView: 'search' | 'practice' | 'tuning' | 'progressions';
}

export interface CameraState {
  isActive: boolean;
  stream: MediaStream | null;
  error: string | null;
  permissions: 'granted' | 'denied' | 'prompt';
}

export interface AudioState {
  isRecording: boolean;
  stream: MediaStream | null;
  error: string | null;
  permissions: 'granted' | 'audio-denied' | 'prompt';
  currentAnalysis: AudioAnalysis | null;
}

export interface PracticeSession {
  id: string;
  songId: string;
  startTime: Date;
  endTime?: Date;
  accuracy: number;
  correctFrets: number;
  totalFrets: number;
  feedback: string[];
}

export interface TuningState {
  isActive: boolean;
  currentTuning: Tuning[];
  targetTuning: Tuning[];
  allInTune: boolean;
  accuracy: number;
}

export interface SearchFilters {
  difficulty?: Song['difficulty'];
  key?: string;
  artist?: string;
  progression?: string;
}

// Use the API SearchResults type
export type SearchResults = ApiSearchResults;

// WebSocket events
export interface WSEvents {
  // Client to server
  'audio:data': ArrayBuffer;
  'image:data': string; // Base64 encoded
  'tuning:start': void;
  'tuning:stop': void;
  'practice:start': { songId: string };
  'practice:stop': void;
  
  // Server to client
  'tuning:result': Tuning[];
  'vision:result': ComputerVisionResult;
  'practice:feedback': {
    correct: boolean;
    expectedFret: number;
    actualFret: number;
    string: string;
    timing: number;
  };
  'error': { message: string; code: string };
  'connected': void;
  'disconnected': void;
}

// API Response types are now in ./api

export interface ApiError {
  message: string;
  code: string;
  details?: unknown;
  statusCode: number;
}

// Music theory types
export interface Chord {
  name: string;
  root: string;
  quality: string;
  frets: number[];
  fingers?: number[];
}

export interface ChordProgression {
  id: string;
  name: string;
  chords: Chord[];
  key: string;
  tempo?: number;
}

// Component prop types
export interface ChordDiagramProps {
  chord: Chord;
  size?: 'small' | 'medium' | 'large';
  showFingers?: boolean;
  interactive?: boolean;
}

export interface FretboardProps {
  highlightedFrets?: Array<{
    string: number;
    fret: number;
    color?: string;
  }>;
  showFretNumbers?: boolean;
  orientation?: 'horizontal' | 'vertical';
  strings?: string[];
}

export interface ProgressionPlayerProps {
  progression: ChordProgression;
  tempo: number;
  isPlaying: boolean;
  currentChord: number;
  onChordChange: (index: number) => void;
}

export interface SongSearchProps {
  onSongSelect: (song: Song) => void;
  filters?: SearchFilters;
  showFilters?: boolean;
}

export interface TunerProps {
  targetTuning: Tuning[];
  onTuningComplete: (tuning: Tuning[]) => void;
  sensitivity?: number;
  showVisualizer?: boolean;
}

export interface CameraViewProps {
  onVisionResult: (result: ComputerVisionResult) => void;
  showOverlay?: boolean;
  analysisType?: 'instrument-detection' | 'hand-tracking' | 'fret-analysis' | 'full';
}

// Store state types
export interface SongStore {
  songs: Song[];
  currentSong: Song | null;
  isLoading: boolean;
  error: string | null;
  searchResults: SearchResults | null;
  filters: SearchFilters;
}

export interface ProgressionStore {
  progressions: ChordProgression[];
  currentProgression: ChordProgression | null;
  isLoading: boolean;
  error: string | null;
}

export interface AudioStore {
  state: AudioState;
  currentAnalysis: AudioAnalysis | null;
  tuningState: TuningState;
  isProcessing: boolean;
}

export interface VisionStore {
  state: CameraState;
  currentResult: ComputerVisionResult | null;
  isProcessing: boolean;
  settings: {
    confidence: number;
    analysisType: 'instrument-detection' | 'hand-tracking' | 'fret-analysis' | 'full';
  };
}

export interface PracticeStore {
  currentSession: PracticeSession | null;
  isActive: boolean;
  feedback: Array<{
    timestamp: number;
    correct: boolean;
    message: string;
  }>;
  statistics: {
    accuracy: number;
    totalTime: number;
    songsCompleted: number;
  };
}
