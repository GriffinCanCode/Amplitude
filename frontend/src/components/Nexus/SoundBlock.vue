<template>
  <div
    ref="soundBlockRef"
    :class="[
      'sound-block',
      soundTypeClass,
      'absolute cursor-grab select-none',
      'w-36 h-36',
      { 
        'dragging cursor-grabbing z-50': isDragging,
        'active': isPlaying,
        'animate-float': !isDragging && !isInPlayground,
        'animating': animationState.isAnimating
      }
    ]"
    :style="blockStyle"
    :data-sound-id="sound.id"
    draggable="true"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @mousedown="startDrag"
    @touchstart="startDrag"
    @animationend="handleAnimationEnd"
  >
    <div class="sound-block-content relative z-10 w-full h-full rounded-2xl flex flex-col items-center justify-center text-white font-bold text-sm text-center p-4 border-2 backdrop-blur-sm">
      <div class="sound-block-icon text-4xl mb-3 leading-none">
        {{ iconComponent }}
      </div>
      <div class="sound-block-name text-sm font-bold opacity-95 leading-tight tracking-wide uppercase">{{ sound.name }}</div>
    </div>
    
    <!-- Audio visualization particles when playing -->
    <div v-if="isPlaying" class="absolute inset-0 pointer-events-none">
      <div
        v-for="particle in particles"
        :key="particle.id"
        class="particle absolute w-3 h-3 rounded-full pointer-events-none"
        :style="particle.style"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import { animate, createSpring } from 'animejs';

// Enhanced TypeScript interfaces with better type safety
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
  position: Position3D;
}

interface VisualParticle {
  readonly id: number;
  readonly style: Readonly<Record<string, string>>;
  readonly createdAt: number;
}

// Animation state interface
interface AnimationState {
  isAnimating: boolean;
  currentAnimation?: string;
  intensity: number;
}

// Enhanced props with better defaults and validation
interface SoundBlockProps {
  sound: BaseSound;
  isDragging?: boolean;
  isPlaying?: boolean;
  isInPlayground?: boolean;
  position?: Position3D;
  animationIntensity?: number;
  enableParticles?: boolean;
}

const props = withDefaults(defineProps<SoundBlockProps>(), {
  isDragging: false,
  isPlaying: false,
  isInPlayground: false,
  animationIntensity: 1.0,
  enableParticles: true
});

// Enhanced emit interface with better type safety
const emit = defineEmits<{
  dragStart: [sound: BaseSound, event: MouseEvent | TouchEvent | DragEvent];
  dragEnd: [sound: BaseSound];
  play: [sound: BaseSound];
  animationComplete: [sound: BaseSound, animationType: string];
}>();

// Reactive state management
const particles = ref<VisualParticle[]>([]);
const soundBlockRef = ref<HTMLElement>();
const animationState = ref<AnimationState>({
  isAnimating: false,
  intensity: props.animationIntensity
});

let particleId = 0;
let activeAnimations = new Set<string>();

// Enhanced icon system with better visual representation
const SOUND_ICONS = {
  kick: '🥁',
  snare: '🪘', 
  hihat: '✨',
  bass: '🎸'
} as const;

const SOUND_COLORS = {
  kick: '--sound-block-kick',
  snare: '--sound-block-snare',
  hihat: '--sound-block-hihat', 
  bass: '--sound-block-bass'
} as const;

// Computed properties with better performance
const iconComponent = computed(() => SOUND_ICONS[props.sound.type] || '🎵');

const soundTypeClass = computed(() => props.sound.type);

const cssColorVariable = computed(() => SOUND_COLORS[props.sound.type]);

// Dynamic styling based on position and state
const blockStyle = computed(() => {
  const base: Record<string, string> = {
    background: props.sound.color,
    color: 'white'
  };

  if (props.position) {
    // Convert to screen coordinates with proper centering (for positioned blocks)
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    const screenX = centerX + props.position.x;
    const screenY = centerY + props.position.y;
    
    console.log(`🎵 Positioning ${props.sound.name}:`, {
      centerX, centerY,
      posX: props.position.x, posY: props.position.y,
      screenX, screenY
    });
    
    base.transform = `translate3d(${screenX}px, ${screenY}px, ${props.position.z}px)`;
    base.position = 'absolute';
    base.left = '0';
    base.top = '0';
  } else {
    // For floating blocks in container, use relative positioning
    base.position = 'relative';
  }

  return base;
});

