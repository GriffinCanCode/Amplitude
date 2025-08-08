<template>
  <div class="camera-view relative bg-black rounded-xl overflow-hidden">
    <!-- Camera Feed -->
    <div class="relative aspect-video min-h-[400px] lg:min-h-[500px]">
      <video
        ref="videoElement"
        autoplay
        playsinline
        muted
        class="w-full h-full object-cover"
        :class="{ 'mirror': mirrorVideo }"
      />

      <!-- Loading Overlay -->
      <div
        v-if="isInitializing"
        class="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75"
      >
        <div class="text-center text-white">
          <div class="spinner w-8 h-8 mx-auto mb-4 border-white"></div>
          <p class="text-sm">Initializing camera...</p>
        </div>
      </div>

      <!-- Error Overlay -->
      <div
        v-if="error"
        class="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75"
      >
        <div class="text-center text-white max-w-md mx-auto p-6">
          <svg class="w-12 h-12 mx-auto mb-4 text-error-400" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
          </svg>
          <h3 class="text-lg font-semibold mb-2">Camera Error</h3>
          <p class="text-sm mb-4">{{ error }}</p>
          <button @click="initializeCamera" class="btn-primary">
            Try Again
          </button>
        </div>
      </div>

      <!-- Computer Vision Overlay -->
      <div
        v-if="showOverlay && visionResult"
        class="absolute inset-0 pointer-events-none"
      >
        <!-- Instrument Detection Bounding Box -->
        <div
          v-if="visionResult.boundingBox && visionResult.instrumentDetected"
          class="absolute border-2 border-accent-400 rounded-lg"
          :style="{
            left: `${visionResult.boundingBox.x}%`,
            top: `${visionResult.boundingBox.y}%`,
            width: `${visionResult.boundingBox.width}%`,
            height: `${visionResult.boundingBox.height}%`,
          }"
        >
          <div class="absolute -top-6 left-0 bg-accent-500 text-white text-xs px-2 py-1 rounded">
            Baritone Ukulele ({{ Math.round(visionResult.confidence * 100) }}%)
          </div>
        </div>

        <!-- Hand Landmarks (Only Fretting Hands) -->
        <div
          v-for="(landmark, index) in frettingHandLandmarks"
          :key="index"
          class="absolute w-2 h-2 rounded-full transform -translate-x-1 -translate-y-1 bg-primary-500"
          :style="{
            left: `${landmark.x * 100}%`,
            top: `${landmark.y * 100}%`,
          }"
        />

        <!-- Fret Position Indicators -->
        <div
          v-for="(fretPos, index) in visionResult.fretPositions"
          :key="`fret-${index}`"
          class="absolute"
          :style="{
            left: `${fretPos.fingerPosition.x * 100}%`,
            top: `${fretPos.fingerPosition.y * 100}%`,
          }"
        >
          <div 
            class="w-4 h-4 border-2 rounded-full transform -translate-x-2 -translate-y-2"
            :class="{
              'border-warning-400 bg-warning-400': fretPos.confidence > 0.7,
              'border-yellow-400 bg-yellow-400': fretPos.confidence > 0.4 && fretPos.confidence <= 0.7,
              'border-orange-400 bg-orange-400': fretPos.confidence <= 0.4
            }"
            :style="{ opacity: 0.3 + (fretPos.confidence * 0.7) }"
          >
            <div class="absolute -top-8 left-1/2 transform -translate-x-1/2 text-white text-xs px-1 rounded whitespace-nowrap"
                 :class="{
                   'bg-warning-500': fretPos.confidence > 0.7,
                   'bg-yellow-500': fretPos.confidence > 0.4 && fretPos.confidence <= 0.7,
                   'bg-orange-500': fretPos.confidence <= 0.4
                 }">
              {{ fretPos.string }}{{ fretPos.fret }} 
              <span class="opacity-75">({{ Math.round(fretPos.confidence * 100) }}%)</span>
            </div>
          </div>
        </div>

        <!-- Expected Fret Highlights -->
        <div
          v-for="expectedFret in expectedFrets"
          :key="`expected-${expectedFret.string}`"
          class="absolute w-6 h-6 border-2 border-accent-500 rounded-full bg-accent-500 bg-opacity-30 transform -translate-x-3 -translate-y-3 animate-pulse"
        >
          <div class="absolute -top-6 left-1/2 transform -translate-x-1/2 bg-accent-600 text-white text-xs px-1 rounded">
            {{ expectedFret.string }}{{ expectedFret.fret }}
          </div>
        </div>
      </div>

      <!-- Status Indicators -->
      <div class="absolute top-4 left-4 space-y-2">
        <!-- Instrument Detection Status -->
        <div
          class="flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium"
          :class="{
            'bg-accent-500 text-white': visionResult?.instrumentDetected,
            'bg-gray-700 text-gray-300': !visionResult?.instrumentDetected
          }"
        >
          <div 
            class="w-2 h-2 rounded-full"
            :class="{
              'bg-white': visionResult?.instrumentDetected,
              'bg-gray-500': !visionResult?.instrumentDetected
            }"
          ></div>
          <span>
            {{ visionResult?.instrumentDetected ? 'Ukulele Detected' : 'No Instrument' }}
          </span>
        </div>

        <!-- Hand Tracking Status -->
        <div
          v-if="visionResult?.handLandmarks && visionResult.handLandmarks.length > 0"
          class="flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium bg-primary-500 text-white"
        >
          <div class="w-2 h-2 rounded-full bg-white"></div>
          <span>{{ getHandTypesSummary() }}</span>
        </div>

        <!-- Fret Detection Status -->
        <div
          v-if="visionResult?.fretPositions && visionResult.fretPositions.length > 0"
          class="flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium bg-warning-500 text-white"
        >
          <div class="w-2 h-2 rounded-full bg-white"></div>
          <span>Frets Detected ({{ visionResult.fretPositions.length }})</span>
        </div>

        <!-- Processing Status -->
        <div
          v-if="isProcessing"
          class="flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium bg-warning-500 text-white"
        >
          <div class="w-2 h-2 rounded-full bg-white animate-pulse"></div>
          <span>Processing...</span>
        </div>
      </div>

      <!-- Controls -->
      <div class="absolute top-4 right-4 flex space-x-2">
        <!-- Toggle Overlay -->
        <button
          @click="toggleOverlay"
          class="p-2 bg-black bg-opacity-50 text-white rounded-lg hover:bg-opacity-75 transition-all"
          :title="showOverlay ? 'Hide Overlay' : 'Show Overlay'"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path v-if="showOverlay" d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
            <path v-if="showOverlay" fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clip-rule="evenodd"/>
            <path v-else fill-rule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clip-rule="evenodd"/>
            <path v-else d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z"/>
          </svg>
        </button>

        <!-- Mirror Toggle -->
        <button
          @click="toggleMirror"
          class="p-2 bg-black bg-opacity-50 text-white rounded-lg hover:bg-opacity-75 transition-all"
          :title="mirrorVideo ? 'Disable Mirror' : 'Enable Mirror'"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v3.586L7.707 9.293a1 1 0 00-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 10.586V7z" clip-rule="evenodd"/>
          </svg>
        </button>

        <!-- Test MediaPipe -->
        <button
          @click="runMediaPipeTest"
          :disabled="!mediaPipeService.getIsInitialized()"
          class="p-2 bg-black bg-opacity-50 text-white rounded-lg hover:bg-opacity-75 transition-all disabled:opacity-50"
          title="Test MediaPipe"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
          </svg>
        </button>

        <!-- Settings -->
        <button
          @click="showSettings = !showSettings"
          class="p-2 bg-black bg-opacity-50 text-white rounded-lg hover:bg-opacity-75 transition-all"
          title="Camera Settings"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clip-rule="evenodd"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Settings Panel -->
    <div
      v-if="showSettings"
      class="absolute bottom-0 left-0 right-0 bg-black bg-opacity-90 text-white p-4 space-y-4"
    >
      <div class="flex justify-between items-center">
        <h3 class="font-semibold">Camera Settings</h3>
        <button @click="showSettings = false" class="text-gray-400 hover:text-white">
          <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/>
          </svg>
        </button>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium mb-2">Detection Confidence</label>
          <input
            v-model="settings.confidenceThreshold"
            type="range"
            min="0.1"
            max="1"
            step="0.1"
            class="w-full"
          />
          <div class="text-xs text-gray-400 mt-1">{{ Math.round(settings.confidenceThreshold * 100) }}%</div>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2">Processing Rate</label>
          <select v-model="settings.processingRate" class="w-full bg-gray-800 rounded px-2 py-1">
            <option value="realtime">Real-time (30fps)</option>
            <option value="fast">Fast (15fps)</option>
            <option value="balanced">Balanced (10fps)</option>
            <option value="efficient">Efficient (5fps)</option>
          </select>
        </div>

        <div class="col-span-2">
          <label class="flex items-center space-x-2">
            <input
              v-model="settings.enableHandTracking"
              type="checkbox"
              class="rounded"
            />
            <span class="text-sm">Enable Hand Tracking</span>
          </label>
        </div>
      </div>
    </div>

    <!-- Canvas for MediaPipe Processing (overlay) -->
    <canvas
      ref="canvasElement"
      class="absolute inset-0 w-full h-full pointer-events-none"
      :class="{ 'opacity-0': !showOverlay }"
      :width="VISION_CONFIG.imageWidth"
      :height="VISION_CONFIG.imageHeight"
      style="object-fit: cover;"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { usePracticeStore } from '@/stores/practice';
