import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { PracticeSession, Song, ComputerVisionResult, AudioAnalysis } from '@/types';
import { useWebSocket } from '@vueuse/core';
import { logger } from '@/services/logger';
import { buildWsUrl, WS_CONFIG } from '@/config/api';

export interface PracticeState {
  isActive: boolean;
  currentSession: PracticeSession | null;
  currentSong: Song | null;
  currentMeasure: number;
  currentBeat: number;
  tempo: number;
  isPlaying: boolean;
  isPaused: boolean;
  practiceMode: 'learn' | 'practice' | 'challenge';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface PracticeFeedback {
  timestamp: number;
  type: 'correct' | 'incorrect' | 'missed' | 'early' | 'late' | 'guidance';
  message: string;
  expectedFret?: number;
  actualFret?: number;
  string?: string;
  accuracy?: number;
  timing?: number;
  severity: 'info' | 'warning' | 'error' | 'success';
}

export interface PracticeMetrics {
  accuracy: number;
  timing: number;
  consistency: number;
  totalNotes: number;
  correctNotes: number;
  sessionDuration: number;
  averageResponseTime: number;
  mistakesByString: Record<string, number>;
  mistakesByFret: Record<number, number>;
}

// Re-export PracticeSession from types for cache compatibility
export type { PracticeSession } from '@/types';

export const usePracticeStore = defineStore('practice', () => {
  // Core state
  const state = ref<PracticeState>({
    isActive: false,
    currentSession: null,
    currentSong: null,
    currentMeasure: 0,
    currentBeat: 0,
    tempo: 120,
    isPlaying: false,
    isPaused: false,
    practiceMode: 'learn',
    difficulty: 'beginner',
  });

  // Real-time feedback
  const feedback = ref<PracticeFeedback[]>([]);
  const currentVisionResult = ref<ComputerVisionResult | null>(null);
  const currentAudioAnalysis = ref<AudioAnalysis | null>(null);
  const isInstrumentDetected = ref(false);

  // Practice metrics
  const metrics = ref<PracticeMetrics>({
    accuracy: 0,
    timing: 0,
    consistency: 0,
    totalNotes: 0,
    correctNotes: 0,
    sessionDuration: 0,
    averageResponseTime: 0,
    mistakesByString: {},
    mistakesByFret: {},
  });

  // WebSocket connection for real-time communication
  const { status: wsStatus, send: wsSend, open: wsOpen, close: wsClose } = useWebSocket(
    buildWsUrl(WS_CONFIG.endpoints.general),
    {
      immediate: false,
      onMessage: (_ws, event) => {
        try {
          // Handle both string and binary data
          let messageData: string;
          if (typeof event.data === 'string') {
            messageData = event.data;
          } else if (event.data instanceof ArrayBuffer) {
            messageData = new TextDecoder().decode(event.data);
          } else {
            logger.debug('Received unsupported message type', {
              store: 'practice',
              dataType: typeof event.data,
              dataConstructor: event.data?.constructor?.name,
            });
            return;
          }

          // Try to parse as JSON
          let data: any;
          try {
            data = JSON.parse(messageData);
          } catch (parseError) {
            logger.debug('Unknown WebSocket message received', {
              store: 'practice',
              rawMessage: messageData.substring(0, 200),
              parseError: (parseError as Error).message,
            });
            return;
          }

          // Validate message structure
          if (!data || typeof data !== 'object') {
            logger.debug('Invalid message structure', {
              store: 'practice',
              messageKeys: data ? Object.keys(data) : [],
            });
            return;
          }

          handleWebSocketMessage(data);
        } catch (error) {
          logger.error('Failed to process WebSocket message', {
            store: 'practice',
            error: (error as Error).message,
            rawData: event.data?.toString?.()?.substring(0, 200),
          }, error as Error);
        }
      },
    }
  );

  // Computed properties
  const isConnected = computed(() => wsStatus.value === 'OPEN');
  const currentAccuracy = computed(() => {
    if (metrics.value.totalNotes === 0) return 0;
    return Math.round((metrics.value.correctNotes / metrics.value.totalNotes) * 100);
  });

  const recentFeedback = computed(() => {
    const now = Date.now();
    return feedback.value
      .filter(f => now - f.timestamp < 10000) // Last 10 seconds
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 5);
  });

  const practiceProgress = computed(() => {
    if (!state.value.currentSong) return 0;
    const totalMeasures = state.value.currentSong.tabs.length || 1;
    return Math.round((state.value.currentMeasure / totalMeasures) * 100);
  });

  // Actions
  const startPracticeSession = async (song: Song, mode: PracticeState['practiceMode'] = 'learn'): Promise<void> => {
    if (state.value.isActive) {
      await endPracticeSession();
    }

    state.value.currentSong = song;
    state.value.practiceMode = mode;
    state.value.tempo = song.tempo;
    state.value.currentMeasure = 0;
    state.value.currentBeat = 0;
    state.value.isActive = true;

    // Create new session
    state.value.currentSession = {
      id: generateSessionId(),
      songId: song.id,
      startTime: new Date(),
      accuracy: 0,
      correctFrets: 0,
      totalFrets: 0,
      feedback: [],
    };

    // Reset metrics
    resetMetrics();

    // Connect WebSocket for real-time feedback
    if (!isConnected.value) {
      wsOpen();
    }

    // Send session start event
    wsSend(JSON.stringify({
      type: 'practice:start',
      data: {
        songId: song.id,
        mode,
        tempo: song.tempo,
      },
    }));
  };

  const endPracticeSession = async (): Promise<void> => {
    if (!state.value.isActive || !state.value.currentSession) return;

    // Stop playback
    state.value.isPlaying = false;
    state.value.isPaused = false;

    // Finalize session
    state.value.currentSession.endTime = new Date();
    state.value.currentSession.accuracy = currentAccuracy.value;

    // Send session end event
    wsSend(JSON.stringify({
      type: 'practice:stop',
      data: {
        sessionId: state.value.currentSession.id,
        metrics: metrics.value,
      },
    }));

    // Save session data (implement persistence later)
    logger.info('Practice session completed', {
      store: 'practice',
      sessionId: state.value.currentSession.id,
      songId: state.value.currentSession.songId,
      duration: metrics.value.sessionDuration,
      accuracy: currentAccuracy.value,
      totalNotes: metrics.value.totalNotes,
      correctNotes: metrics.value.correctNotes,
    });

    // Reset state
    state.value.isActive = false;
    state.value.currentSession = null;
    state.value.currentSong = null;
    feedback.value = [];
    
    // Close WebSocket
    wsClose();
  };

  const playPause = (): void => {
    if (!state.value.currentSong) return;

    if (state.value.isPlaying) {
      pausePractice();
    } else {
      resumePractice();
    }
  };

  const pausePractice = (): void => {
    state.value.isPlaying = false;
    state.value.isPaused = true;
  };

  const resumePractice = (): void => {
    if (!state.value.currentSong) return;
    
    state.value.isPlaying = true;
    state.value.isPaused = false;
  };

  const setTempo = (newTempo: number): void => {
    if (newTempo < 60 || newTempo > 200) return;
    state.value.tempo = newTempo;
  };

  const jumpToMeasure = (measure: number): void => {
    if (!state.value.currentSong) return;
    
    const maxMeasures = state.value.currentSong.tabs.length;
    if (measure < 0 || measure >= maxMeasures) return;

    state.value.currentMeasure = measure;
    state.value.currentBeat = 0;
  };

  const addFeedback = (feedbackItem: Omit<PracticeFeedback, 'timestamp'>): void => {
    const newFeedback: PracticeFeedback = {
      ...feedbackItem,
      timestamp: Date.now(),
    };

    feedback.value.push(newFeedback);

    // Update metrics based on feedback
    updateMetrics(newFeedback);

    // Keep only recent feedback (last 100 items)
    if (feedback.value.length > 100) {
      feedback.value = feedback.value.slice(-100);
    }
  };

  const updateVisionResult = (result: ComputerVisionResult): void => {
    currentVisionResult.value = result;
    isInstrumentDetected.value = result.instrumentDetected;

    // Process fret positions if available
    if (result.fretPositions && state.value.isPlaying) {
      processFretDetection(result.fretPositions);
    }
  };

  const updateAudioAnalysis = (analysis: AudioAnalysis): void => {
    currentAudioAnalysis.value = analysis;

    // Process audio for tuning feedback
    if (state.value.isActive) {
      processAudioFeedback(analysis);
    }
  };

  // Private helper functions
  const handleWebSocketMessage = (data: any): void => {
    switch (data.type) {
      case 'practice:feedback':
        addFeedback({
          type: data.correct ? 'correct' : 'incorrect',
          message: data.message || 'Feedback received',
          expectedFret: data.expectedFret,
          actualFret: data.actualFret,
          string: data.string,
          accuracy: data.accuracy,
          timing: data.timing,
          severity: data.correct ? 'success' : 'warning',
        });
        break;

      case 'vision:result':
        updateVisionResult(data.result);
        break;

      case 'tuning:result':
        // Handle tuning feedback
        break;

      case 'error':
        addFeedback({
          type: 'guidance',
          message: `Error: ${data.message}`,
          severity: 'error',
        });
        break;

      default:
        logger.debug('Unknown WebSocket message received', {
          store: 'practice',
          messageType: data.type,
          hasData: !!data.data,
          dataKeys: data ? Object.keys(data) : [],
        });
    }
  };

  const processFretDetection = (fretPositions: ComputerVisionResult['fretPositions']): void => {
    if (!fretPositions || !state.value.currentSong) return;

    // Get expected fret positions for current timing
    const expectedFrets = getCurrentExpectedFrets();
    
    // Compare detected vs expected
    fretPositions.forEach(detected => {
      const expected = expectedFrets.find(e => e.string === detected.string);
      
      if (expected) {
        const isCorrect = Math.abs(detected.fret - expected.fret) <= 1; // Allow 1 fret tolerance
        
        addFeedback({
          type: isCorrect ? 'correct' : 'incorrect',
          message: isCorrect 
            ? `Correct fret on ${detected.string} string!` 
            : `Expected fret ${expected.fret}, detected ${detected.fret} on ${detected.string} string`,
          expectedFret: expected.fret,
          actualFret: detected.fret,
          string: detected.string,
          severity: isCorrect ? 'success' : 'warning',
        });
      }
    });
  };

  const processAudioFeedback = (analysis: AudioAnalysis): void => {
    // Implement audio analysis for timing and pitch feedback
    if (analysis.confidence < 0.7) return;

    // Check if audio matches expected timing
    const expectedTiming = getCurrentExpectedTiming();
    const timingDiff = Math.abs(analysis.timestamp - expectedTiming);
    
    if (timingDiff > 100) { // More than 100ms off
      addFeedback({
        type: timingDiff > 200 ? 'late' : 'early',
        message: `Timing ${timingDiff > 200 ? 'late' : 'early'} by ${timingDiff}ms`,
        timing: timingDiff,
        severity: 'info',
      });
    }
  };

  const getCurrentExpectedFrets = (): Array<{ string: string; fret: number }> => {
    if (!state.value.currentSong) return [];

    // Simplified: return current measure's fret positions
    const currentTab = state.value.currentSong.tabs[state.value.currentMeasure];
    if (!currentTab) return [];

    return [{
      string: currentTab.string,
      fret: currentTab.frets[state.value.currentBeat] || 0,
    }];
  };

  const getCurrentExpectedTiming = (): number => {
    const beatDuration = (60 / state.value.tempo) * 1000; // ms per beat
    return Date.now() - (state.value.currentBeat * beatDuration);
  };

  const updateMetrics = (feedbackItem: PracticeFeedback): void => {
    metrics.value.totalNotes++;

    if (feedbackItem.type === 'correct') {
      metrics.value.correctNotes++;
    }

    // Update accuracy
    metrics.value.accuracy = (metrics.value.correctNotes / metrics.value.totalNotes) * 100;

    // Track mistakes by string and fret
    if (feedbackItem.type === 'incorrect' && feedbackItem.string) {
      metrics.value.mistakesByString[feedbackItem.string] = 
        (metrics.value.mistakesByString[feedbackItem.string] || 0) + 1;
    }

    if (feedbackItem.type === 'incorrect' && feedbackItem.actualFret !== undefined) {
      metrics.value.mistakesByFret[feedbackItem.actualFret] = 
        (metrics.value.mistakesByFret[feedbackItem.actualFret] || 0) + 1;
    }

    // Update session duration
    if (state.value.currentSession) {
      const now = new Date();
      metrics.value.sessionDuration = now.getTime() - state.value.currentSession.startTime.getTime();
    }
  };

  const resetMetrics = (): void => {
    metrics.value = {
      accuracy: 0,
      timing: 0,
      consistency: 0,
      totalNotes: 0,
      correctNotes: 0,
      sessionDuration: 0,
      averageResponseTime: 0,
      mistakesByString: {},
      mistakesByFret: {},
    };
  };

  const generateSessionId = (): string => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  return {
    // State
    state,
    feedback,
    currentVisionResult,
    currentAudioAnalysis,
    isInstrumentDetected,
    metrics,

    // Computed
    isConnected,
    currentAccuracy,
    recentFeedback,
    practiceProgress,

    // Actions
    startPracticeSession,
    endPracticeSession,
    playPause,
    pausePractice,
    resumePractice,
    setTempo,
    jumpToMeasure,
    addFeedback,
    updateVisionResult,
    updateAudioAnalysis,
  };
});
