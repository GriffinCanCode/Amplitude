<template>
  <div
    :class="[
      'drag-area',
      areaClass,
      'absolute rounded-3xl border-4 border-dashed backdrop-blur-sm',
      {
        'active': isActive,
        'occupied': hasSound,
        'animating': dragAreaState.isAnimating
      }
    ]"
    :style="areaStyle"
    @dragover.prevent
    @dragenter="handleDragEnter"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <div class="drag-area-content relative z-10 w-full h-full flex items-center justify-center rounded-3xl border-2">
      <div v-if="!hasSound" class="drag-area-placeholder flex flex-col items-center justify-center text-center p-6 rounded-2xl">
        <div class="placeholder-icon text-6xl mb-4 font-light leading-none transition-all duration-300">+</div>
        <div class="placeholder-text text-base font-semibold tracking-wide uppercase">{{ placeholderText }}</div>
      </div>
      
      <SoundBlock
        v-if="currentSound"
        :sound="currentSound"
        :is-in-playground="true"
        :is-playing="isPlaying"
        @play="handleSoundPlay"
      />
    </div>
    
    <!-- Area label -->
    <div class="area-label absolute -bottom-12 left-1/2 transform -translate-x-1/2 text-sm font-bold uppercase tracking-wider px-4 py-2 rounded-full backdrop-blur-md border">{{ areaName }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import SoundBlock from '@/components/Nexus/SoundBlock.vue';
import { animate, createSpring } from 'animejs';

// Enhanced TypeScript interfaces for better type safety
interface SoundEnvelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

interface Position3D {
  x: number;
  y: number;
  z: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
}

interface BaseSound {
  readonly id: string;
  readonly name: string;
  readonly type: 'kick' | 'snare' | 'hihat' | 'bass';
  readonly frequency: number;
  readonly duration: number;
  readonly waveform: 'sine' | 'square' | 'sawtooth' | 'triangle';
  readonly envelope: SoundEnvelope;
  readonly color: string;
  position: Omit<Position3D, 'rotateX' | 'rotateY' | 'rotateZ'>;
}

// Animation and interaction state
interface DragAreaState {
  isActive: boolean;
  isAnimating: boolean;
  dragCounter: number;
  lastDropTime: number;
}

// Enhanced props interface
interface DragAreaProps {
  areaId: string;
  areaName: string;
  areaClass: string;
  position: Position3D;
  currentSound?: BaseSound | null;
  isPlaying?: boolean;
  enableAnimations?: boolean;
  dropCooldown?: number;
}

const props = withDefaults(defineProps<DragAreaProps>(), {
  currentSound: null,
  isPlaying: false,
  enableAnimations: true,
  dropCooldown: 300
});

// Enhanced emit interface
const emit = defineEmits<{
  soundDropped: [areaId: string, sound: BaseSound];
  soundRemoved: [areaId: string];
  soundPlay: [sound: BaseSound];
  dragEnter: [areaId: string];
  dragLeave: [areaId: string];
  animationComplete: [areaId: string, animationType: string];
}>();

// Enhanced reactive state management
const dragAreaState = ref<DragAreaState>({
  isActive: false,
  isAnimating: false,
  dragCounter: 0,
  lastDropTime: 0
});

// Computed properties for better performance
const isActive = computed(() => dragAreaState.value.isActive);
const dragCounter = computed(() => dragAreaState.value.dragCounter);

const hasSound = computed(() => !!props.currentSound);

const placeholderText = computed(() => {
  switch (props.areaClass) {
    case 'center': return 'Main Beat';
    case 'left': return 'Harmony';
    case 'right': return 'Melody';
    case 'top': return 'Lead';
    case 'bottom': return 'Bass';
    default: return 'Drop Sound Here';
  }
});

const areaStyle = computed(() => {
  const { x, y, z, rotateX = 0, rotateY = 0, rotateZ = 0 } = props.position;
  
  return {
    transform: `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`
  };
});

// Enhanced drag and drop handlers with better state management
const handleDragEnter = (event: DragEvent) => {
  event.preventDefault();
  
  dragAreaState.value.dragCounter++;
  dragAreaState.value.isActive = true;
  
  emit('dragEnter', props.areaId);
  
  if (!props.enableAnimations) return;
  
  dragAreaState.value.isAnimating = true;
  
  // Enhanced activation animation with multiple effects
  const element = event.currentTarget as Element;
  
  // Main scale and border animation
  animate(element, {
    scale: [1, 1.05],
    borderWidth: ['4px', '6px'],
    duration: 400,
    ease: createSpring({ stiffness: 100, damping: 12, mass: 1 })
  });
  
  // Glow effect animation
  animate(element, {
    filter: [
      'drop-shadow(0 0 0px currentColor)',
      'drop-shadow(0 0 20px currentColor)',
      'drop-shadow(0 0 10px currentColor)'
    ],
    duration: 600,
    ease: 'inOutSine'
  });
  
  // Breathing effect for sustained hover
  animate(element, {
    opacity: [0.8, 1, 0.8],
    duration: 2000,
    loop: true,
    ease: 'inOutSine'
  });
};

const handleDragLeave = (event: DragEvent) => {
  event.preventDefault();
  
  dragAreaState.value.dragCounter--;
  
  if (dragAreaState.value.dragCounter <= 0) {
    dragAreaState.value.isActive = false;
    dragAreaState.value.dragCounter = 0;
    
    emit('dragLeave', props.areaId);
    
    if (!props.enableAnimations) return;
    
    const element = event.currentTarget as Element;
    
    // Enhanced deactivation animation
    animate(element, {
      scale: [1.05, 1],
      borderWidth: ['6px', '4px'],
      filter: 'drop-shadow(0 0 0px currentColor)',
      opacity: 1,
      duration: 300,
      ease: createSpring({ stiffness: 120, damping: 14, mass: 1 }),
      onComplete: () => {
        dragAreaState.value.isAnimating = false;
        emit('animationComplete', props.areaId, 'dragLeave');
      }
    });
  }
};

const handleDrop = (event: DragEvent) => {
  event.preventDefault();
  
  const currentTime = Date.now();
  
  // Check cooldown to prevent rapid drops
  if (currentTime - dragAreaState.value.lastDropTime < props.dropCooldown) {
    return;
  }
  
  dragAreaState.value.isActive = false;
  dragAreaState.value.dragCounter = 0;
  dragAreaState.value.lastDropTime = currentTime;
  
  try {
    const soundData = event.dataTransfer?.getData('application/json');
    if (soundData) {
      const sound: BaseSound = JSON.parse(soundData);
      emit('soundDropped', props.areaId, sound);
      
      if (!props.enableAnimations) return;
      
      dragAreaState.value.isAnimating = true;
      
      // Enhanced success animation with spring physics
      animate(event.currentTarget as Element, {
        scale: [1.05, 1.25, 0.9, 1.1, 1],
        rotateZ: [0, 8, -3, 2, 0],
        filter: [
          'drop-shadow(0 0 0px currentColor)',
          'drop-shadow(0 0 30px currentColor)',
          'drop-shadow(0 0 10px currentColor)',
          'drop-shadow(0 0 5px currentColor)',
          'drop-shadow(0 0 0px currentColor)'
        ],
        duration: 1000,
        ease: createSpring({ stiffness: 80, damping: 12, mass: 1 }),
        onComplete: () => {
          dragAreaState.value.isAnimating = false;
          emit('animationComplete', props.areaId, 'drop');
        }
      });
      
      // Add enhanced particle burst effect
      createSuccessParticles(event.currentTarget as Element, sound);
    }
  } catch (error) {
    console.error('Error handling sound drop:', error);
  }
};

const handleSoundPlay = (sound: BaseSound) => {
  emit('soundPlay', sound);
};

// Enhanced particle system for success effects
const createSuccessParticles = (element: Element, sound?: BaseSound) => {
  const rect = element.getBoundingClientRect();
  const particleCount = 16;
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  
  // Create different types of particles for variety
  const particleTypes = ['circle', 'star', 'diamond'];
  
  for (let i = 0; i < particleCount; i++) {
    const particle = document.createElement('div');
    const particleType = particleTypes[i % particleTypes.length];
    
    particle.className = `success-particle particle-${particleType}`;
    
    // Enhanced particle styling
    const size = 4 + Math.random() * 8;
    const color = sound?.color || props.currentSound?.color || '#fff';
    
    particle.style.cssText = `
      position: fixed;
      width: ${size}px;
      height: ${size}px;
      background: ${color};
      border-radius: ${particleType === 'circle' ? '50%' : particleType === 'diamond' ? '0' : '20%'};
      pointer-events: none;
      z-index: 1000;
      left: ${centerX}px;
      top: ${centerY}px;
      box-shadow: 0 0 ${size * 2}px ${color};
      ${particleType === 'diamond' ? 'transform: rotate(45deg);' : ''}
      ${particleType === 'star' ? `
        clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
      ` : ''}
    `;
    
    document.body.appendChild(particle);
    
    // Enhanced particle animation with varied trajectories
    const angle = (i / particleCount) * Math.PI * 2 + (Math.random() * 0.5 - 0.25);
    const distance = 60 + Math.random() * 80;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - Math.random() * 30; // Slight upward bias
    
    // Different animation patterns for different particle types
    const animationDuration = 800 + Math.random() * 400;
    
    animate(particle, {
      translateX: x,
      translateY: y,
      scale: [0, 1.2, 0],
      opacity: [0, 1, 0],
      rotate: particleType === 'star' ? [0, 360] : [0, 180],
      duration: animationDuration,
      ease: createSpring({ stiffness: 60, damping: 8, mass: 1 }),
      onComplete: () => {
        if (document.body.contains(particle)) {
          document.body.removeChild(particle);
        }
      }
    });
  }
  
  // Add sound wave ripple effect
  createSoundWaveRipple(element, sound);
};

// Additional visual effect for sound waves
const createSoundWaveRipple = (element: Element, sound?: BaseSound) => {
  const rect = element.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  
  const rippleCount = 3;
  const color = sound?.color || props.currentSound?.color || '#fff';
  
  for (let i = 0; i < rippleCount; i++) {
    const ripple = document.createElement('div');
    ripple.className = 'sound-wave-ripple';
    
    ripple.style.cssText = `
      position: fixed;
      width: 20px;
      height: 20px;
      border: 2px solid ${color};
      border-radius: 50%;
      pointer-events: none;
      z-index: 999;
      left: ${centerX - 10}px;
      top: ${centerY - 10}px;
      opacity: 0.8;
    `;
    
    document.body.appendChild(ripple);
    
    animate(ripple, {
      scale: [0, 6],
      opacity: [0.8, 0],
      duration: 1200,
      delay: i * 200,
      ease: 'outQuart',
      onComplete: () => {
        if (document.body.contains(ripple)) {
          document.body.removeChild(ripple);
        }
      }
    });
  }
};
</script>