import type { ComputerVisionResult } from '@/types';
import { VISION_CONFIG } from '@/utils/constants';
import { getMediaPipeService, type MediaPipeConfig } from '@/services/mediapipe';
import { mediaPipeTestSuite } from '@/utils';
import { useLogging } from '@/composables/useLogging';

interface CameraSettings {
  confidenceThreshold: number;
  processingRate: 'realtime' | 'fast' | 'balanced' | 'efficient';
  enableHandTracking: boolean;
}

defineProps<{
  expectedFrets?: Array<{ string: string; fret: number }>;
}>();

const emit = defineEmits<{
  visionResult: [result: ComputerVisionResult];
  error: [error: string];
}>();

const practiceStore = usePracticeStore();
const componentLogger = useLogging({ componentName: 'CameraView' });

// Template refs
const videoElement = ref<HTMLVideoElement>();
const canvasElement = ref<HTMLCanvasElement>();

// State
const isInitializing = ref(true);
const isProcessing = ref(false);
const error = ref<string | null>(null);
const showOverlay = ref(true);
const showSettings = ref(false);
const mirrorVideo = ref(true);

const settings = ref<CameraSettings>({
  confidenceThreshold: 0.8,
  processingRate: 'balanced',
  enableHandTracking: true,
});

const visionResult = ref<ComputerVisionResult | null>(null);
const frameCount = ref(0);

