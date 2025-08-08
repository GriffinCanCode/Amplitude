<template>
  <div class="practice-controls bg-white border border-gray-200 rounded-xl shadow-sm p-6">
    <!-- Session Info -->
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center space-x-4">
        <div class="flex items-center space-x-2">
          <div 
            class="w-3 h-3 rounded-full"
            :class="{
              'bg-accent-500 animate-pulse': practiceStore.state.isPlaying,
              'bg-warning-500': practiceStore.state.isPaused,
              'bg-gray-400': !practiceStore.state.isActive
            }"
          ></div>
          <span class="text-sm font-medium text-gray-700">
            {{ sessionStatusText }}
          </span>
        </div>
        
        <div v-if="practiceStore.state.currentSong" class="text-sm text-gray-500">
          {{ practiceStore.state.currentSong.title }} by {{ practiceStore.state.currentSong.artist }}
        </div>
      </div>

      <div class="flex items-center space-x-2">
        <!-- Instrument Detection Status -->
        <div class="flex items-center space-x-2">
          <svg 
            class="w-4 h-4"
            :class="{
              'text-accent-500': practiceStore.isInstrumentDetected,
              'text-gray-400': !practiceStore.isInstrumentDetected
            }"
            fill="currentColor" 
            viewBox="0 0 20 20"
          >
            <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z"/>
          </svg>
          <span class="text-xs text-gray-500">
            {{ practiceStore.isInstrumentDetected ? 'Ukulele Detected' : 'No Instrument' }}
          </span>
        </div>

        <!-- Connection Status -->
        <div class="flex items-center space-x-2">
          <div 
            class="w-2 h-2 rounded-full"
            :class="{
              'bg-accent-500': practiceStore.isConnected,
              'bg-error-500': !practiceStore.isConnected
            }"
          ></div>
          <span class="text-xs text-gray-500">
            {{ practiceStore.isConnected ? 'Connected' : 'Disconnected' }}
          </span>
        </div>
      </div>
    </div>

    <!-- Main Controls -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <!-- Playback Controls -->
      <div class="space-y-4">
        <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide">Playback</h3>
        
        <div class="flex items-center justify-center space-x-3">
          <!-- Previous Measure -->
          <button
            @click="previousMeasure"
            :disabled="!canNavigate || practiceStore.state.currentMeasure <= 0"
            class="btn-ghost p-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Previous Measure"
          >
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8.445 14.832A1 1 0 0010 14v-2.798l5.445 3.63A1 1 0 0017 14V6a1 1 0 00-1.555-.832L10 8.798V6a1 1 0 00-1.555-.832l-6 4a1 1 0 000 1.664l6 4z"/>
            </svg>
          </button>

          <!-- Play/Pause -->
          <button
            @click="practiceStore.playPause"
            :disabled="!practiceStore.state.currentSong"
            class="btn-primary p-3 disabled:opacity-50 disabled:cursor-not-allowed"
            :title="practiceStore.state.isPlaying ? 'Pause' : 'Play'"
          >
            <svg v-if="!practiceStore.state.isPlaying" class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8 5v10l8-5-8-5z"/>
            </svg>
            <svg v-else class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
              <path d="M5 4h3v12H5V4zm7 0h3v12h-3V4z"/>
            </svg>
          </button>

          <!-- Next Measure -->
          <button
            @click="nextMeasure"
            :disabled="!canNavigate || !hasNextMeasure"
            class="btn-ghost p-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Next Measure"
          >
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M4.555 5.168A1 1 0 003 6v8a1 1 0 001.555.832L10 11.202V14a1 1 0 001.555.832l6-4a1 1 0 000-1.664l-6-4A1 1 0 0010 6v2.798l-5.445-3.63z"/>
            </svg>
          </button>
        </div>

        <!-- Progress Bar -->
        <div class="space-y-2">
          <div class="flex justify-between text-xs text-gray-500">
            <span>Measure {{ practiceStore.state.currentMeasure + 1 }}</span>
            <span>{{ practiceStore.practiceProgress }}%</span>
          </div>
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div 
              class="bg-primary-600 h-2 rounded-full transition-all duration-300"
              :style="{ width: `${practiceStore.practiceProgress}%` }"
            ></div>
          </div>
        </div>
      </div>

      <!-- Tempo Control -->
      <div class="space-y-4">
        <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide">Tempo</h3>
        
        <div class="flex items-center justify-center space-x-3">
          <button
            @click="decreaseTempo"
            :disabled="practiceStore.state.tempo <= 60"
            class="btn-ghost p-2 disabled:opacity-50"
            title="Decrease Tempo"
          >
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z"/>
            </svg>
          </button>

          <div class="text-center">
            <div class="text-2xl font-bold text-gray-900">{{ practiceStore.state.tempo }}</div>
            <div class="text-xs text-gray-500">BPM</div>
          </div>

          <button
            @click="increaseTempo"
            :disabled="practiceStore.state.tempo >= 200"
            class="btn-ghost p-2 disabled:opacity-50"
            title="Increase Tempo"
          >
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z"/>
            </svg>
          </button>
        </div>

        <!-- Tempo Presets -->
        <div class="flex justify-center space-x-2">
          <button
            v-for="preset in tempoPresets"
            :key="preset.label"
            @click="setTempoPreset(preset.bpm)"
            class="px-2 py-1 text-xs rounded"
            :class="{
              'bg-primary-100 text-primary-700': practiceStore.state.tempo === preset.bpm,
              'bg-gray-100 text-gray-600 hover:bg-gray-200': practiceStore.state.tempo !== preset.bpm
            }"
          >
            {{ preset.label }}
          </button>
        </div>
      </div>

      <!-- Practice Mode -->
      <div class="space-y-4">
        <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide">Mode</h3>
        
        <div class="space-y-2">
          <button
            v-for="mode in practiceModes"
            :key="mode.value"
            @click="setPracticeMode(mode.value)"
            class="w-full px-3 py-2 text-sm rounded-lg border transition-all"
            :class="{
              'border-primary-500 bg-primary-50 text-primary-700': practiceStore.state.practiceMode === mode.value,
              'border-gray-200 bg-white text-gray-700 hover:bg-gray-50': practiceStore.state.practiceMode !== mode.value
            }"
          >
            <div class="flex items-center space-x-2">
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path :d="mode.icon"/>
              </svg>
              <div class="text-left">
                <div class="font-medium">{{ mode.label }}</div>
                <div class="text-xs opacity-75">{{ mode.description }}</div>
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="flex items-center justify-between mt-6 pt-6 border-t border-gray-200">
      <div class="flex items-center space-x-3">
        <!-- Metronome Toggle -->
        <button
          @click="toggleMetronome"
          class="flex items-center space-x-2 px-3 py-2 rounded-lg border transition-all"
          :class="{
            'border-primary-500 bg-primary-50 text-primary-700': showMetronome,
            'border-gray-200 bg-white text-gray-700 hover:bg-gray-50': !showMetronome
          }"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <span class="text-sm">Metronome</span>
        </button>

        <!-- Loop Section -->
        <button
          @click="toggleLoop"
          class="flex items-center space-x-2 px-3 py-2 rounded-lg border transition-all"
          :class="{
            'border-primary-500 bg-primary-50 text-primary-700': loopEnabled,
            'border-gray-200 bg-white text-gray-700 hover:bg-gray-50': !loopEnabled
          }"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"/>
          </svg>
          <span class="text-sm">Loop</span>
        </button>
      </div>

      <!-- Session Actions -->
      <div class="flex items-center space-x-3">
        <button
          @click="restartSession"
          :disabled="!practiceStore.state.currentSong"
          class="btn-secondary disabled:opacity-50"
        >
          Restart
        </button>

        <button
          @click="endSession"
          :disabled="!practiceStore.state.isActive"
          class="btn-outline text-error-600 border-error-600 hover:bg-error-50 disabled:opacity-50"
        >
          End Session
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { usePracticeStore } from '@/stores/practice';
import type { PracticeState } from '@/stores/practice';

