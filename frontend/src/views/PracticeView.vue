<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Header -->
    <div class="bg-white border-b border-gray-200">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-bold text-gray-900">Practice Mode</h1>
            <p class="text-sm text-gray-600">AI-powered learning with real-time feedback</p>
          </div>
          
          <!-- Quick Actions -->
          <div class="flex items-center space-x-3">
            <button
              v-if="!practiceStore.state.isActive"
              @click="showSongSelector = true"
              class="btn-primary"
            >
              Start Practice
            </button>
            
            <button
              v-if="practiceStore.state.isActive"
              @click="practiceStore.endPracticeSession"
              class="btn-outline text-error-600 border-error-600 hover:bg-error-50"
            >
              End Session
            </button>
            
            <router-link to="/search" class="btn-secondary">
              Find Songs
            </router-link>
          </div>
        </div>
      </div>
    </div>

    <!-- Main Content -->
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <!-- No Active Session -->
      <div v-if="!practiceStore.state.isActive" class="space-y-6">
        <!-- Welcome Card -->
        <div class="card text-center py-12">
          <div class="mx-auto w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mb-6">
            <svg class="w-8 h-8 text-primary-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
          </div>
          
          <h2 class="text-2xl font-semibold text-gray-900 mb-4">Ready to Practice?</h2>
          <p class="text-gray-600 mb-8 max-w-2xl mx-auto">
            Experience the future of music learning with AI-powered feedback, real-time computer vision, 
            and personalized guidance tailored to your baritone ukulele journey.
          </p>
          
          <div class="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              @click="showSongSelector = true"
              class="btn-primary px-8 py-3 text-lg"
            >
              Choose a Song to Practice
            </button>
            
            <router-link
              to="/progressions"
              class="btn-outline px-8 py-3 text-lg"
            >
              Practice Chord Progressions
            </router-link>
          </div>
        </div>

        <!-- Features Overview -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="card text-center">
            <div class="w-12 h-12 bg-accent-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <svg class="w-6 h-6 text-accent-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4zM18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z"/>
              </svg>
            </div>
            <h3 class="font-semibold text-gray-900 mb-2">Real-time Feedback</h3>
            <p class="text-sm text-gray-600">Get instant feedback on your finger positioning, timing, and accuracy as you play.</p>
          </div>

          <div class="card text-center">
            <div class="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <svg class="w-6 h-6 text-primary-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>
              </svg>
            </div>
            <h3 class="font-semibold text-gray-900 mb-2">Computer Vision</h3>
            <p class="text-sm text-gray-600">Advanced hand tracking shows exactly where to place your fingers on the fretboard.</p>
          </div>

          <div class="card text-center">
            <div class="w-12 h-12 bg-secondary-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <svg class="w-6 h-6 text-secondary-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
              </svg>
            </div>
            <h3 class="font-semibold text-gray-900 mb-2">AI Guidance</h3>
            <p class="text-sm text-gray-600">Personalized tips and suggestions to help you improve faster and avoid common mistakes.</p>
          </div>
        </div>
      </div>

      <!-- Active Practice Session -->
      <div v-else class="space-y-6">
        <!-- Practice Controls -->
        <PracticeControls />

        <!-- Main Practice Area -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- Camera View - Takes up 2/3 of the space -->
          <div class="lg:col-span-2 space-y-4">
            <h2 class="text-lg font-semibold text-gray-900">Camera View</h2>
            <CameraView
              :expected-frets="currentExpectedFrets"
              @vision-result="handleVisionResult"
              @error="handleCameraError"
            />
          </div>

          <!-- Feedback Display - Takes up 1/3 of the space -->
          <div class="lg:col-span-1 space-y-4">
            <h2 class="text-lg font-semibold text-gray-900">Live Feedback</h2>
            <FeedbackDisplay />
            
            <!-- Chord Detection -->
            <ChordDetection
              v-if="audioCapture"
              :audio-capture="audioCapture as AudioCaptureService"
              :auto-start="true"
              @chord-detected="handleChordDetected"
              @progression-detected="handleProgressionDetected"
              @error="handleChordDetectionError"
            />
          </div>
        </div>

        <!-- Interactive Fretboard -->
        <div class="card">
          <FretboardView
            :current-chord="currentChordData"
            :expected-frets="currentExpectedFretsForFretboard"
            :vision-result="visionResult"
            :proximity-threshold="0.6"
          />
        </div>

        <!-- Fret Calibration Tool -->
        <FretCalibration
          :vision-result="visionResult"
          @calibration-updated="handleCalibrationUpdate"
        />

        <!-- Tablature Display -->
        <div v-if="practiceStore.state.currentSong" class="card">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-lg font-semibold text-gray-900">Tablature</h2>
            <div class="text-sm text-gray-500">
              {{ practiceStore.state.currentSong.title }} - {{ practiceStore.state.currentSong.artist }}
            </div>
          </div>

          <!-- Simplified Tab Display -->
          <div class="bg-gray-50 rounded-lg p-4 font-mono text-sm overflow-x-auto">
            <div class="space-y-1">
              <div v-for="string in ['E', 'B', 'G', 'D']" :key="string" class="flex items-center">
                <span class="w-4 text-gray-600 mr-2">{{ string }}|</span>
                <div class="flex space-x-1">
                  <span
                    v-for="(measure, measureIndex) in displayedMeasures"
                    :key="measureIndex"
                    class="px-1"
                    :class="{
                      'bg-primary-200 text-primary-800 rounded': measureIndex === practiceStore.state.currentMeasure,
                      'text-gray-600': measureIndex !== practiceStore.state.currentMeasure
                    }"
                  >
                    {{ getStringFret(measure, string) || '-' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Song Selector Modal -->
    <div
      v-if="showSongSelector"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      @click.self="showSongSelector = false"
    >
      <div class="bg-white rounded-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
        <div class="p-6 border-b border-gray-200">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-semibold text-gray-900">Choose a Song to Practice</h3>
            <button
              @click="showSongSelector = false"
              class="text-gray-400 hover:text-gray-600"
            >
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/>
              </svg>
            </button>
          </div>
        </div>

        <div class="p-6 overflow-y-auto max-h-96">
          <!-- Demo Songs -->
          <div class="space-y-3">
            <div
              v-for="song in demoSongs"
              :key="song.id"
              @click="startPracticeWithSong(song)"
              class="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 cursor-pointer transition-all"
            >
              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-medium text-gray-900">{{ song.title }}</h4>
                  <p class="text-sm text-gray-600">{{ song.artist }}</p>
                </div>
                <div class="text-right">
                  <div class="badge" :class="{
                    'difficulty-beginner': song.difficulty === 'beginner',
                    'difficulty-intermediate': song.difficulty === 'intermediate',
                    'difficulty-advanced': song.difficulty === 'advanced'
                  }">
                    {{ song.difficulty }}
                  </div>
                  <div class="text-xs text-gray-500 mt-1">{{ song.tempo }} BPM</div>
                </div>
              </div>
            </div>
          </div>

          <div class="text-center mt-6 pt-6 border-t border-gray-200">
            <p class="text-sm text-gray-600 mb-4">
              Don't see your song? Search our library for more options.
            </p>
            <router-link
              to="/search"
              class="btn-outline"
              @click="showSongSelector = false"
            >
              Browse Song Library
            </router-link>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { usePracticeStore } from '@/stores/practice';
import PracticeControls from '@/components/PracticeMode/PracticeControls.vue';
import FeedbackDisplay from '@/components/PracticeMode/FeedbackDisplay.vue';
import ChordDetection from '@/components/PracticeMode/ChordDetection.vue';
import FretboardView from '@/components/PracticeMode/FretboardView.vue';
import FretCalibration from '@/components/PracticeMode/FretCalibration.vue';
import { useLogging } from '@/composables/useLogging';
import CameraView from '@/components/PracticeMode/CameraView.vue';
import { AudioCaptureService } from '@/services/audio-capture';
import type { Song, ComputerVisionResult } from '@/types';
import type { Chord } from '@/types/api';

const route = useRoute();
const practiceStore = usePracticeStore();
const componentLogger = useLogging({ componentName: 'PracticeView' });

// Local state
const showSongSelector = ref(false);
const visionResult = ref<ComputerVisionResult | null>(null);

// Audio capture service for chord detection
const audioCapture = ref<AudioCaptureService | null>(null);

// Demo songs for practice
const demoSongs = ref<Song[]>([
  {
    id: 'demo-1',
    title: 'Somewhere Over the Rainbow',
    artist: 'Israel Kamakawiwoʻole',
    key: 'C',
    tempo: 100,
    timeSignature: [4, 4],
    difficulty: 'beginner',
    progression: ['C', 'Em', 'F', 'C', 'F', 'C', 'G', 'Am', 'F'],
    tabs: [
      { string: 'G', frets: [2, 0, 0, 2], timing: [1, 1, 1, 1] },
      { string: 'D', frets: [3, 0, 1, 3], timing: [1, 1, 1, 1] },
      { string: 'E', frets: [0, 0, 0, 0], timing: [1, 1, 1, 1] },
      { string: 'B', frets: [0, 2, 3, 0], timing: [1, 1, 1, 1] },
    ],
    chords: [
      { name: 'C', frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3], difficulty: 'beginner' },
      { name: 'Em', frets: [0, 4, 3, 2], fingers: [0, 3, 2, 1], difficulty: 'beginner' },
      { name: 'F', frets: [2, 0, 1, 3], fingers: [2, 0, 1, 3], difficulty: 'intermediate' },
    ],
    duration: 180,
    tags: ['hawaiian', 'classic', 'beginner-friendly'],
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'demo-2',
    title: 'Riptide',
    artist: 'Vance Joy',
    key: 'Am',
    tempo: 130,
    timeSignature: [4, 4],
    difficulty: 'intermediate',
    progression: ['Am', 'G', 'C', 'F'],
    tabs: [
      { string: 'G', frets: [2, 3, 0, 1], timing: [1, 1, 1, 1] },
      { string: 'D', frets: [0, 0, 0, 2], timing: [1, 1, 1, 1] },
      { string: 'E', frets: [0, 0, 0, 0], timing: [1, 1, 1, 1] },
      { string: 'B', frets: [0, 2, 3, 3], timing: [1, 1, 1, 1] },
    ],
    chords: [
      { name: 'Am', frets: [2, 0, 0, 0], fingers: [2, 0, 0, 0], difficulty: 'beginner' },
      { name: 'G', frets: [0, 2, 3, 2], fingers: [0, 1, 3, 2], difficulty: 'intermediate' },
      { name: 'C', frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3], difficulty: 'beginner' },
      { name: 'F', frets: [2, 0, 1, 3], fingers: [2, 0, 1, 3], difficulty: 'intermediate' },
    ],
    duration: 204,
    tags: ['indie', 'popular', 'strumming'],
    createdAt: new Date(),
    updatedAt: new Date(),
  },
]);