// Reactive properties for filtered landmarks
const frettingHandLandmarks = ref<Array<{ x: number; y: number; z: number }>>([]);

// Function to filter fretting hand landmarks
const updateFrettingHandLandmarks = () => {
  if (!visionResult.value?.handLandmarks || visionResult.value.handLandmarks.length === 0) {
    frettingHandLandmarks.value = [];
    return;
  }

  const allLandmarks = visionResult.value.handLandmarks;
  const frettingLandmarks = [];
  
  // Group landmarks by hand (21 landmarks per hand)
  const handsCount = Math.floor(allLandmarks.length / 21);
  
  for (let handIndex = 0; handIndex < handsCount; handIndex++) {
    const handStartIndex = handIndex * 21;
    const handLandmarks = allLandmarks.slice(handStartIndex, handStartIndex + 21);
    
    // Check if this hand is in the fretting area (left 50% of screen)
    // Use the wrist landmark (index 0) to determine hand position
    const wrist = handLandmarks[0];
    if (wrist && wrist.x < 0.5) {
      // This is a fretting hand - include all its landmarks
      frettingLandmarks.push(...handLandmarks);
    }
  }
  
  frettingHandLandmarks.value = frettingLandmarks;
};

// Processing intervals and MediaPipe service
let processingInterval: NodeJS.Timeout | null = null;
let mediaStream: MediaStream | null = null;
const mediaPipeService = getMediaPipeService();

// Methods
const getHandType = (landmarkIndex: number): 'fretting' | 'picking' | 'unknown' => {
  if (!visionResult.value?.handLandmarks) return 'unknown';
  
  const landmark = visionResult.value.handLandmarks[landmarkIndex];
  if (!landmark) return 'unknown';
  
  // More strict position-based determination
  // Only left 50% of screen is considered fretting area
  // Everything else is picking (to match the analyzer logic)
  if (landmark.x < 0.5) {
    return 'fretting';
  } else {
    return 'picking';
  }
};

