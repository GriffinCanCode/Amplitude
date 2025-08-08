/**
 * Chord Detection Composable
 * Vue composable for integrating chord detection with the Amplitude practice system
 */

import { ref, reactive, onUnmounted, computed } from 'vue';
import { ChordDetectionService } from '@/services/chord-detection';
import type { 
  ChordDetectionResult, 
  ChordProgressionResult,
  ChordDetectionConfig 
} from '@/services/chord-detection';
import type { AudioCaptureService } from '@/services/audio-capture';
import { logger } from '@/services/logger';

export interface ChordDetectionState {
  isInitialized: boolean;
  isDetecting: boolean;
  currentChord: ChordDetectionResult | null;
  recentChords: ChordDetectionResult[];
  currentProgression: ChordProgressionResult | null;
  detectedKey: string | null;
  confidence: number;
  error: string | null;
}

export interface ChordDetectionStats {
  totalChordsDetected: number;
  averageConfidence: number;
  sessionDuration: number;
  uniqueChords: string[];
  mostCommonChord: string | null;
}

export function useChordDetection(
  audioCapture?: AudioCaptureService,
  config?: Partial<ChordDetectionConfig>
) {
  // Reactive state
  const state = reactive<ChordDetectionState>({
    isInitialized: false,
    isDetecting: false,
    currentChord: null,
    recentChords: [],
    currentProgression: null,
    detectedKey: null,
    confidence: 0,
    error: null,
  });

  // Service instance
  let chordDetectionService: ChordDetectionService | null = null;
  
  // Session tracking
  const sessionStartTime = ref<number>(0);
  const stats = reactive<ChordDetectionStats>({
    totalChordsDetected: 0,
    averageConfidence: 0,
    sessionDuration: 0,
    uniqueChords: [],
    mostCommonChord: null,
  });

  // Computed properties
  const isActive = computed(() => state.isDetecting && state.isInitialized);
  
  const chordConfidenceLevel = computed(() => {
    if (state.confidence >= 0.8) return 'high';
    if (state.confidence >= 0.5) return 'medium';
    return 'low';
  });

  const progressionString = computed(() => {
    if (!state.currentProgression?.progression) return '';
    return state.currentProgression.progression
      .map(chord => chord.chord)
      .join(' - ');
  });

  /**
   * Initialize chord detection service
   */
  const initialize = async (audioCaptureService?: AudioCaptureService): Promise<boolean> => {
    try {
      state.error = null;
      
      const captureService = audioCaptureService || audioCapture;
      if (!captureService) {
        throw new Error('AudioCaptureService is required for chord detection');
      }

      // Create service instance
      chordDetectionService = new ChordDetectionService(config, captureService);

      // Set up callbacks
      chordDetectionService.setChordDetectionCallback(handleChordDetected);
      chordDetectionService.setProgressionDetectionCallback(handleProgressionDetected);

      // Initialize service
      await chordDetectionService.initialize();
      
      state.isInitialized = true;
      
      logger.info('Chord detection composable initialized', {
        service: 'chord-detection-composable',
        hasConfig: !!config,
      });

      return true;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      state.error = errorMessage;
      
      logger.error('Failed to initialize chord detection composable', {
        service: 'chord-detection-composable',
        error: errorMessage,
      });

      return false;
    }
  };

  /**
   * Start chord detection
   */
  const startDetection = (): boolean => {
    if (!chordDetectionService || !state.isInitialized) {
      state.error = 'Chord detection service not initialized';
      return false;
    }

    if (state.isDetecting) {
      logger.warn('Chord detection already active');
      return true;
    }

    try {
      chordDetectionService.startDetection();
      state.isDetecting = true;
      sessionStartTime.value = Date.now();
      
      // Reset stats for new session
      stats.totalChordsDetected = 0;
      stats.averageConfidence = 0;
      stats.sessionDuration = 0;
      stats.uniqueChords = [];
      stats.mostCommonChord = null;

      logger.info('Started chord detection session', {
        service: 'chord-detection-composable',
      });

      return true;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      state.error = errorMessage;
      
      logger.error('Failed to start chord detection', {
        service: 'chord-detection-composable',
        error: errorMessage,
      });

      return false;
    }
  };

  /**
   * Stop chord detection
   */
  const stopDetection = (): void => {
    if (!chordDetectionService || !state.isDetecting) {
      return;
    }

    chordDetectionService.stopDetection();
    state.isDetecting = false;

    // Update session stats
    if (sessionStartTime.value > 0) {
      stats.sessionDuration = Date.now() - sessionStartTime.value;
    }

    logger.info('Stopped chord detection session', {
      service: 'chord-detection-composable',
      sessionDuration: stats.sessionDuration,
      totalChords: stats.totalChordsDetected,
    });
  };

  /**
   * Handle chord detection callback
   */
  const handleChordDetected = (chord: ChordDetectionResult): void => {
    state.currentChord = chord;
    state.confidence = chord.confidence;
    
    // Add to recent chords (keep last 10)
    state.recentChords.unshift(chord);
    if (state.recentChords.length > 10) {
      state.recentChords.pop();
    }

    // Update stats
    updateStats(chord);

    logger.debug('Chord detected', {
      service: 'chord-detection-composable',
      chord: chord.chord,
      confidence: chord.confidence,
    });
  };

  /**
   * Handle progression detection callback
   */
  const handleProgressionDetected = (progression: ChordProgressionResult): void => {
    state.currentProgression = progression;
    state.detectedKey = progression.key || null;

    logger.debug('Progression detected', {
      service: 'chord-detection-composable',
      progression: progression.progression.map(c => c.chord).join(' - '),
      key: progression.key,
      confidence: progression.confidence,
    });
  };

  /**
   * Update session statistics
   */
  const updateStats = (chord: ChordDetectionResult): void => {
    stats.totalChordsDetected++;
    
    // Update average confidence
    const totalConfidence = stats.averageConfidence * (stats.totalChordsDetected - 1) + chord.confidence;
    stats.averageConfidence = totalConfidence / stats.totalChordsDetected;

    // Track unique chords
    if (!stats.uniqueChords.includes(chord.chord)) {
      stats.uniqueChords.push(chord.chord);
    }

    // Find most common chord
    const chordCounts: Record<string, number> = {};
    state.recentChords.forEach(c => {
      chordCounts[c.chord] = (chordCounts[c.chord] || 0) + 1;
    });

    if (Object.keys(chordCounts).length > 0) {
      stats.mostCommonChord = Object.keys(chordCounts).reduce((a, b) => 
        chordCounts[a] > chordCounts[b] ? a : b
      );
    }
  };

  /**
   * Clear detection history
   */
  const clearHistory = (): void => {
    state.recentChords = [];
    state.currentChord = null;
    state.currentProgression = null;
    state.detectedKey = null;
    state.confidence = 0;

    // Reset stats
    stats.totalChordsDetected = 0;
    stats.averageConfidence = 0;
    stats.uniqueChords = [];
    stats.mostCommonChord = null;

    logger.info('Cleared chord detection history', {
      service: 'chord-detection-composable',
    });
  };

  /**
   * Get chord suggestions based on current progression
   */
  const getChordSuggestions = (): string[] => {
    if (!state.currentProgression?.progression || state.currentProgression.progression.length === 0) {
      return [];
    }

    // Simple chord suggestion logic - can be enhanced
    const lastChord = state.currentProgression.progression[state.currentProgression.progression.length - 1];
    const key = state.detectedKey;

    // Basic suggestions based on common progressions
    const suggestions: string[] = [];

    if (key) {
      const keyNote = key.split(' ')[0];
      suggestions.push(
        `${keyNote}`,      // I
        `${keyNote}m`,     // i
        'G',               // V (simplified)
        'F',               // IV (simplified)
        'Am',              // vi (simplified)
        'Dm'               // ii (simplified)
      );
    }

    // Remove duplicates and current chord
    return [...new Set(suggestions)].filter(chord => chord !== lastChord.chord);
  };

  /**
   * Export session data
   */
  const exportSession = () => {
    return {
      timestamp: Date.now(),
      sessionDuration: stats.sessionDuration,
      stats: { ...stats },
      chordHistory: [...state.recentChords],
      progression: state.currentProgression,
      detectedKey: state.detectedKey,
    };
  };

  /**
   * Cleanup on unmount
   */
  onUnmounted(() => {
    if (chordDetectionService) {
      chordDetectionService.destroy();
    }
  });

  // Return composable interface
  return {
    // State
    state: readonly(state),
    stats: readonly(stats),
    
    // Computed
    isActive,
    chordConfidenceLevel,
    progressionString,
    
    // Methods
    initialize,
    startDetection,
    stopDetection,
    clearHistory,
    getChordSuggestions,
    exportSession,
    
    // Utilities
    isInitialized: computed(() => state.isInitialized),
    hasError: computed(() => !!state.error),
    currentChordName: computed(() => state.currentChord?.chord || 'No chord detected'),
  };
}

// Helper function to create readonly reactive state
function readonly<T extends Record<string, any>>(obj: T): Readonly<T> {
  return obj as Readonly<T>;
}
