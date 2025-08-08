<template>
  <div class="audio-engine">
    <!-- This component handles audio synthesis and playback -->
    <div v-if="isLoading" class="loading-indicator">
      <div class="flex items-center gap-2">
        <div class="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
        <span>Initializing Audio Engine...</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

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

const emit = defineEmits<{
  engineReady: [];
  engineError: [error: string];
}>();

// Audio context and nodes
let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
const isLoading = ref(true);

// Initialize Web Audio API
const initAudioEngine = async () => {
  try {
    // Create audio context
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Create master gain node
    masterGain = audioContext.createGain();
    masterGain.connect(audioContext.destination);
    masterGain.gain.value = 0.7; // Master volume
    
    // Resume context if suspended (required by browser policies)
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }
    
    isLoading.value = false;
    emit('engineReady');
    
    console.log('Audio Engine initialized successfully');
  } catch (error) {
    console.error('Failed to initialize Audio Engine:', error);
    emit('engineError', 'Failed to initialize audio system');
    isLoading.value = false;
  }
};

// Resume audio context after user interaction (required by browsers)
const resumeAudioContext = async () => {
  if (audioContext && audioContext.state === 'suspended') {
    await audioContext.resume();
    console.log('Audio context resumed after user interaction');
  }
};

// Synthesize and play a sound
const playSound = async (sound: BaseSound): Promise<void> => {
  if (!audioContext || !masterGain) {
    console.warn('Audio engine not initialized');
    return;
  }

  try {
    const now = audioContext.currentTime;
    const { frequency, duration, waveform, envelope } = sound;
    
    // Create oscillator
    const oscillator = audioContext.createOscillator();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, now);
    
    // Create gain node for envelope
    const gainNode = audioContext.createGain();
    
    // Create filter for sound shaping
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(frequency * 2, now);
    
    // Connect nodes
    oscillator.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(masterGain);
    
    // Apply ADSR envelope
    const { attack, decay, sustain, release } = envelope;
    const sustainTime = duration - attack - decay - release;
    
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(1, now + attack);
    gainNode.gain.linearRampToValueAtTime(sustain, now + attack + decay);
    gainNode.gain.setValueAtTime(sustain, now + attack + decay + sustainTime);
    gainNode.gain.linearRampToValueAtTime(0, now + duration);
    
    // Add sound-specific modifications
    switch (sound.type) {
      case 'kick':
        // Add punch to kick with frequency sweep
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.5, now + 0.1);
        filter.frequency.setValueAtTime(frequency * 4, now);
        filter.frequency.exponentialRampToValueAtTime(frequency, now + 0.2);
        break;
        
      case 'snare':
        // Add noise for snare
        const noiseBuffer = createNoiseBuffer(audioContext, duration);
        const noiseSource = audioContext.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        
        const noiseGain = audioContext.createGain();
        noiseGain.gain.setValueAtTime(0.3, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + duration);
        
        noiseSource.connect(noiseGain);
        noiseGain.connect(filter);
        noiseSource.start(now);
        noiseSource.stop(now + duration);
        break;
        
      case 'hihat':
        // High-pass filter for hihat
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(frequency * 0.5, now);
        
        // Add some noise
        const hihatNoise = createNoiseBuffer(audioContext, duration);
        const hihatSource = audioContext.createBufferSource();
        hihatSource.buffer = hihatNoise;
        
        const hihatGain = audioContext.createGain();
        hihatGain.gain.setValueAtTime(0.2, now);
        hihatGain.gain.exponentialRampToValueAtTime(0.01, now + duration);
        
        hihatSource.connect(hihatGain);
        hihatGain.connect(masterGain);
        hihatSource.start(now);
        hihatSource.stop(now + duration);
        break;
        
      case 'bass':
        // Add sub-harmonics for bass
        const subOsc = audioContext.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(frequency * 0.5, now);
        
        const subGain = audioContext.createGain();
        subGain.gain.setValueAtTime(0, now);
        subGain.gain.linearRampToValueAtTime(0.3, now + attack);
        subGain.gain.linearRampToValueAtTime(0.1, now + attack + decay);
        subGain.gain.setValueAtTime(0.1, now + attack + decay + sustainTime);
        subGain.gain.linearRampToValueAtTime(0, now + duration);
        
        subOsc.connect(subGain);
        subGain.connect(masterGain);
        subOsc.start(now);
        subOsc.stop(now + duration);
        break;
    }
    
    // Start and stop oscillator
    oscillator.start(now);
    oscillator.stop(now + duration);
    
  } catch (error) {
    console.error('Error playing sound:', error);
  }
};

// Create noise buffer for percussion sounds
const createNoiseBuffer = (context: AudioContext, duration: number): AudioBuffer => {
  const sampleRate = context.sampleRate;
  const bufferSize = sampleRate * duration;
  const buffer = context.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);
  
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  
  return buffer;
};

// Set master volume
const setMasterVolume = (volume: number) => {
  if (masterGain) {
    masterGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), audioContext!.currentTime);
  }
};

// Cleanup
const cleanup = () => {
  if (audioContext && audioContext.state !== 'closed') {
    audioContext.close();
  }
  audioContext = null;
  masterGain = null;
};

// Expose methods to parent component
defineExpose({
  playSound,
  setMasterVolume,
  isReady: () => !isLoading.value && !!audioContext && audioContext.state !== 'suspended',
  resumeContext: resumeAudioContext
});

// Lifecycle
onMounted(() => {
  // Add a small delay to ensure DOM is fully ready
  setTimeout(() => {
    initAudioEngine();
  }, 100);
});

onUnmounted(() => {
  cleanup();
});

// Handle visibility change to pause/resume audio context
document.addEventListener('visibilitychange', () => {
  if (audioContext) {
    if (document.hidden && audioContext.state === 'running') {
      audioContext.suspend();
    } else if (!document.hidden && audioContext.state === 'suspended') {
      audioContext.resume();
    }
  }
});
</script>

<style scoped>
.audio-engine {
  @apply hidden; /* This component is invisible */
}

.loading-indicator {
  @apply fixed bottom-4 right-4 bg-black/50 text-white px-4 py-2 rounded-lg;
  @apply backdrop-blur-sm border border-white/20 text-sm;
}
</style>