const getHandTypesSummary = (): string => {
  if (!visionResult.value?.handLandmarks || visionResult.value.handLandmarks.length === 0) {
    return 'No Hands';
  }

  // Count hands by grouping landmarks (21 landmarks per hand)
  const handsCount = Math.floor(visionResult.value.handLandmarks.length / 21);
  let frettingHands = 0;
  let pickingHands = 0;

  // Check each hand's position with stricter boundaries
  for (let i = 0; i < handsCount; i++) {
    const handStartIndex = i * 21;
    const firstLandmark = visionResult.value.handLandmarks[handStartIndex];
    if (firstLandmark) {
      if (firstLandmark.x < 0.5) { // Only left 50% is fretting
        frettingHands++;
      } else {
        pickingHands++;
      }
    }
  }

  const parts = [];
  if (frettingHands > 0) parts.push(`${frettingHands} Fretting`);
  if (pickingHands > 0) parts.push(`${pickingHands} Picking`);
  
  return parts.length > 0 ? parts.join(', ') : `${handsCount} Hands`;
};

const checkCameraPermissions = async (): Promise<{ granted: boolean; error?: string }> => {
  try {
    // Check if permissions API is available
    if ('permissions' in navigator) {
      const permission = await navigator.permissions.query({ name: 'camera' as PermissionName });
      componentLogger.info('Camera permission status', {
        state: permission.state,
      });
      
      if (permission.state === 'denied') {
        return {
          granted: false,
          error: 'Camera permission denied. Please enable camera access in your browser settings.'
        };
      } else if (permission.state === 'prompt') {
        return {
          granted: false,
          error: 'Camera permission will be requested.'
        };
      }
      
      return { granted: true };
    } else {
      // Permissions API not available, we'll find out when we try to access
      componentLogger.info('Permissions API not available, will check during getUserMedia');
      return { granted: true };
    }
  } catch (err) {
    componentLogger.warn('Could not check camera permissions', {
      errorType: (err as Error).name,
      errorMessage: (err as Error).message,
      error: err,
    });
    return { granted: true }; // Assume granted and let getUserMedia handle it
  }
};

const initializeCamera = async (): Promise<void> => {
  try {
    isInitializing.value = true;
    error.value = null;

    // Stop existing MediaPipe service
    if (mediaPipeService.isRunning()) {
      mediaPipeService.stop();
    }

    // Check camera permissions first
    const permissionCheck = await checkCameraPermissions();
    if (!permissionCheck.granted && permissionCheck.error) {
      componentLogger.info('Camera permission check result', {
        granted: permissionCheck.granted,
        error: permissionCheck.error,
      });
      // Don't throw an error here - let getUserMedia handle the actual permission request
    }

    // Check if getUserMedia is available
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera access not supported by this browser');
    }

    componentLogger.info('Requesting camera access', {
      requestedWidth: VISION_CONFIG.imageWidth,
      requestedHeight: VISION_CONFIG.imageHeight,
    });

    // Request camera access with fallback constraints
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: VISION_CONFIG.imageWidth },
          height: { ideal: VISION_CONFIG.imageHeight },
          facingMode: 'user',
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
      });
    } catch (primaryError) {
      componentLogger.warn('Primary camera constraints failed, trying fallback', {
        primaryError: (primaryError as Error).message,
      });
      
      // Try with more relaxed constraints
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { min: 320, ideal: 640, max: 1920 },
            height: { min: 240, ideal: 480, max: 1080 },
            facingMode: { ideal: 'user' },
          },
          audio: false,
        });
        componentLogger.info('Camera access granted with fallback constraints');
      } catch (fallbackError) {
        componentLogger.warn('Fallback constraints failed, trying minimal constraints', {
          fallbackError: (fallbackError as Error).message,
        });
        
        // Try with minimal constraints as last resort
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        componentLogger.info('Camera access granted with minimal constraints');
      }
    }

    if (videoElement.value && canvasElement.value) {
      videoElement.value.srcObject = mediaStream;
      
      componentLogger.info('Starting video playback', {
        hasMediaStream: !!mediaStream,
        videoSrcObject: !!videoElement.value.srcObject,
      });

      // Wait for video to start playing
      await videoElement.value.play();
      
      componentLogger.info('Video is playing, waiting for metadata', {
        readyState: videoElement.value.readyState,
        videoWidth: videoElement.value.videoWidth,
        videoHeight: videoElement.value.videoHeight,
      });

      // Wait for video metadata to be loaded
      if (videoElement.value.videoWidth === 0 || videoElement.value.videoHeight === 0) {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Video metadata failed to load within 3 seconds'));
          }, 3000);

          const checkMetadata = () => {
            if (videoElement.value && 
                videoElement.value.videoWidth > 0 && 
                videoElement.value.videoHeight > 0) {
              clearTimeout(timeout);
              componentLogger.info('Video metadata loaded', {
                videoWidth: videoElement.value.videoWidth,
                videoHeight: videoElement.value.videoHeight,
                readyState: videoElement.value.readyState,
              });
              resolve();
            } else {
              setTimeout(checkMetadata, 100);
            }
          };
          checkMetadata();
        });
      }

      // Initialize MediaPipe with video and canvas elements (non-blocking)
      try {
        await initializeMediaPipe();
        componentLogger.info('MediaPipe initialization completed successfully');
      } catch (err) {
        // MediaPipe initialization failed, but camera is still working
        componentLogger.warn('MediaPipe initialization failed, continuing with camera only', {
          errorType: (err as Error).name,
          errorMessage: (err as Error).message,
          error: err,
        });
      }
    }

  } catch (err) {
    componentLogger.error('Camera initialization failed', {
      errorType: (err as Error).name,
      errorMessage: (err as Error).message,
    }, err as Error);
    
    if (err instanceof Error) {
      // Provide specific error messages based on error type
      switch (err.name) {
        case 'NotAllowedError':
          error.value = 'Camera access denied. Please allow camera permissions in your browser and try again.';
          break;
        case 'NotFoundError':
          error.value = 'No camera found. Please connect a camera and try again.';
          break;
        case 'NotReadableError':
          error.value = 'Camera is already in use by another application. Please close other applications using the camera and try again.';
          break;
        case 'OverconstrainedError':
          error.value = 'Camera does not support the required settings. Try again with different settings.';
          break;
        case 'SecurityError':
          error.value = 'Camera access blocked due to security restrictions. Please use HTTPS or localhost.';
          break;
        case 'AbortError':
          error.value = 'Camera access was interrupted. Please try again.';
          break;
        default:
          error.value = `Failed to initialize camera: ${err.message}. Please check your camera and try again.`;
      }
    } else {
      error.value = 'Unknown camera error occurred.';
    }
  } finally {
    isInitializing.value = false;
  }
};

