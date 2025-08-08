<template>
  <div class="feedback-display space-y-4">
    <!-- Real-time Metrics -->
    <div class="grid grid-cols-3 gap-2">
      <!-- Accuracy -->
      <div class="card text-center p-3">
        <div class="text-xl font-bold mb-1" :class="accuracyColor">
          {{ practiceStore.currentAccuracy }}%
        </div>
        <div class="text-xs text-gray-500">Accuracy</div>
        <div class="w-full bg-gray-200 rounded-full h-1.5 mt-1">
          <div 
            class="h-1.5 rounded-full transition-all duration-500"
            :class="accuracyColor.replace('text-', 'bg-')"
            :style="{ width: `${practiceStore.currentAccuracy}%` }"
          ></div>
        </div>
      </div>

      <!-- Session Time -->
      <div class="card text-center p-3">
        <div class="text-xl font-bold text-gray-900 mb-1">
          {{ formatDuration(practiceStore.metrics.sessionDuration) }}
        </div>
        <div class="text-xs text-gray-500">Session Time</div>
      </div>

      <!-- Notes Played -->
      <div class="card text-center p-3">
        <div class="text-xl font-bold text-gray-900 mb-1">
          {{ practiceStore.metrics.correctNotes }}/{{ practiceStore.metrics.totalNotes }}
        </div>
        <div class="text-xs text-gray-500">Notes</div>
      </div>
    </div>

    <!-- Live Feedback Feed -->
    <div class="card p-4">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-base font-semibold text-gray-900">Live Feedback</h3>
        <button
          @click="clearFeedback"
          class="btn-ghost text-xs px-2 py-1"
          :disabled="practiceStore.recentFeedback.length === 0"
        >
          Clear
        </button>
      </div>

      <!-- Feedback List -->
      <div class="space-y-1.5 max-h-48 overflow-y-auto">
        <TransitionGroup name="feedback" tag="div">
          <div
            v-for="feedback in practiceStore.recentFeedback"
            :key="`${feedback.timestamp}-${feedback.type}`"
            class="flex items-start space-x-2 p-2 rounded-md border transition-all duration-200"
            :class="getFeedbackClasses(feedback)"
          >
            <!-- Feedback Icon -->
            <div class="flex-shrink-0 mt-0.5">
              <svg 
                class="w-3 h-3"
                :class="getFeedbackIconColor(feedback)"
                fill="currentColor" 
                viewBox="0 0 20 20"
              >
                <path :d="getFeedbackIcon(feedback.type)"/>
              </svg>
            </div>

            <!-- Feedback Content -->
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between">
                <p class="text-xs font-medium" :class="getFeedbackTextColor(feedback)">
                  {{ feedback.message }}
                </p>
                <span class="text-xs text-gray-400 ml-2">
                  {{ formatTimeAgo(feedback.timestamp) }}
                </span>
              </div>

              <!-- Additional Details -->
              <div v-if="hasDetails(feedback)" class="mt-0.5 text-xs text-gray-500">
                <span v-if="feedback.string" class="mr-2">
                  {{ feedback.string }}
                </span>
                <span v-if="feedback.expectedFret !== undefined && feedback.actualFret !== undefined" class="mr-2">
                  {{ feedback.expectedFret }}→{{ feedback.actualFret }}
                </span>
                <span v-if="feedback.timing" class="mr-2">
                  {{ feedback.timing > 0 ? '+' : '' }}{{ feedback.timing }}ms
                </span>
                <span v-if="feedback.accuracy">
                  {{ Math.round(feedback.accuracy * 100) }}%
                </span>
              </div>
            </div>
          </div>
        </TransitionGroup>

        <!-- Empty State -->
        <div 
          v-if="practiceStore.recentFeedback.length === 0" 
          class="text-center py-8 text-gray-500"
        >
          <svg class="mx-auto h-12 w-12 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 4V2a1 1 0 011-1h4a1 1 0 011 1v2m-6 0h8m-8 0a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V6a2 2 0 00-2-2m-8 0V4"/>
          </svg>
          <p>Start practicing to see real-time feedback</p>
        </div>
      </div>
    </div>

    <!-- Anticipation Display (inspired by ReaLJam research) -->
    <div v-if="practiceStore.state.isPlaying" class="card p-4">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-base font-semibold text-gray-900">What's Coming Next</h3>
        <div class="text-xs text-gray-500">
          Measure {{ practiceStore.state.currentMeasure + 2 }}
        </div>
      </div>

      <!-- Next Fret Positions -->
      <div class="grid grid-cols-4 gap-1.5">
        <div
          v-for="string in ['D', 'G', 'B', 'E']"
          :key="string"
          class="text-center p-2 rounded-md"
          :class="{
            'bg-primary-50 border border-primary-200': getNextFret(string) !== null,
            'bg-gray-50 border border-gray-200': getNextFret(string) === null
          }"
        >
          <div class="text-xs font-medium text-gray-700 mb-0.5">{{ string }}</div>
          <div class="text-sm font-bold" :class="{
            'text-primary-600': getNextFret(string) !== null,
            'text-gray-400': getNextFret(string) === null
          }">
            {{ getNextFret(string) ?? '—' }}
          </div>
        </div>
      </div>

      <!-- Timing Indicator -->
      <div class="mt-3 flex items-center space-x-2">
        <span class="text-xs text-gray-600">In</span>
        <div class="flex-1 bg-gray-200 rounded-full h-1.5">
          <div 
            class="bg-primary-500 h-1.5 rounded-full transition-all duration-100"
            :style="{ width: `${anticipationProgress}%` }"
          ></div>
        </div>
        <span class="text-xs text-gray-600">{{ anticipationTime }}s</span>
      </div>
    </div>

    <!-- Mistake Analysis (when session is paused/ended) -->
    <div v-if="showMistakeAnalysis" class="card">
      <h3 class="text-lg font-semibold text-gray-900 mb-4">Practice Insights</h3>
      
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Mistakes by String -->
        <div v-if="Object.keys(practiceStore.metrics.mistakesByString).length > 0">
          <h4 class="text-sm font-medium text-gray-700 mb-2">Mistakes by String</h4>
          <div class="space-y-2">
            <div
              v-for="([string, count]) in sortedMistakesByString"
              :key="string"
              class="flex items-center justify-between"
            >
              <span class="text-sm text-gray-600">{{ string }} String</span>
              <div class="flex items-center space-x-2">
                <div class="w-20 bg-gray-200 rounded-full h-2">
                  <div 
                    class="bg-warning-500 h-2 rounded-full"
                    :style="{ width: `${(count / maxMistakesByString) * 100}%` }"
                  ></div>
                </div>
                <span class="text-sm font-medium text-gray-900">{{ count }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Mistakes by Fret -->
        <div v-if="Object.keys(practiceStore.metrics.mistakesByFret).length > 0">
          <h4 class="text-sm font-medium text-gray-700 mb-2">Challenging Frets</h4>
          <div class="space-y-2">
            <div
              v-for="([fret, count]) in sortedMistakesByFret"
              :key="fret"
              class="flex items-center justify-between"
            >
              <span class="text-sm text-gray-600">Fret {{ fret }}</span>
              <div class="flex items-center space-x-2">
                <div class="w-20 bg-gray-200 rounded-full h-2">
                  <div 
                    class="bg-error-500 h-2 rounded-full"
                    :style="{ width: `${(count / maxMistakesByFret) * 100}%` }"
                  ></div>
                </div>
                <span class="text-sm font-medium text-gray-900">{{ count }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Suggestions -->
      <div v-if="practiceSuggestions.length > 0" class="mt-4 p-3 bg-blue-50 rounded-lg">
        <h4 class="text-sm font-medium text-blue-900 mb-2">💡 Practice Suggestions</h4>
        <ul class="text-sm text-blue-800 space-y-1">
          <li v-for="suggestion in practiceSuggestions" :key="suggestion">
            • {{ suggestion }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { usePracticeStore } from '@/stores/practice';
import type { PracticeFeedback } from '@/stores/practice';

const practiceStore = usePracticeStore();

// Local state for anticipation
const anticipationProgress = ref(0);
const anticipationTime = ref(0);
let anticipationInterval: NodeJS.Timeout | null = null;

// Computed properties
const accuracyColor = computed(() => {
  const accuracy = practiceStore.currentAccuracy;
  if (accuracy >= 90) return 'text-accent-600';
  if (accuracy >= 75) return 'text-warning-600';
  return 'text-error-600';
});

const showMistakeAnalysis = computed(() => {
  return practiceStore.state.isPaused || !practiceStore.state.isActive;
});

const sortedMistakesByString = computed(() => {
  return Object.entries(practiceStore.metrics.mistakesByString)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4);
});

const sortedMistakesByFret = computed(() => {
  return Object.entries(practiceStore.metrics.mistakesByFret)
    .map(([fret, count]) => [parseInt(fret), count] as [number, number])
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);
});

const maxMistakesByString = computed(() => {
  return Math.max(...Object.values(practiceStore.metrics.mistakesByString), 1);
});

const maxMistakesByFret = computed(() => {
  return Math.max(...Object.values(practiceStore.metrics.mistakesByFret), 1);
});

const practiceSuggestions = computed(() => {
  const suggestions: string[] = [];
  const accuracy = practiceStore.currentAccuracy;
  
  if (accuracy < 70) {
    suggestions.push('Try slowing down the tempo to improve accuracy');
  }
  
  if (sortedMistakesByString.value.length > 0) {
    const worstString = sortedMistakesByString.value[0][0];
    suggestions.push(`Focus on finger placement for the ${worstString} string`);
  }
  
  if (sortedMistakesByFret.value.length > 0) {
    const worstFret = sortedMistakesByFret.value[0][0];
    suggestions.push(`Practice transitions involving fret ${worstFret}`);
  }
  
  if (practiceStore.metrics.totalNotes > 20 && accuracy > 85) {
    suggestions.push('Great job! Try increasing the tempo for a challenge');
  }
  
  return suggestions;
});

// Methods
const formatDuration = (milliseconds: number): string => {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
};

const formatTimeAgo = (timestamp: number): string => {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 10) return 'now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
};