// Drag handling
const startDrag = (event: MouseEvent | TouchEvent) => {
  console.log('🎵 Mouse/touch event triggered for:', props.sound.name);
  if (event.type === 'mousedown' && (event as MouseEvent).button !== 0) return;
  
  event.preventDefault();
  emit('dragStart', props.sound, event);
  
  // Play sound on drag start
  emit('play', props.sound);
};

const handleDragStart = (event: DragEvent) => {
  console.log('🎵 Drag started for:', props.sound.name);
  
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/json', JSON.stringify(props.sound));
    event.dataTransfer.effectAllowed = 'move';
    
    // Create a custom drag image
    const dragImage = event.target as HTMLElement;
    if (dragImage) {
      event.dataTransfer.setDragImage(dragImage, dragImage.offsetWidth / 2, dragImage.offsetHeight / 2);
    }
  }
  
  // Set dragging state
  emit('dragStart', props.sound, event);
};

const handleDragEnd = (event: DragEvent) => {
  emit('dragEnd', props.sound);
  cleanupAnimations();
};

const handleAnimationEnd = (event: AnimationEvent) => {
  if (event.target === soundBlockRef.value) {
    animationState.value.isAnimating = false;
    emit('animationComplete', props.sound, event.animationName);
  }
};

// Enhanced particle system with better performance and visuals
const createParticles = () => {
  if (!props.isPlaying || !props.enableParticles) return;
  
  animationState.value.isAnimating = true;
  
  const particleCount = Math.floor(8 * props.animationIntensity);
  const newParticles: VisualParticle[] = [];
  const currentTime = Date.now();
  
  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2;
    const distance = 20 + Math.random() * 30;
    const x = 50 + Math.cos(angle) * distance;
    const y = 50 + Math.sin(angle) * distance;
    
    const particle: VisualParticle = {
      id: particleId++,
      createdAt: currentTime,
      style: {
        left: `${x}%`,
        top: `${y}%`,
        animationDelay: `${Math.random() * 0.3}s`,
        backgroundColor: props.sound.color,
        animationDuration: `${1.5 + Math.random() * 0.5}s`,
        transform: `scale(${0.8 + Math.random() * 0.4})`,
        opacity: `${0.7 + Math.random() * 0.3}`
      }
    };
    newParticles.push(particle);
  }
  
  particles.value = newParticles;
  
  // Clear particles after animation with cleanup
  setTimeout(() => {
    particles.value = particles.value.filter(p => p.createdAt !== currentTime);
    if (particles.value.length === 0) {
      animationState.value.isAnimating = false;
    }
  }, 2500);
};

// Enhanced animation cleanup
const cleanupAnimations = () => {
  activeAnimations.forEach(animationId => {
    // Cancel any running animations
    try {
      cancelAnimationFrame(parseInt(animationId));
    } catch (e) {
      // Animation already completed
    }
  });
  activeAnimations.clear();
};

// Watch for playing state changes
watch(() => props.isPlaying, (isPlaying) => {
  if (isPlaying && soundBlockRef.value) {
    createParticles();
    
    const blockElement = soundBlockRef.value;
    const contentElement = blockElement.querySelector('.sound-block-content');
    
    // Create simple but effective animation sequence
    animate(blockElement, {
      scale: [1, 1.3, 0.9, 1.1, 1],
      rotateZ: [0, 10, -5, 2, 0],
      duration: 800,
      ease: 'outBounce'
    });
    
    // Add pulsing glow effect using Spring animation
    if (contentElement) {
      animate(contentElement, {
        filter: ['drop-shadow(0 0 5px currentColor)', 'drop-shadow(0 0 20px currentColor)', 'drop-shadow(0 0 5px currentColor)'],
        duration: props.sound.duration * 1000,
        ease: createSpring({ stiffness: 80, damping: 10, mass: 1 })
      });
    }
  }
});

// Component lifecycle - no special setup needed since we use template refs

onUnmounted(() => {
  // Enhanced cleanup
  cleanupAnimations();
  particles.value = [];
  animationState.value.isAnimating = false;
});
</script>


