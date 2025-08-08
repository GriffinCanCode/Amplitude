<template>
  <div class="nexus-container w-full h-screen overflow-hidden relative">
    <!-- Audio Status Indicator -->
    <div class="fixed top-4 right-4 z-[9999] max-w-xs">
      <!-- Audio Engine Status -->
      <div v-if="!audioEngineRef?.isReady()" class="bg-amber-600 text-white p-3 rounded-lg text-sm border-2 border-white mb-2">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 bg-white rounded-full animate-pulse"></div>
          <span>🎵 Audio Engine Initializing...</span>
        </div>
        <div class="text-xs mt-1 opacity-75">Click any sound block to activate audio</div>
      </div>
      
      <!-- Debug info - can be removed later -->
      <div class="bg-black/70 text-white p-3 rounded text-xs border border-white/20">
        <div>🔍 DEBUG</div>
        <div>Loading: {{ isLoading }}</div>
        <div>Sounds: {{ baseSounds.length }}</div>
        <div>Audio Ready: {{ audioEngineRef?.isReady() || false }}</div>
      </div>
    </div>
    
    <!-- Loading State -->
    <div v-if="isLoading" class="nexus-loading">
      <div class="loading-spinner"></div>
      <div class="text-white text-lg font-semibold mt-4">
        Loading Nexus Sound Machine...
      </div>
    </div>
    
    <!-- Error State -->
    <div v-else-if="error" class="nexus-error">
      <div class="text-4xl mb-6">⚠️</div>
      <div class="text-2xl font-bold mb-4">Audio Engine Error</div>
      <div class="text-base opacity-90 mb-6 max-w-md text-center">{{ error }}</div>
      <button 
        class="control-button primary"
        @click="retryInitialization"
      >
        🔄 Retry Connection
      </button>
    </div>
    
    <!-- Main Interface -->
    <div v-else>
      <!-- Remove this debug panel when ready -->
      <!-- <div class="absolute inset-0 flex items-center justify-center z-10">
        <div class="bg-white/10 backdrop-blur-md rounded-lg p-8 text-white text-center border border-white/20">
          <h1 class="text-4xl font-bold mb-4 text-green-400">✅ Nexus Sound Machine</h1>
          <p class="text-xl mb-2">🎵 Sounds loaded: {{ baseSounds.length }}</p>
          <p class="text-sm opacity-75">Components should render below...</p>
        </div>
      </div> -->
      
      <!-- Controls -->
      <NexusControls
        :composition="composition"
        :is-auto-rotating="isAutoRotating"
        @toggle-auto-rotate="toggleAutoRotate"
        @play-composition="playComposition"
        @clear-composition="clearComposition"
        @save-composition="saveComposition"
        @volume-change="updateMasterVolume"
      />
      
      <!-- 3D Sound Playground -->
      <SoundPlayground
        :sounds="baseSounds"
        :is-auto-rotating="isAutoRotating"
        @sound-play="playSound"
        @composition-change="updateComposition"
      />
      
      <!-- Audio Engine -->
      <AudioEngine
        ref="audioEngineRef"
        @engine-ready="handleEngineReady"
        @engine-error="handleEngineError"
      />
      
      <!-- Instructions (shown when no sounds are placed) -->
      <div v-if="!hasComposition && showInstructions" class="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20 backdrop-blur-sm">
        <div class="bg-black/50 backdrop-blur-sm rounded-2xl p-8 border border-white/20 text-center max-w-md mx-4 pointer-events-auto">
          <h2 class="text-3xl font-bold text-white mb-6">
            Welcome to Nexus Sound Machine
          </h2>
          <div class="text-white/90 space-y-3 mb-8 text-left">
            <div class="flex items-center gap-3">
              <span class="text-2xl">🎵</span>
              <span>Drag sound blocks into the 3D areas</span>
            </div>
            <div class="flex items-center gap-3">
              <span class="text-2xl">🎛️</span>
              <span>Create unique compositions by mixing sounds</span>
            </div>
            <div class="flex items-center gap-3">
              <span class="text-2xl">🎪</span>
              <span>Watch your music come to life in 3D space</span>
            </div>
            <div class="flex items-center gap-3">
              <span class="text-2xl">🎮</span>
              <span>Use controls to play, save, and manipulate</span>
            </div>
          </div>
          <button 
            @click="showInstructions = false"
            class="control-button primary text-lg py-4 px-8 rounded-full"
          >
            🚀 Start Creating
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import NexusControls from '@/components/Nexus/NexusControls.vue';
import SoundPlayground from '@/components/Nexus/SoundPlayground.vue';
import AudioEngine from '@/components/Nexus/AudioEngine.vue';
import { useLogging } from '@/composables/useLogging';
import { animate, stagger } from 'animejs';