const getFeedbackClasses = (feedback: PracticeFeedback): string => {
  const baseClasses = 'border transition-all duration-200';
  
  switch (feedback.severity) {
    case 'success':
      return `${baseClasses} feedback-correct border-accent-200 bg-accent-50`;
    case 'error':
      return `${baseClasses} feedback-incorrect border-error-200 bg-error-50`;
    case 'warning':
      return `${baseClasses} border-warning-200 bg-warning-50`;
    default:
      return `${baseClasses} feedback-neutral border-gray-200 bg-gray-50`;
  }
};

const getFeedbackTextColor = (feedback: PracticeFeedback): string => {
  switch (feedback.severity) {
    case 'success': return 'text-accent-800';
    case 'error': return 'text-error-800';
    case 'warning': return 'text-warning-800';
    default: return 'text-gray-800';
  }
};

const getFeedbackIconColor = (feedback: PracticeFeedback): string => {
  switch (feedback.severity) {
    case 'success': return 'text-accent-600';
    case 'error': return 'text-error-600';
    case 'warning': return 'text-warning-600';
    default: return 'text-gray-600';
  }
};

const getFeedbackIcon = (type: PracticeFeedback['type']): string => {
  switch (type) {
    case 'correct':
      return 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z';
    case 'incorrect':
      return 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z';
    case 'missed':
      return 'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z';
    case 'early':
      return 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z';
    case 'late':
      return 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z';
    default:
      return 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z';
  }
};

