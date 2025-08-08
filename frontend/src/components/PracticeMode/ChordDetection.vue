<template>
  <div class="chord-detection">
    <!-- Header -->
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-lg font-semibold text-gray-900">Chord Detection</h3>
      
      <div class="flex items-center space-x-2">
        <!-- Detection Status -->
        <div class="flex items-center space-x-1">
          <div 
            :class="[
              'w-2 h-2 rounded-full',
              chordDetection.isActive.value ? 'bg-success-500 animate-pulse' : 'bg-gray-300'
            ]"
          />
          <span class="text-sm text-gray-600">
            {{ chordDetection.isActive.value ? 'Detecting' : 'Inactive' }}
          </span>
        </div>

        <!-- Toggle Button -->
        <button
          @click="toggleDetection"
          :disabled="!chordDetection.isInitialized.value"
          :class="[
            'btn-sm',
            chordDetection.isActive.value 
              ? 'btn-outline text-error-600 border-error-600 hover:bg-error-50' 
              : 'btn-primary'
          ]"
        >
          {{ chordDetection.isActive.value ? 'Stop' : 'Start' }}
        </button>
      </div>
    </div>

    <!-- System Status -->
    <div class="mb-4 p-3 bg-gray-50 rounded-lg">
      <div class="text-sm font-medium text-gray-700 mb-2">System Status</div>
      <div class="space-y-1 text-xs">
        <div class="flex justify-between">
          <span>Microphone Access:</span>
          <span :class="microphoneStatus.color">{{ microphoneStatus.text }}</span>
        </div>
        <div class="flex justify-between">
          <span>Audio Processing:</span>
          <span :class="audioProcessingStatus.color">{{ audioProcessingStatus.text }}</span>
        </div>
        <div class="flex justify-between">
          <span>Last Analysis:</span>
          <span class="text-gray-600">{{ lastAnalysisTime }}</span>
        </div>
        <div class="flex justify-between">
          <span>Total Detections:</span>
          <span class="text-gray-600">{{ totalDetections }}</span>
        </div>
      </div>
    </div>

    <!-- Error Display -->
    <div 
      v-if="chordDetection.hasError.value" 
      class="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg"
    >
      <div class="flex items-center">
        <svg class="w-4 h-4 text-error-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>
        </svg>
        <span class="text-sm text-error-700">{{ chordDetection.state.error }}</span>
      </div>
    </div>

    <!-- Current Chord Display -->
    <div class="mb-6">
      <div class="text-center">
        <div class="mb-2">
          <span class="text-3xl font-bold text-gray-900">
            {{ chordDetection.currentChordName.value }}
          </span>
        </div>
        
        <!-- Audio Level Indicator -->
        <div class="flex items-center justify-center space-x-2 mb-2">
          <span class="text-sm text-gray-600">Audio Level:</span>
          <div class="flex items-center space-x-1">
            <div class="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div 
                class="h-full transition-all duration-300 bg-blue-500"
                :style="{ width: `${Math.min(100, (currentAudioLevel * 1000))}%` }"
              />
            </div>
            <span class="text-sm font-medium text-blue-700">
              {{ Math.round(currentAudioLevel * 1000) }}
            </span>
          </div>
        </div>

        <!-- Confidence Indicator -->
        <div class="flex items-center justify-center space-x-2 mb-2">
          <span class="text-sm text-gray-600">Confidence:</span>
          <div class="flex items-center space-x-1">
            <div class="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div 
                :class="[
                  'h-full transition-all duration-300',
                  confidenceColorClass
                ]"
                :style="{ width: `${(chordDetection.state.confidence * 100)}%` }"
              />
            </div>
            <span :class="['text-sm font-medium', confidenceTextClass]">
              {{ Math.round(chordDetection.state.confidence * 100) }}%
            </span>
          </div>
        </div>

        <!-- Chord Notes -->
        <div v-if="chordDetection.state.currentChord" class="flex justify-center space-x-2 mb-2">
          <span 
            v-for="note in chordDetection.state.currentChord.notes" 
            :key="note"
            class="px-2 py-1 bg-primary-100 text-primary-800 text-sm rounded-md font-medium"
          >
            {{ note }}
          </span>
        </div>

        <!-- Prominent Notes (what's being heard) -->
        <div v-if="prominentNotes.length > 0" class="mt-3">
          <div class="text-sm text-gray-600 mb-1">Detected Notes:</div>
          <div class="flex justify-center space-x-1 flex-wrap">
            <span 
              v-for="note in prominentNotes.slice(0, 6)" 
              :key="note"
              class="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-md font-medium"
            >
              {{ note }}
            </span>
          </div>
        </div>

        <!-- Simple Frequency Visualization -->
        <div v-if="currentAudioLevel > 0.001" class="mt-4">
          <div class="text-sm text-gray-600 mb-2">Audio Activity:</div>
          <div class="flex justify-center space-x-1 h-8">
            <div 
              v-for="(bar, index) in frequencyBars" 
              :key="index"
              class="w-2 bg-gradient-to-t from-blue-500 to-blue-300 rounded-t transition-all duration-200"
              :style="{ 
                height: `${Math.max(2, bar * 100)}%`,
                opacity: bar > 0.1 ? 1 : 0.3
              }"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Chord Progression -->
    <div v-if="chordDetection.progressionString.value" class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-2">Current Progression</h4>
      <div class="p-3 bg-gray-50 rounded-lg">
        <div class="text-center font-mono text-gray-900">
          {{ chordDetection.progressionString.value }}
        </div>
        <div v-if="chordDetection.state.detectedKey" class="text-center text-sm text-gray-600 mt-1">
          Key: {{ chordDetection.state.detectedKey }}
        </div>
      </div>
    </div>

    <!-- Recent Chords History -->
    <div v-if="chordDetection.state.recentChords.length > 0" class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-2">Recent Chords</h4>
      <div class="flex flex-wrap gap-2">
        <div 
          v-for="(chord, index) in chordDetection.state.recentChords.slice(0, 8)" 
          :key="`${chord.chord}-${chord.timestamp}`"
          :class="[
            'px-3 py-1 rounded-full text-sm font-medium border',
            index === 0 
              ? 'bg-primary-100 text-primary-800 border-primary-200' 
              : 'bg-gray-100 text-gray-700 border-gray-200'
          ]"
        >
          {{ chord.chord }}
        </div>
      </div>
    </div>

    <!-- Chord Suggestions -->
    <div v-if="suggestions.length > 0" class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-2">Suggested Next Chords</h4>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="suggestion in suggestions"
          :key="suggestion"
          @click="playSuggestionFeedback(suggestion)"
          class="px-3 py-1 bg-success-100 text-success-800 border border-success-200 rounded-full text-sm font-medium hover:bg-success-200 transition-colors"
        >
          {{ suggestion }}
        </button>
      </div>
    </div>

    <!-- Session Stats -->
    <div v-if="chordDetection.stats.totalChordsDetected > 0" class="border-t pt-4">
      <h4 class="text-sm font-medium text-gray-700 mb-3">Session Statistics</h4>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span class="text-gray-600">Total Chords:</span>
          <span class="font-medium ml-1">{{ chordDetection.stats.totalChordsDetected }}</span>
        </div>
        <div>
          <span class="text-gray-600">Avg Confidence:</span>
          <span class="font-medium ml-1">{{ Math.round(chordDetection.stats.averageConfidence * 100) }}%</span>
        </div>
        <div>
          <span class="text-gray-600">Unique Chords:</span>
          <span class="font-medium ml-1">{{ chordDetection.stats.uniqueChords.length }}</span>
        </div>
        <div v-if="chordDetection.stats.mostCommonChord">
          <span class="text-gray-600">Most Common:</span>
          <span class="font-medium ml-1">{{ chordDetection.stats.mostCommonChord }}</span>
        </div>
      </div>
    </div>

    <!-- Test Section -->
    <div class="mb-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
      <div class="text-sm font-medium text-blue-700 mb-2">Test Audio Detection</div>
      <div class="flex items-center justify-between">
        <div class="text-xs text-blue-600">
          Try: Clap, whistle, or make any sound to test if the system is listening
        </div>
        <button
          @click="testMicrophone"
          class="btn-sm bg-blue-600 text-white hover:bg-blue-700"
        >
          Test Mic
        </button>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="flex justify-between pt-4 border-t">
      <button
        @click="clearHistory"
        :disabled="chordDetection.state.recentChords.length === 0"
        class="btn-sm btn-outline text-gray-600 border-gray-300 hover:bg-gray-50"
      >
        Clear History
      </button>
      
      <button
        @click="exportSession"
        :disabled="chordDetection.stats.totalChordsDetected === 0"
        class="btn-sm btn-secondary"
      >
        Export Session
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue';
import { useChordDetection } from '@/composables/useChordDetection';
import type { AudioCaptureService } from '@/services/audio-capture';
import { logger } from '@/services/logger';