interface BaseSound {
  id: string;
  name: string;
  type: 'kick' | 'snare' | 'hihat' | 'bass';
  frequency: number;
  duration: number;
  waveform: 'sine' | 'square' | 'sawtooth' | 'triangle';
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
  color: string;
  position: {
    x: number;
    y: number;
    z: number;
  };
}

const router = useRouter();
const logger = useLogging();

// Refs
const audioEngineRef = ref<InstanceType<typeof AudioEngine>>();

// State
const isLoading = ref(true);
const error = ref<string | null>(null);
const baseSounds = ref<BaseSound[]>([]);
const composition = ref<Record<string, BaseSound | null>>({});
const isAutoRotating = ref(false);
const showInstructions = ref(true);

// Computed
const hasComposition = computed(() => {
  return Object.values(composition.value).some(sound => sound !== null);
});

// Load base sounds from API (with fallback to mock data)
const loadBaseSounds = async () => {
  try {
    const response = await fetch('/api/nexus/sounds');
    const data = await response.json();
    
    if (data.success) {
      baseSounds.value = data.data.sounds;
      logger.info('Loaded base sounds for Nexus', { 
        count: baseSounds.value.length,
        types: baseSounds.value.map(s => s.type)
      });
      
      // Set loading to false once sounds are loaded, don't wait for audio engine
      isLoading.value = false;
    } else {
      throw new Error(data.error || 'Failed to load sounds');
    }
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    logger.warn('API failed, using mock data', { error: errorMessage });
    
    // Use mock data for development
    baseSounds.value = [
      {
        id: 'kick-1',
        name: 'Kick',
        type: 'kick',
        frequency: 60,
        duration: 0.5,
        waveform: 'sine',
        envelope: { attack: 0.01, decay: 0.1, sustain: 0.3, release: 0.2 },
        color: '#ff6b6b',
        position: { x: 0, y: 0, z: 0 }
      },
      {
        id: 'snare-1',
        name: 'Snare',
        type: 'snare',
        frequency: 200,
        duration: 0.3,
        waveform: 'square',
        envelope: { attack: 0.01, decay: 0.05, sustain: 0.2, release: 0.1 },
        color: '#4ecdc4',
        position: { x: 0, y: 0, z: 0 }
      },
      {
        id: 'hihat-1',
        name: 'Hi-Hat',
        type: 'hihat',
        frequency: 8000,
        duration: 0.1,
        waveform: 'sawtooth',
        envelope: { attack: 0.01, decay: 0.02, sustain: 0.1, release: 0.05 },
        color: '#45b7d1',
        position: { x: 0, y: 0, z: 0 }
      },
      {
        id: 'bass-1',
        name: 'Bass',
        type: 'bass',
        frequency: 80,
        duration: 0.8,
        waveform: 'triangle',
        envelope: { attack: 0.02, decay: 0.2, sustain: 0.5, release: 0.3 },
        color: '#f7b731',
        position: { x: 0, y: 0, z: 0 }
      }
    ];
    
    logger.info('Using mock sounds for development', { 
      count: baseSounds.value.length,
      types: baseSounds.value.map(s => s.type)
    });
    
    isLoading.value = false;
  }
};

// Audio engine handlers
const handleEngineReady = () => {
  logger.info('Nexus Audio Engine ready');
  // Don't set isLoading here anymore, we do it after sounds load
};

