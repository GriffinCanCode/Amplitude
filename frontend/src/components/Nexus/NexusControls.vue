<template>
  <div class="nexus-controls absolute top-4 left-4 right-4 z-10 backdrop-blur-sm rounded-xl border p-4 flex items-center justify-between">
    <!-- Left side controls -->
    <div class="control-group flex items-center gap-3">
      <button 
        class="control-button primary px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 cursor-pointer"
        @click="toggleAutoRotate"
      >
        {{ isAutoRotating ? '⏹️ Stop Rotation' : '🔄 Auto Rotate' }}
      </button>
      
      <button 
        class="control-button px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        @click="playComposition"
        :disabled="!hasComposition"
      >
        ▶️ Play All
      </button>
      
      <button 
        class="control-button danger px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        @click="clearComposition"
        :disabled="!hasComposition"
      >
        🗑️ Clear
      </button>
    </div>
    
    <!-- Center info -->
    <div class="composition-info text-center text-white">
      <div class="info-text text-sm font-medium mb-1">
        {{ compositionStatus }}
      </div>
      <div class="sound-count text-xs opacity-80">
        {{ activeSounds }}/5 Areas
      </div>
    </div>
    
    <!-- Right side controls -->
    <div class="control-group flex items-center gap-3">
      <div class="volume-control flex items-center gap-2 text-white text-sm">
        <span class="volume-label font-medium">🔊 Volume</span>
        <input
          type="range"
          min="0"
          max="100"
          :value="masterVolume"
          @input="updateVolume"
          class="volume-slider w-24 h-2 rounded-full appearance-none cursor-pointer"
        />
        <span class="volume-value font-mono text-xs opacity-80 min-w-[3ch]">{{ masterVolume }}%</span>
      </div>
      
      <button 
        class="control-button px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        @click="saveComposition"
        :disabled="!hasComposition"
      >
        💾 Save
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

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

const props = defineProps<{
  composition: Record<string, BaseSound | null>;
  isAutoRotating?: boolean;
}>();

const emit = defineEmits<{
  toggleAutoRotate: [];
  playComposition: [];
  clearComposition: [];
  saveComposition: [];
  volumeChange: [volume: number];
}>();

const masterVolume = ref(70);

// Computed properties
const hasComposition = computed(() => {
  return Object.values(props.composition).some(sound => sound !== null);
});

const activeSounds = computed(() => {
  return Object.values(props.composition).filter(sound => sound !== null).length;
});

const compositionStatus = computed(() => {
  if (!hasComposition.value) {
    return 'Drag sounds to create a composition';
  }
  
  const sounds = Object.values(props.composition).filter(Boolean);
  const types = sounds.map(sound => sound!.type);
  
  if (types.length === 1) {
    return `Single ${types[0]} sound`;
  } else if (types.length <= 3) {
    return `${types.join(', ')} composition`;
  } else {
    return `Complex composition (${types.length} sounds)`;
  }
});

// Event handlers
const toggleAutoRotate = () => {
  emit('toggleAutoRotate');
};

const playComposition = () => {
  if (hasComposition.value) {
    emit('playComposition');
  }
};

const clearComposition = () => {
  if (hasComposition.value && confirm('Clear all sounds from the composition?')) {
    emit('clearComposition');
  }
};

const saveComposition = () => {
  if (hasComposition.value) {
    emit('saveComposition');
  }
};

const updateVolume = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const volume = parseInt(target.value);
  masterVolume.value = volume;
  emit('volumeChange', volume / 100);
};
</script>