// Props
interface Props {
  audioCapture?: AudioCaptureService;
  autoStart?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  autoStart: false,
});

// Emits
const emit = defineEmits<{
  chordDetected: [chord: string, confidence: number];
  progressionDetected: [progression: string[], key?: string];
  error: [error: string];
}>();

// Composable
const chordDetection = useChordDetection(props.audioCapture, {
  analysisInterval: 300, // Slightly slower for UI responsiveness
  minChordConfidence: 0.4, // Lower threshold for practice mode
});

// Local state
const suggestions = ref<string[]>([]);
const currentAudioLevel = ref<number>(0);
const prominentNotes = ref<string[]>([]);
const frequencyBars = ref<number[]>(new Array(12).fill(0));
const lastAnalysisTime = ref<string>('Never');
const totalDetections = ref<number>(0);

// Computed properties
const confidenceColorClass = computed(() => {
  const level = chordDetection.chordConfidenceLevel.value;
  switch (level) {
    case 'high': return 'bg-success-500';
    case 'medium': return 'bg-warning-500';
    default: return 'bg-error-500';
  }
});

const confidenceTextClass = computed(() => {
  const level = chordDetection.chordConfidenceLevel.value;
  switch (level) {
    case 'high': return 'text-success-700';
    case 'medium': return 'text-warning-700';
    default: return 'text-error-700';
  }
});