const initializeMediaPipe = async (): Promise<void> => {
  try {
    componentLogger.info('Starting MediaPipe initialization process', {
      hasVideoElement: !!videoElement.value,
      hasCanvasElement: !!canvasElement.value,
      videoReadyState: videoElement.value?.readyState,
      canvasSize: canvasElement.value ? {
        width: canvasElement.value.width,
        height: canvasElement.value.height
      } : null,
    });

    if (!videoElement.value || !canvasElement.value) {
      throw new Error('Video or canvas element not available');
    }

    // Wait for video to be ready if it's not already
    if (videoElement.value.readyState < 2) { // HAVE_CURRENT_DATA
      componentLogger.info('Waiting for video to be ready...', {
        currentReadyState: videoElement.value.readyState,
      });
      
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Video failed to become ready within 5 seconds'));
        }, 5000);

        const checkReady = () => {
          if (videoElement.value && videoElement.value.readyState >= 2) {
            clearTimeout(timeout);
            componentLogger.info('Video is now ready', {
              readyState: videoElement.value.readyState,
              videoWidth: videoElement.value.videoWidth,
              videoHeight: videoElement.value.videoHeight,
            });
            resolve();
          } else {
            setTimeout(checkReady, 100);
          }
        };
        checkReady();
      });
    }

    // Ensure canvas has correct dimensions
    if (canvasElement.value.width !== VISION_CONFIG.imageWidth || 
        canvasElement.value.height !== VISION_CONFIG.imageHeight) {
      canvasElement.value.width = VISION_CONFIG.imageWidth;
      canvasElement.value.height = VISION_CONFIG.imageHeight;
      componentLogger.info('Canvas dimensions updated', {
        width: VISION_CONFIG.imageWidth,
        height: VISION_CONFIG.imageHeight,
      });
    }

    // Configure MediaPipe based on current settings
    const config: Partial<MediaPipeConfig> = {
      maxNumHands: settings.value.enableHandTracking ? 2 : 0,
      modelComplexity: 1,
      minDetectionConfidence: settings.value.confidenceThreshold,
      minTrackingConfidence: settings.value.confidenceThreshold * 0.8,
      // Note: staticImageMode is not supported by MediaPipe Hands in browser
    };

    componentLogger.info('Configuring MediaPipe with settings', {
      config,
      currentSettings: settings.value,
    });

    // Update MediaPipe configuration
    mediaPipeService.updateConfig(config);

    // Set up processing callback
    mediaPipeService.setProcessingCallback((result: ComputerVisionResult) => {
      visionResult.value = result;
      practiceStore.updateVisionResult(result);
      emit('visionResult', result);
    });

    componentLogger.info('Processing callback configured, initializing MediaPipe service');

    // Initialize MediaPipe with video and canvas
    await mediaPipeService.initialize(videoElement.value, canvasElement.value);

    componentLogger.info('MediaPipe service initialized, starting processing');

    // Start MediaPipe processing
    await mediaPipeService.start();

    componentLogger.info('MediaPipe initialized and started successfully', {
      isInitialized: mediaPipeService.getIsInitialized(),
      isRunning: mediaPipeService.isRunning(),
      videoElement: {
        width: videoElement.value.videoWidth,
        height: videoElement.value.videoHeight,
        readyState: videoElement.value.readyState,
      },
      canvasElement: {
        width: canvasElement.value.width,
        height: canvasElement.value.height,
      },
    });

  } catch (err) {
    componentLogger.error('MediaPipe initialization failed', {
      errorType: (err as Error).name,
      errorMessage: (err as Error).message,
      hasVideoElement: !!videoElement.value,
      hasCanvasElement: !!canvasElement.value,
      videoReadyState: videoElement.value?.readyState,
      stack: (err as Error).stack,
    }, err as Error);
    
    // Don't throw the error - instead, set up fallback mode
    componentLogger.warn('Falling back to camera-only mode without MediaPipe processing', {
      fallbackMode: true,
    });
    
    // Emit a warning rather than an error to allow the camera to continue working
    emit('error', `MediaPipe setup failed: ${err instanceof Error ? err.message : 'Unknown error'}. Camera will work without hand tracking.`);
  }
};