const handleEngineError = (errorMessage: string) => {
  // Don't set error here, just log it - audio engine is optional for basic rendering
  logger.warn('Nexus Audio Engine error (non-critical)', { error: errorMessage });
};

const retryInitialization = async () => {
  error.value = null;
  isLoading.value = true;
  
  // Retry loading sounds
  await loadBaseSounds();
  
  // Audio engine will retry automatically when component re-renders
};

// Sound playback
const playSound = async (sound: BaseSound) => {
  if (audioEngineRef.value?.isReady()) {
    await audioEngineRef.value.playSound(sound);
    logger.debug('Playing sound', { soundId: sound.id, type: sound.type });
  } else {
    // Try to resume audio context first (user interaction required)
    if (audioEngineRef.value?.resumeContext) {
      await audioEngineRef.value.resumeContext();
      // Check again after resume
      if (audioEngineRef.value?.isReady()) {
        await audioEngineRef.value.playSound(sound);
        logger.debug('Playing sound after context resume', { soundId: sound.id, type: sound.type });
        return;
      }
    }
    logger.warn('Audio engine not ready for sound playback');
  }
};

// Composition management
const updateComposition = (newComposition: Record<string, BaseSound | null>) => {
  composition.value = { ...newComposition };
  logger.debug('Composition updated', { 
    activeSounds: Object.values(newComposition).filter(Boolean).length 
  });
};

const playComposition = async () => {
  const sounds = Object.values(composition.value).filter(Boolean) as BaseSound[];
  
  logger.info('Playing composition', { soundCount: sounds.length });
  
  // Play all sounds with slight delays for rhythm
  for (let i = 0; i < sounds.length; i++) {
    setTimeout(() => {
      playSound(sounds[i]);
    }, i * 200); // 200ms delay between each sound
  }
};

const clearComposition = () => {
  composition.value = {
    center: null,
    left: null,
    right: null,
    top: null,
    bottom: null
  };
  logger.info('Composition cleared');
};

const saveComposition = async () => {
  const sounds = Object.values(composition.value).filter(Boolean) as BaseSound[];
  
  if (sounds.length === 0) return;
  
  try {
    const compositionData = {
      name: `Nexus Composition ${new Date().toLocaleTimeString()}`,
      blocks: sounds.map(sound => ({
        id: sound.id,
        type: sound.type,
        name: sound.name
      })),
      arrangement: composition.value
    };
    
    const response = await fetch('/api/nexus/compositions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(compositionData)
    });
    
    const data = await response.json();
    
    if (data.success) {
      logger.info('Composition saved', { compositionId: data.data.compositionId });
      // Could show success notification here
    } else {
      throw new Error(data.error || 'Failed to save composition');
    }
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    logger.error('Failed to save composition', { error: errorMessage });
    // Could show error notification here
  }
};

// Controls
const toggleAutoRotate = () => {
  isAutoRotating.value = !isAutoRotating.value;
  logger.debug('Auto-rotation toggled', { enabled: isAutoRotating.value });
};

const updateMasterVolume = (volume: number) => {
  if (audioEngineRef.value) {
    audioEngineRef.value.setMasterVolume(volume);
    logger.debug('Master volume updated', { volume });
  }
};

// Lifecycle
onMounted(async () => {
  logger.info('Nexus Sound Machine initializing');
  await loadBaseSounds();
  setupScrollAnimations();
});

// Setup initial animations
const setupScrollAnimations = () => {
  // Animate sound blocks with stagger on initial load
  setTimeout(() => {
    const soundBlocks = document.querySelectorAll('.sound-block');
    if (soundBlocks.length > 0) {
      animate(soundBlocks, {
        scale: [0, 1],
        rotateY: [180, 0],
        opacity: [0, 1],
        duration: 800,
        delay: stagger(150, {from: 'center'}),
        ease: 'out(3)'
      });
    }
  }, 500);
};

// Handle browser back/forward
window.addEventListener('beforeunload', () => {
  logger.info('Nexus Sound Machine closing');
});
</script>