// Computed properties
const currentExpectedFrets = computed(() => {
  if (!practiceStore.state.currentSong || !practiceStore.state.isPlaying) {
    return [];
  }

  const currentTab = practiceStore.state.currentSong.tabs[practiceStore.state.currentMeasure];
  if (!currentTab) return [];

  return [{
    string: currentTab.string,
    fret: currentTab.frets[practiceStore.state.currentBeat] || 0,
  }];
});

const displayedMeasures = computed(() => {
  if (!practiceStore.state.currentSong) return [];
  
  // Show current measure and next 7 measures
  const start = practiceStore.state.currentMeasure;
  const end = Math.min(start + 8, practiceStore.state.currentSong.tabs.length);
  
  return practiceStore.state.currentSong.tabs.slice(start, end);
});

// Current chord data for the fretboard
const currentChordData = computed(() => {
  if (!practiceStore.state.currentSong || !practiceStore.state.isPlaying) {
    return null;
  }

  const currentMeasure = practiceStore.state.currentMeasure;
  const expectedChords = practiceStore.state.currentSong.progression;
  
  if (currentMeasure < expectedChords.length) {
    const expectedChordName = expectedChords[currentMeasure];
    
    // Find the chord data from the song's chords array
    const chordData = practiceStore.state.currentSong.chords?.find(
      chord => chord.name === expectedChordName
    );
    
    return chordData || null;
  }
  
  return null;
});

