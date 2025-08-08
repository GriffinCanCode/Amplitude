<template>
  <div 
    ref="playgroundRef"
    :class="[
      'nexus-playground',
      'absolute inset-0 w-full h-full',
      { 'rotating': isAutoRotating }
    ]"
    @mousemove="handleMouseMove"
    @mouseleave="handleMouseLeave"
  >
    <!-- Three.js Canvas -->
    <canvas
      ref="canvasRef"
      class="absolute inset-0 w-full h-full pointer-events-none"
    />
    
    <!-- Drag Areas -->
    <DragArea
      v-for="area in dragAreas"
      :key="area.id"
      :area-id="area.id"
      :area-name="area.name"
      :area-class="area.class"
      :position="area.position"
      :current-sound="area.currentSound"
      :is-playing="playingAreas.includes(area.id)"
      @sound-dropped="handleSoundDropped"
      @sound-removed="handleSoundRemoved"
      @sound-play="handleSoundPlay"
    />
    
    <!-- Floating Sound Blocks (not in areas) -->
    <div class="floating-sounds-container absolute top-8 left-8 flex gap-6 z-20 p-4 bg-black/20 backdrop-blur-sm rounded-2xl border border-white/20">
      <div v-if="floatingSounds.length === 0" class="text-white/60 text-sm">
        No available sounds
      </div>
      <SoundBlock
        v-for="sound in floatingSounds"
        :key="sound.id"
        :sound="sound"
        :is-playing="playingSounds.includes(sound.id)"
        @drag-start="handleDragStart"
        @play="handleSoundPlay"
      />
    </div>
    
    <!-- Audio Visualizer -->
    <div class="audio-visualizer absolute bottom-4 left-4 right-4 h-16 backdrop-blur-sm rounded-xl border">
      <div class="visualizer-bars flex items-end justify-center h-full px-4 gap-1">
        <div
          v-for="(height, index) in visualizerBars"
          :key="index"
          class="visualizer-bar w-1 min-h-0.5 rounded-t-sm"
          :style="{ height: `${height}%` }"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, reactive, computed, watch } from 'vue';
import * as THREE from 'three';
import { animate as animeAnimate, createSpring, stagger } from 'animejs';
import DragArea from '@/components/Nexus/DragArea.vue';
import SoundBlock from '@/components/Nexus/SoundBlock.vue';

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

interface DragAreaConfig {
  id: string;
  name: string;
  class: string;
  position: {
    x: number;
    y: number;
    z: number;
    rotateX?: number;
    rotateY?: number;
    rotateZ?: number;
  };
  currentSound?: BaseSound | null;
}

const props = defineProps<{
  sounds: BaseSound[];
  isAutoRotating?: boolean;
}>();

const emit = defineEmits<{
  soundPlay: [sound: BaseSound];
  compositionChange: [areas: Record<string, BaseSound | null>];
}>();

// Refs
const playgroundRef = ref<HTMLElement>();
const canvasRef = ref<HTMLCanvasElement>();

// Three.js variables
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let renderer: THREE.WebGLRenderer;
let animationId: number;

// State
const playingSounds = ref<string[]>([]);
const playingAreas = ref<string[]>([]);
const visualizerBars = ref<number[]>(Array(32).fill(0));
const mousePosition = reactive({ x: 0, y: 0 });

// Drag Areas Configuration
const dragAreas = ref<DragAreaConfig[]>([
  {
    id: 'center',
    name: 'Main Beat',
    class: 'center',
    position: { x: 0, y: 0, z: 0 },
    currentSound: null
  },
  {
    id: 'left',
    name: 'Harmony',
    class: 'left',
    position: { x: -200, y: -50, z: -50, rotateY: -15 },
    currentSound: null
  },
  {
    id: 'right',
    name: 'Melody',
    class: 'right',
    position: { x: 200, y: -50, z: -50, rotateY: 15 },
    currentSound: null
  },
  {
    id: 'top',
    name: 'Lead',
    class: 'top',
    position: { x: 0, y: -150, z: -30, rotateX: 15 },
    currentSound: null
  },
  {
    id: 'bottom',
    name: 'Bass',
    class: 'bottom',
    position: { x: 0, y: 150, z: -30, rotateX: -15 },
    currentSound: null
  }
]);