const startProcessing = (): void => {
  // MediaPipe handles its own processing loop
  // This method is now mainly for fallback or additional processing
  if (mediaPipeService.getIsInitialized() && mediaPipeService.isRunning()) {
    componentLogger.debug('MediaPipe processing already active', {
      isInitialized: mediaPipeService.getIsInitialized(),
      isRunning: mediaPipeService.isRunning(),
    });
    return;
  }

  // Fallback to manual processing if MediaPipe fails
  if (processingInterval) {
    clearInterval(processingInterval);
  }

  const rates = {
    realtime: 33,   // ~30fps
    fast: 66,       // ~15fps
    balanced: 100,  // ~10fps
    efficient: 200, // ~5fps
  };

  processingInterval = setInterval(() => {
    if (!isProcessing.value && !mediaPipeService.isRunning()) {
      processFrame();
    }
  }, rates[settings.value.processingRate]);
};

const processFrame = async (): Promise<void> => {
  if (!videoElement.value || !canvasElement.value || !mediaStream) {
    return;
  }

  try {
    isProcessing.value = true;

    const canvas = canvasElement.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw current video frame to canvas
    ctx.drawImage(
      videoElement.value,
      0, 0,
      VISION_CONFIG.imageWidth,
      VISION_CONFIG.imageHeight
    );

    // Convert to base64 for processing
    const imageData = canvas.toDataURL('image/jpeg', 0.8);

    // Send to computer vision service
    await processWithComputerVision(imageData);

  } catch (err) {
    componentLogger.error('Frame processing error', {
      errorType: (err as Error).name,
      frameCount: frameCount.value,
    }, err as Error);
  } finally {
    isProcessing.value = false;
  }
};

const processWithComputerVision = async (_imageData: string): Promise<void> => {
  try {
    // MediaPipe processing is handled in the MediaPipe service callback
    // This method is now mainly for fallback or additional processing
    
    // The real processing happens in the MediaPipe service
    // Results are sent via the callback we set up in initializeMediaPipe
    
  } catch (err) {
    componentLogger.error('Computer vision processing error', {
      errorType: (err as Error).name,
      hasVideoElement: !!videoElement.value,
      hasCanvasElement: !!canvasElement.value,
    }, err as Error);
    emit('error', 'Computer vision processing failed');
  }
};

const toggleOverlay = (): void => {
  showOverlay.value = !showOverlay.value;
};

const toggleMirror = (): void => {
  mirrorVideo.value = !mirrorVideo.value;
};