// Expected frets for the fretboard component
const currentExpectedFretsForFretboard = computed(() => {
  if (!currentChordData.value) return [];
  
  const strings: ('D' | 'G' | 'B' | 'E')[] = ['D', 'G', 'B', 'E'];
  const expectedFrets: Array<{ string: 'D' | 'G' | 'B' | 'E'; fret: number; finger?: number }> = [];
  
  // Convert chord frets to expected fret positions
  currentChordData.value.frets?.forEach((fret, index) => {
    if (fret > 0 && index < strings.length) {
      expectedFrets.push({
        string: strings[index],
        fret: fret,
        finger: currentChordData.value?.fingers?.[index] || undefined
      });
    }
  });
  
  return expectedFrets;
});

// Methods
const startPracticeWithSong = async (song: Song): Promise<void> => {
  showSongSelector.value = false;
  await practiceStore.startPracticeSession(song, 'learn');
};

// Vision result logging throttling
let lastVisionLogTime = 0;
const VISION_LOG_THROTTLE_MS = 1000; // Log at most once per second

const handleVisionResult = (result: ComputerVisionResult): void => {
  // Store the vision result for the fretboard component
  visionResult.value = result;
  
  // The store will handle the result, but we could add additional logic here
  
  // Throttle debug logging to prevent console spam (log max once per second)
  const now = Date.now();
  if (now - lastVisionLogTime > VISION_LOG_THROTTLE_MS) {
    componentLogger.debug('Vision result received', {
      instrumentDetected: result.instrumentDetected,
      confidence: result.confidence,
      handLandmarksCount: result.handLandmarks?.length || 0,
      fretPositionsCount: result.fretPositions?.length || 0,
    });
    lastVisionLogTime = now;
  }
};