const practiceStore = usePracticeStore();

// Local state
const showMetronome = ref(false);
const loopEnabled = ref(false);

// Computed properties
const sessionStatusText = computed(() => {
  if (!practiceStore.state.isActive) return 'Ready to Practice';
  if (practiceStore.state.isPlaying) return 'Playing';
  if (practiceStore.state.isPaused) return 'Paused';
  return 'Active';
});

const canNavigate = computed(() => {
  return practiceStore.state.currentSong && !practiceStore.state.isPlaying;
});

const hasNextMeasure = computed(() => {
  if (!practiceStore.state.currentSong) return false;
  return practiceStore.state.currentMeasure < practiceStore.state.currentSong.tabs.length - 1;
});

// Constants
const tempoPresets = [
  { label: 'Slow', bpm: 80 },
  { label: 'Medium', bpm: 120 },
  { label: 'Fast', bpm: 160 },
];

const practiceModes = [
  {
    value: 'learn' as const,
    label: 'Learn',
    description: 'Step-by-step guidance',
    icon: 'M12 14l9-5-9-5-9 5 9 5z M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z',
  },
  {
    value: 'practice' as const,
    label: 'Practice',
    description: 'Free play with feedback',
    icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  {
    value: 'challenge' as const,
    label: 'Challenge',
    description: 'Timed accuracy test',
    icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  },
];

// Methods
const previousMeasure = (): void => {
  if (canNavigate.value && practiceStore.state.currentMeasure > 0) {
    practiceStore.jumpToMeasure(practiceStore.state.currentMeasure - 1);
  }
};

const nextMeasure = (): void => {
  if (canNavigate.value && hasNextMeasure.value) {
    practiceStore.jumpToMeasure(practiceStore.state.currentMeasure + 1);
  }
};

const decreaseTempo = (): void => {
  const newTempo = Math.max(60, practiceStore.state.tempo - 10);
  practiceStore.setTempo(newTempo);
};

const increaseTempo = (): void => {
  const newTempo = Math.min(200, practiceStore.state.tempo + 10);
  practiceStore.setTempo(newTempo);
};

const setTempoPreset = (bpm: number): void => {
  practiceStore.setTempo(bpm);
};

const setPracticeMode = (mode: PracticeState['practiceMode']): void => {
  practiceStore.state.practiceMode = mode;
};

const toggleMetronome = (): void => {
  showMetronome.value = !showMetronome.value;
};

const toggleLoop = (): void => {
  loopEnabled.value = !loopEnabled.value;
};

const restartSession = (): void => {
  if (practiceStore.state.currentSong) {
    practiceStore.jumpToMeasure(0);
    practiceStore.pausePractice();
  }
};

const endSession = (): void => {
  practiceStore.endPracticeSession();
};
</script>