// Floating sounds (not in any area)
const floatingSounds = computed(() => {
  const usedSoundIds = dragAreas.value
    .map(area => area.currentSound?.id)
    .filter(Boolean);
  
  console.log('🎵 Available sounds:', props.sounds.length);
  console.log('🎵 Used sound IDs:', usedSoundIds);
  
  // Simply return sounds that aren't in use
  const floating = props.sounds.filter(sound => !usedSoundIds.includes(sound.id));
  
  console.log('🎵 Floating sounds:', floating.length, floating.map(s => s.name));
  return floating;
});

// Three.js setup
const initThreeJS = () => {
  if (!canvasRef.value) return;

  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  // Camera
  camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 0, 500);

  // Renderer
  renderer = new THREE.WebGLRenderer({
    canvas: canvasRef.value,
    alpha: true,
    antialias: true
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(1, 1, 1);
  scene.add(directionalLight);

  // Add some 3D elements for atmosphere
  createAtmosphericElements();

  // Start render loop
  animate();
};

const createAtmosphericElements = () => {
  // Create floating particles
  const particleGeometry = new THREE.BufferGeometry();
  const particleCount = 100;
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 2000;
  }

  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const particleMaterial = new THREE.PointsMaterial({
    color: 0x888888,
    size: 2,
    transparent: true,
    opacity: 0.6
  });

  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  // Create geometric shapes
  const geometries = [
    new THREE.IcosahedronGeometry(20, 0),
    new THREE.OctahedronGeometry(15, 0),
    new THREE.TetrahedronGeometry(25, 0)
  ];

  geometries.forEach((geometry, index) => {
    const material = new THREE.MeshPhongMaterial({
      color: new THREE.Color().setHSL(index * 0.3, 0.7, 0.5),
      transparent: true,
      opacity: 0.3,
      wireframe: true
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(
      (Math.random() - 0.5) * 800,
      (Math.random() - 0.5) * 600,
      (Math.random() - 0.5) * 400
    );
    
    scene.add(mesh);

    // Create more complex shape animations using animate with spring easing
    animeAnimate(mesh.rotation, {
      x: Math.PI * 2,
      y: Math.PI * 2,
      z: Math.PI * 2,
      duration: 8000 + Math.random() * 4000,
      ease: createSpring({ stiffness: 80, damping: 10, mass: 1 }),
      loop: true
    });
    
    // Add floating movement
    animeAnimate(mesh.position, {
      y: [mesh.position.y, mesh.position.y + 50, mesh.position.y],
      duration: 3000 + Math.random() * 2000,
      ease: createSpring({ stiffness: 60, damping: 8, mass: 1 }),
      loop: true
    });
  });
};

const animate = () => {
  animationId = requestAnimationFrame(animate);

  // Update camera based on mouse position
  if (camera) {
    camera.position.x += (mousePosition.x * 0.05 - camera.position.x) * 0.05;
    camera.position.y += (-mousePosition.y * 0.05 - camera.position.y) * 0.05;
    camera.lookAt(scene.position);
  }

  renderer.render(scene, camera);
};

// Mouse interaction
const handleMouseMove = (event: MouseEvent) => {
  if (!playgroundRef.value) return;

  const rect = playgroundRef.value.getBoundingClientRect();
  mousePosition.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mousePosition.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
};

const handleMouseLeave = () => {
  mousePosition.x = 0;
  mousePosition.y = 0;
};

// Sound handling
const handleSoundDropped = (areaId: string, sound: BaseSound) => {
  const area = dragAreas.value.find(a => a.id === areaId);
  if (area) {
    area.currentSound = sound;
    emit('compositionChange', getComposition());
    
    // Create enhanced drop effect with staggered animations
    createDropEffect(area.position);
    createSoundWaveEffect(area, sound);
  }
};

const handleSoundRemoved = (areaId: string) => {
  const area = dragAreas.value.find(a => a.id === areaId);
  if (area) {
    area.currentSound = null;
    emit('compositionChange', getComposition());
  }
};

const handleSoundPlay = (sound: BaseSound) => {
  emit('soundPlay', sound);
  
  // Add to playing sounds
  playingSounds.value.push(sound.id);
  
  // Find which area this sound is in
  const area = dragAreas.value.find(a => a.currentSound?.id === sound.id);
  if (area) {
    playingAreas.value.push(area.id);
  }
  
  // Update visualizer
  updateVisualizer(sound);
  
  // Remove from playing after duration
  setTimeout(() => {
    playingSounds.value = playingSounds.value.filter(id => id !== sound.id);
    if (area) {
      playingAreas.value = playingAreas.value.filter(id => id !== area.id);
    }
  }, sound.duration * 1000);
};

const handleDragStart = (sound: BaseSound, event: MouseEvent | TouchEvent | DragEvent) => {
  // For HTML5 drag events, the data is already set in SoundBlock component
  if (event instanceof DragEvent) {
    console.log('Starting drag for sound:', sound.name);
    return;
  }
  
  // Legacy mouse/touch handling (keep for compatibility)
  if (event instanceof MouseEvent) {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('application/json', JSON.stringify(sound));
    
    // Create a drag image
    const dragElement = event.target as HTMLElement;
    if (dragElement) {
      dragElement.style.opacity = '0.5';
      setTimeout(() => {
        dragElement.style.opacity = '1';
      }, 100);
    }
  }
};

// Visual effects
const createDropEffect = (position: { x: number; y: number; z: number }) => {
  // Create multiple ripple effects with stagger
  const ripples = document.querySelectorAll('.drag-area');
  
  animeAnimate(ripples, {
    scale: [1, 1.1, 1],
    opacity: [1, 0.8, 1],
    duration: 800,
    delay: stagger(100, {from: 'center'}),
    ease: 'outElastic(1, 0.8)'
  });
};

// Create sound wave effect
const createSoundWaveEffect = (area: any, sound: BaseSound) => {
  // Create expanding circles to represent sound waves
  const waveCount = 3;
  const container = document.querySelector('.nexus-playground');
  
  if (!container) return;
  
  for (let i = 0; i < waveCount; i++) {
    const wave = document.createElement('div');
    wave.className = 'sound-wave';
    wave.style.cssText = `
      position: absolute;
      width: 20px;
      height: 20px;
      border: 2px solid ${sound.color};
      border-radius: 50%;
      pointer-events: none;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      opacity: 0.8;
    `;
    
    container.appendChild(wave);
    
    // Animate wave expansion with spring physics
    animeAnimate(wave, {
      scale: [0, 4],
      opacity: [0.8, 0],
      duration: 1500,
      delay: i * 200,
      ease: createSpring({ stiffness: 50, damping: 8, mass: 1 }),
      onComplete: () => {
        if (container.contains(wave)) {
          container.removeChild(wave);
        }
      }
    });
  }
};

const updateVisualizer = (sound: BaseSound) => {
  const bars = visualizerBars.value.length;
  const freqRange = sound.frequency / 100;
  
  // Set initial bar heights with frequency-based distribution
  for (let i = 0; i < bars; i++) {
    const distance = Math.abs(i - (sound.frequency / 50));
    const height = Math.max(0, 100 - distance * 10);
    visualizerBars.value[i] = height;
  }
  
  // Create staggered bar animation from center outward
  const barElements = document.querySelectorAll('.visualizer-bar');
  
  // Animate bars with stagger effect
  animeAnimate(barElements, {
    height: (el, i) => {
      const distance = Math.abs(i - (sound.frequency / 50));
      return Math.max(2, 100 - distance * 10) + '%';
    },
    backgroundColor: [
      sound.color,
      '#fff',
      sound.color
    ],
    duration: 300,
    delay: stagger(20, {from: 'center'}),
    ease: 'outBack(1.7)'
  });
  
  // Animate bars back down with spring physics
  animeAnimate(barElements, {
    height: '2px',
    duration: sound.duration * 1000,
    delay: stagger(50, {from: 'center'}),
    ease: createSpring({ stiffness: 80, damping: 10, mass: 1 })
  });
};

const getComposition = (): Record<string, BaseSound | null> => {
  const composition: Record<string, BaseSound | null> = {};
  dragAreas.value.forEach(area => {
    composition[area.id] = area.currentSound;
  });
  return composition;
};

// Window resize handler
const handleResize = () => {
  if (camera && renderer) {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
};

// Lifecycle
onMounted(() => {
  initThreeJS();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  if (animationId) {
    cancelAnimationFrame(animationId);
  }
  if (renderer) {
    renderer.dispose();
  }
  window.removeEventListener('resize', handleResize);
});

// Watch for auto-rotation changes
watch(() => props.isAutoRotating, (isRotating) => {
  if (playgroundRef.value) {
    if (isRotating) {
      playgroundRef.value.classList.add('rotating');
    } else {
      playgroundRef.value.classList.remove('rotating');
    }
  }
});
</script>