const handleCameraError = (error: string): void => {
  practiceStore.addFeedback({
    type: 'guidance',
    message: `Camera Error: ${error}`,
    severity: 'error',
  });
};

// Chord detection event handlers
const handleChordDetected = (chord: string, confidence: number): void => {
  componentLogger.debug('Chord detected', { chord, confidence });
  
  // Add chord feedback to practice store
  practiceStore.addFeedback({
    type: 'guidance',
    message: `Chord detected: ${chord} (${Math.round(confidence * 100)}% confidence)`,
    severity: 'info',
  });

  // Check if detected chord matches expected chord from current song
  if (practiceStore.state.currentSong && practiceStore.state.isPlaying) {
    const currentMeasure = practiceStore.state.currentMeasure;
    const expectedChords = practiceStore.state.currentSong.progression;
    
    if (currentMeasure < expectedChords.length) {
      const expectedChord = expectedChords[currentMeasure];
      
      if (chord === expectedChord) {
        practiceStore.addFeedback({
          type: 'correct',
          message: `Perfect! You played ${chord} correctly!`,
          severity: 'success',
        });
      } else {
        practiceStore.addFeedback({
          type: 'incorrect',
          message: `Try ${expectedChord} instead of ${chord}`,
          severity: 'warning',
        });
      }
    }
  }
};

const handleProgressionDetected = (progression: string[], key?: string): void => {
  componentLogger.debug('Progression detected', { progression, key });
  
  const progressionString = progression.join(' - ');
  let message = `Progression: ${progressionString}`;
  
  if (key) {
    message += ` (Key: ${key})`;
  }
  
  practiceStore.addFeedback({
    type: 'guidance',
    message,
    severity: 'info',
  });
};

const handleChordDetectionError = (error: string): void => {
  componentLogger.error('Chord detection error', { error });
  
  practiceStore.addFeedback({
    type: 'guidance',
    message: `Chord Detection Error: ${error}`,
    severity: 'error',
  });
};

const handleCalibrationUpdate = (boundaries: number[]): void => {
  componentLogger.info('Fret calibration updated', { 
    boundaries: boundaries.map(b => b.toFixed(3)),
    boundaryCount: boundaries.length 
  });
  
  // Update the MediaPipe fret analyzer with new boundaries
  try {
    const { getMediaPipeService } = require('@/services/mediapipe');
    const mediaPipeService = getMediaPipeService();
    mediaPipeService.updateFretBoundaries(boundaries);
    
    practiceStore.addFeedback({
      type: 'guidance',
      message: 'Fret calibration updated successfully - detection should be more accurate now',
      severity: 'success',
    });
  } catch (error) {
    componentLogger.error('Failed to update fret boundaries', { error });
    practiceStore.addFeedback({
      type: 'guidance',
      message: 'Failed to update calibration - please try again',
      severity: 'error',
    });
  }
};

// Initialize audio capture service
const initializeAudioCapture = async (): Promise<void> => {
  try {
    audioCapture.value = new AudioCaptureService();
    await audioCapture.value.initialize();
    
    // Start capturing audio for chord detection
    await audioCapture.value.startCapture();
    
    componentLogger.info('Audio capture initialized and started for chord detection');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    componentLogger.error('Failed to initialize audio capture', { error: errorMessage });
    
    practiceStore.addFeedback({
      type: 'guidance',
      message: `Audio setup failed: ${errorMessage}`,
      severity: 'error',
    });
  }
};

const getStringFret = (measure: any, string: string): string => {
  if (measure.string === string && measure.frets.length > 0) {
    return measure.frets[0].toString();
  }
  return '-';
};

// Lifecycle
onMounted(async () => {
  // Initialize audio capture for chord detection
  await initializeAudioCapture();
  
  // If a song ID is provided in the route, try to load it
  const songId = route.params.songId as string;
  if (songId) {
    const song = demoSongs.value.find(s => s.id === songId);
    if (song) {
      startPracticeWithSong(song);
    }
  }
});
</script>