const hasDetails = (feedback: PracticeFeedback): boolean => {
  return !!(
    feedback.string || 
    feedback.expectedFret !== undefined || 
    feedback.actualFret !== undefined || 
    feedback.timing || 
    feedback.accuracy
  );
};

const getNextFret = (string: string): number | null => {
  if (!practiceStore.state.currentSong) return null;
  
  const nextMeasure = practiceStore.state.currentMeasure + 1;
  if (nextMeasure >= practiceStore.state.currentSong.tabs.length) return null;
  
  const nextTab = practiceStore.state.currentSong.tabs[nextMeasure];
  if (nextTab.string !== string) return null;
  
  return nextTab.frets[0] || 0;
};

const clearFeedback = (): void => {
  practiceStore.feedback.splice(0);
};

const updateAnticipation = (): void => {
  if (!practiceStore.state.isPlaying) {
    anticipationProgress.value = 0;
    anticipationTime.value = 0;
    return;
  }

  const beatDuration = (60 / practiceStore.state.tempo) * 1000; // ms per beat
  const timeToNextMeasure = beatDuration * (4 - practiceStore.state.currentBeat); // Assuming 4/4 time
  
  anticipationTime.value = Math.ceil(timeToNextMeasure / 1000);
  anticipationProgress.value = ((4 - practiceStore.state.currentBeat) / 4) * 100;
};

// Lifecycle
onMounted(() => {
  anticipationInterval = setInterval(updateAnticipation, 100);
});

onUnmounted(() => {
  if (anticipationInterval) {
    clearInterval(anticipationInterval);
  }
});
</script>

<style scoped>
/* Feedback transition animations */
.feedback-enter-active {
  transition: all 0.3s ease-out;
}

.feedback-leave-active {
  transition: all 0.3s ease-in;
}

.feedback-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}

.feedback-leave-to {
  opacity: 0;
  transform: translateX(20px);
}

.feedback-move {
  transition: transform 0.3s ease;
}
</style>