const retryMediaPipeInitialization = async (maxRetries: number = 3): Promise<boolean> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      componentLogger.info(`MediaPipe initialization attempt ${attempt}/${maxRetries}`);
      await initializeMediaPipe();
      componentLogger.info(`MediaPipe initialization succeeded on attempt ${attempt}`);
      return true;
    } catch (err) {
      componentLogger.warn(`MediaPipe initialization attempt ${attempt} failed`, {
        attempt,
        maxRetries,
        errorType: (err as Error).name,
        errorMessage: (err as Error).message,
        error: err,
      });
      
      if (attempt < maxRetries) {
        // Wait before retrying (exponential backoff)
        const delay = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s...
        componentLogger.info(`Waiting ${delay}ms before retry`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  componentLogger.error(`MediaPipe initialization failed after ${maxRetries} attempts`);
  return false;
};

const runMediaPipeTest = async (): Promise<void> => {
  if (!videoElement.value || !canvasElement.value) {
    emit('error', 'Video or canvas element not available for testing');
    return;
  }

  try {
    isProcessing.value = true;
    componentLogger.info('Starting MediaPipe test suite', {
      hasVideoElement: !!videoElement.value,
      hasCanvasElement: !!canvasElement.value,
    });
    
    // First try to reinitialize MediaPipe if it's not working
    if (!mediaPipeService.getIsInitialized()) {
      const success = await retryMediaPipeInitialization(2);
      if (!success) {
        emit('error', 'MediaPipe could not be initialized for testing');
        return;
      }
    }
    
    const results = await mediaPipeTestSuite.runBasicTest(
      videoElement.value,
      canvasElement.value,
      3000 // 3 second test
    );

    if (results.success) {
      componentLogger.info('MediaPipe test passed', {
        testResults: results,
        processingTime: results.processingTime,
      });
      // You could emit a success event or show a notification here
    } else {
      componentLogger.error('MediaPipe test failed', {
        testError: results.error,
        testResults: results,
      });
      emit('error', `MediaPipe test failed: ${results.error}`);
    }

  } catch (error) {
    componentLogger.error('Test execution failed', {
      errorType: (error as Error).name,
      errorMessage: (error as Error).message,
    }, error as Error);
    emit('error', `Test execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    isProcessing.value = false;
  }
};

const stopCamera = (): void => {
  // Stop MediaPipe service
  if (mediaPipeService.isRunning()) {
    mediaPipeService.stop();
  }

  // Stop manual processing interval
  if (processingInterval) {
    clearInterval(processingInterval);
    processingInterval = null;
  }

  // Stop media stream
  if (mediaStream) {
    mediaStream.getTracks().forEach(track => track.stop());
    mediaStream = null;
  }
};

// Watch for settings changes
watch(() => settings.value.processingRate, () => {
  if (mediaStream) {
    startProcessing();
  }
});

watch(() => settings.value.confidenceThreshold, () => {
  if (mediaPipeService.getIsInitialized()) {
    mediaPipeService.updateConfig({
      minDetectionConfidence: settings.value.confidenceThreshold,
      minTrackingConfidence: settings.value.confidenceThreshold * 0.8,
    });
  }
});

watch(() => settings.value.enableHandTracking, () => {
  if (mediaPipeService.getIsInitialized()) {
    mediaPipeService.updateConfig({
      maxNumHands: settings.value.enableHandTracking ? 2 : 0,
    });
  }
});

// Watch for vision result changes to update filtered landmarks
watch(visionResult, () => {
  updateFrettingHandLandmarks();
}, { deep: true });

// Lifecycle
onMounted(() => {
  initializeCamera();
});

onUnmounted(() => {
  stopCamera();
  // Dispose of MediaPipe service resources
  mediaPipeService.dispose();
});

// Expose methods for parent component
defineExpose({
  initializeCamera,
  stopCamera,
  toggleOverlay,
});
</script>

<style scoped>
.mirror {
  transform: scaleX(-1);
}

.camera-view {
  min-height: 400px;
}

@media (min-width: 1024px) {
  .camera-view {
    min-height: 500px;
  }
}

/* Custom range slider styling */
input[type="range"] {
  background: #374151;
  height: 4px;
  border-radius: 2px;
  outline: none;
}

input[type="range"]::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #3b82f6;
  cursor: pointer;
}

input[type="range"]::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #3b82f6;
  cursor: pointer;
  border: none;
}
</style>