const microphoneStatus = computed(() => {
  if (chordDetection.hasError.value) {
    return { text: 'Error', color: 'text-error-600' };
  } else if (chordDetection.isInitialized.value) {
    return { text: 'Connected', color: 'text-success-600' };
  } else {
    return { text: 'Connecting...', color: 'text-warning-600' };
  }
});

const audioProcessingStatus = computed(() => {
  if (currentAudioLevel.value > 0.001) {
    return { text: 'Active', color: 'text-success-600' };
  } else if (chordDetection.isActive.value) {
    return { text: 'Listening...', color: 'text-warning-600' };
  } else {
    return { text: 'Stopped', color: 'text-gray-600' };
  }
});

// Methods
const toggleDetection = async () => {
  if (chordDetection.isActive.value) {
    chordDetection.stopDetection();
  } else {
    const started = chordDetection.startDetection();
    if (!started) {
      emit('error', chordDetection.state.error || 'Failed to start chord detection');
    }
  }
};

const clearHistory = () => {
  chordDetection.clearHistory();
  suggestions.value = [];
};

const exportSession = () => {
  const sessionData = chordDetection.exportSession();
  
  // Create downloadable JSON file
  const dataStr = JSON.stringify(sessionData, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = `chord-session-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  logger.info('Chord detection session exported', {
    totalChords: sessionData.stats.totalChordsDetected,
    sessionDuration: sessionData.sessionDuration,
  });
};

const playSuggestionFeedback = (chord: string) => {
  // Provide haptic or audio feedback for chord suggestions
  if ('vibrate' in navigator) {
    navigator.vibrate(50);
  }
  
  logger.debug('Chord suggestion selected', { chord });
};

const updateSuggestions = () => {
  suggestions.value = chordDetection.getChordSuggestions();
};

const testMicrophone = async () => {
  try {
    // Test microphone access
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    
    // Create a temporary audio context to test audio levels
    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    
    source.connect(analyser);
    
    analyser.fftSize = 256;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    // Monitor for 3 seconds
    let maxLevel = 0;
    const startTime = Date.now();
    
    const checkAudio = () => {
      analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
      maxLevel = Math.max(maxLevel, average);
      
      if (Date.now() - startTime < 3000) {
        requestAnimationFrame(checkAudio);
      } else {
        // Clean up
        stream.getTracks().forEach(track => track.stop());
        audioContext.close();
        
        // Show result
        const message = maxLevel > 10 
          ? `✅ Microphone working! Max level: ${Math.round(maxLevel)}`
          : `⚠️ Very quiet or no audio detected. Max level: ${Math.round(maxLevel)}`;
        
        alert(message);
        
        logger.info('Microphone test completed', {
          maxLevel,
          duration: 3000,
          working: maxLevel > 10
        });
      }
    };
    
    checkAudio();
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    alert(`❌ Microphone test failed: ${errorMessage}`);
    logger.error('Microphone test failed', { error: errorMessage });
  }
};

// Initialize on mount
onMounted(async () => {
  if (props.audioCapture) {
    const initialized = await chordDetection.initialize(props.audioCapture);
    
    if (initialized && props.autoStart) {
      chordDetection.startDetection();
    }
    
    if (!initialized) {
      emit('error', chordDetection.state.error || 'Failed to initialize chord detection');
    }
  }
});

// Watch for chord changes to update suggestions and emit events

watch(() => chordDetection.state.currentChord, (newChord) => {
  if (newChord) {
    // Update status tracking
    lastAnalysisTime.value = new Date().toLocaleTimeString();
    totalDetections.value++;
    
    // Update audio level display
    currentAudioLevel.value = newChord.audioLevel || 0;
    
    // Update prominent notes display
    prominentNotes.value = newChord.prominentNotes || [];
    
    // Update frequency bars from raw chroma data
    if (newChord.rawChroma) {
      const chromaKeys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Fs', 'G', 'Ab', 'A', 'Bb', 'B'];
      frequencyBars.value = chromaKeys.map(key => newChord.rawChroma![key as keyof typeof newChord.rawChroma] || 0);
    }
    
    emit('chordDetected', newChord.chord, newChord.confidence);
    updateSuggestions();
  }
}, { immediate: true });

watch(() => chordDetection.state.currentProgression, (newProgression) => {
  if (newProgression) {
    const progression = newProgression.progression.map(c => c.chord);
    emit('progressionDetected', progression, chordDetection.state.detectedKey || undefined);
    updateSuggestions();
  }
}, { immediate: true });

// Expose methods for parent components
defineExpose({
  initialize: chordDetection.initialize,
  startDetection: chordDetection.startDetection,
  stopDetection: chordDetection.stopDetection,
  clearHistory,
  exportSession,
  isActive: chordDetection.isActive,
  currentChord: computed(() => chordDetection.state.currentChord),
});
</script>

<style scoped>
.chord-detection {
  @apply bg-white rounded-lg border border-gray-200 p-4;
}

/* Animation for chord changes */
.chord-detection .text-3xl {
  transition: all 0.3s ease;
}

/* Pulse animation for active status */
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.animate-pulse {
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}
</style>
