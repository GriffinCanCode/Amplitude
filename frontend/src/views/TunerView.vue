<template>
  <div class="min-h-screen bg-gray-50 py-8">
    <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900">Super Accurate Baritone Ukulele Tuner</h1>
        <p class="mt-2 text-gray-600">
          Code-powered tuner with ±1 cent precision using hybrid pitch detection algorithms
        </p>
        <div class="flex items-center mt-2 text-sm text-gray-500">
          <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 mr-2">
            {{ connectionStatus }}
          </span>
          <span v-if="processingTime">Processing: {{ processingTime }}ms</span>
        </div>
      </div>

      <!-- Permission Request -->
      <div v-if="!hasPermission" class="card mb-6">
        <div class="text-center py-8">
          <svg class="mx-auto h-12 w-12 text-blue-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/>
          </svg>
          <h3 class="text-lg font-medium text-gray-900 mb-2">Microphone Access Required</h3>
          <p class="text-gray-600 mb-4">
            To use the tuner, we need access to your microphone to analyze the sound from your ukulele.
          </p>
          <button 
            @click="requestPermission"
            :disabled="isRequestingPermission"
            class="btn-primary"
          >
            <span v-if="isRequestingPermission">Requesting...</span>
            <span v-else>Enable Microphone</span>
          </button>
        </div>
      </div>

      <!-- Main Tuner Interface -->
      <div v-else class="space-y-6">
        <!-- Controls -->
        <div class="card">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-lg font-semibold text-gray-900">Tuner Controls</h2>
            <div class="flex items-center space-x-3">
              <button
                @click="toggleTuning"
                :class="[
                  'btn',
                  isActive ? 'btn-secondary' : 'btn-primary'
                ]"
              >
                {{ isActive ? 'Stop' : 'Start' }} Tuning
              </button>
            </div>
          </div>

          <!-- Settings -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Target String</label>
              <select 
                v-model="targetString"
                @change="updateConfig"
                class="w-full rounded-md border-gray-300 shadow-sm focus:border-accent-500 focus:ring-accent-500"
              >
                <option value="">All Strings</option>
                <option value="D">D (146.83 Hz)</option>
                <option value="G">G (196.00 Hz)</option>
                <option value="B">B (246.94 Hz)</option>
                <option value="E">E (329.63 Hz)</option>
              </select>
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">
                Sensitivity: {{ Math.round(sensitivity * 100) }}%
              </label>
              <input
                v-model.number="sensitivity"
                @input="updateConfig"
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                class="w-full"
              >
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Audio Level</label>
              <div class="w-full bg-gray-200 rounded-full h-2">
                <div 
                  class="bg-blue-500 h-2 rounded-full transition-all duration-100"
                  :style="{ width: `${audioLevel * 100}%` }"
                ></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Current Detection -->
        <div v-if="currentResult" class="card">
          <h2 class="text-lg font-semibold text-gray-900 mb-4">Current Detection</h2>
          
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Pitch Information -->
            <div>
              <div class="text-center mb-4">
                <div class="text-4xl font-bold text-gray-900 mb-2">
                  {{ currentResult.pitch.note }}{{ currentResult.pitch.octave }}
                </div>
                <div class="text-lg text-gray-600">
                  {{ currentResult.pitch.frequency.toFixed(2) }} Hz
                </div>
                <div class="text-sm text-gray-500">
                  Algorithm: {{ currentResult.pitch.algorithm.toUpperCase() }} | 
                  Confidence: {{ Math.round(currentResult.pitch.confidence * 100) }}%
                </div>
              </div>

              <!-- Pitch Meter -->
              <div class="relative h-16 bg-gray-200 rounded-lg overflow-hidden">
                <div class="absolute inset-0 flex items-center justify-center">
                  <div class="w-0.5 h-full bg-black opacity-50"></div>
                </div>
                <div 
                  class="absolute top-0 h-full w-1 bg-blue-500 transition-all duration-200"
                  :style="{ left: `${50 + (currentResult.pitch.cents / 50) * 25}%` }"
                ></div>
                <div class="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-gray-500 p-1">
                  <span>-50¢</span>
                  <span>0¢</span>
                  <span>+50¢</span>
                </div>
              </div>
            </div>

            <!-- String Analysis -->
            <div>
              <h3 class="text-md font-medium text-gray-900 mb-3">String Analysis</h3>
              <div class="space-y-2">
                <div 
                  v-for="tuning in currentResult.tuning" 
                  :key="tuning.string"
                  class="flex items-center justify-between p-3 rounded-lg"
                  :class="getStringStatusClass(tuning)"
                >
                  <div>
                    <span class="font-medium">{{ tuning.string }} String</span>
                    <span class="text-sm text-gray-600 ml-2">
                      ({{ tuning.targetFrequency }} Hz)
                    </span>
                  </div>
                  <div class="text-right">
                    <div class="font-medium">
                      {{ tuning.cents > 0 ? '+' : '' }}{{ tuning.cents.toFixed(1) }}¢
                    </div>
                    <div class="text-sm">
                      {{ getTuningRecommendationText(tuning.recommendation) }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- String Reference -->
        <div class="card">
          <h2 class="text-lg font-semibold text-gray-900 mb-4">Baritone Ukulele Reference</h2>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div 
              v-for="(string, name) in referenceFrequencies" 
              :key="name"
              class="text-center p-4 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
              @click="playReferenceNote(name as string)"
            >
              <div class="text-2xl font-bold text-gray-900">{{ name }}</div>
              <div class="text-sm text-gray-600">{{ string.frequency }} Hz</div>
              <div class="text-xs text-gray-500">{{ string.note }}</div>
            </div>
          </div>
          <p class="text-xs text-gray-500 mt-2 text-center">
            Click on a string to play the reference tone
          </p>
        </div>

        <!-- Algorithm Information -->
        <div class="card">
          <h2 class="text-lg font-semibold text-gray-900 mb-4">Algorithm Details</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div class="text-center p-3 bg-blue-50 rounded-lg">
              <div class="font-medium text-blue-900">YIN Algorithm</div>
              <div class="text-blue-700">97% accuracy</div>
              <div class="text-blue-600">Primary detection</div>
            </div>
            <div class="text-center p-3 bg-green-50 rounded-lg">
              <div class="font-medium text-green-900">Enhanced Autocorrelation</div>
              <div class="text-green-700">90% error reduction</div>
              <div class="text-green-600">Secondary validation</div>
            </div>
            <div class="text-center p-3 bg-purple-50 rounded-lg">
              <div class="font-medium text-purple-900">FFT Analysis</div>
              <div class="text-purple-700">Harmonic validation</div>
              <div class="text-purple-600">Cross-verification</div>
            </div>
          </div>
          <p class="text-xs text-gray-500 mt-4">
            Hybrid algorithm combines multiple approaches for maximum accuracy (±1 cent precision)
          </p>
        </div>

        <!-- Error Display -->
        <div v-if="error" class="card bg-red-50 border-red-200">
          <div class="flex items-center">
            <svg class="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            <span class="text-red-800">{{ error }}</span>
            <button @click="clearError" class="ml-auto text-red-600 hover:text-red-800">
              <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useLogging } from '@/composables/useLogging'
import { AudioCaptureService } from '@/services/audio-capture'
import { tuningWebSocket } from '@/services/tuning-websocket'
import { apiService } from '@/services/api'

// Initialize component logging
const logger = useLogging({ 
  componentName: 'TunerView',
  trackLifecycle: true 
})

// Reactive state
const hasPermission = ref(false)
const isRequestingPermission = ref(false)
const isActive = ref(false)
const currentResult = ref<any>(null)
const error = ref('')
const audioLevel = ref(0)
const processingTime = ref(0)
const connectionStatus = ref('Disconnected')

// Configuration
const targetString = ref<'D' | 'G' | 'B' | 'E' | ''>('')
const sensitivity = ref(0.8)

// Services
let audioCapture: AudioCaptureService | null = null
let audioLevelInterval: number | null = null

// Reference frequencies for baritone ukulele
const referenceFrequencies = ref({
  D: { frequency: 146.83, note: 'D3' },
  G: { frequency: 196.00, note: 'G3' },
  B: { frequency: 246.94, note: 'B3' },
  E: { frequency: 329.63, note: 'E4' }
})

// Computed properties (removed unused isConnected)

/**
 * Request microphone permission
 */
async function requestPermission() {
  isRequestingPermission.value = true
  error.value = ''

  try {
    const granted = await AudioCaptureService.requestPermissions()
    if (granted) {
      hasPermission.value = true
      await initializeServices()
    } else {
      error.value = 'Microphone permission denied. Please allow access and refresh the page.'
    }
  } catch (err) {
    error.value = 'Failed to request microphone permission'
    logger.error('Failed to request microphone permission', { operation: 'requestPermission' }, err as Error)
  } finally {
    isRequestingPermission.value = false
  }
}

/**
 * Initialize audio services
 */
async function initializeServices() {
  try {
    // Initialize audio capture
    audioCapture = new AudioCaptureService({
      sampleRate: 44100,
      bufferSize: 4096,
      channelCount: 1,
      autoGainControl: false,
      noiseSuppression: false,
      echoCancellation: false
    })

    await audioCapture.initialize()

    // Set up audio capture callbacks
    audioCapture.setAudioDataCallback((audioData: Float32Array, sampleRate: number) => {
      if (isActive.value && tuningWebSocket.isConnected()) {
        // Convert Float32Array to regular array for JSON serialization
        const audioArray = Array.from(audioData)
        
        const requestData: any = {
          audioData: audioArray,
          sampleRate,
          sensitivity: sensitivity.value
        }
        
        if (targetString.value) {
          requestData.targetString = targetString.value
        }
        
        tuningWebSocket.sendAudioData(requestData)
      }
    })

    audioCapture.setErrorCallback((errorMsg: string) => {
      error.value = errorMsg
    })

    // Initialize WebSocket connection
    await tuningWebSocket.connect()
    
    // Set up WebSocket callbacks
    tuningWebSocket.setCallbacks({
      onTuningResult: (result) => {
        currentResult.value = result
        processingTime.value = result.processingTime
      },
      onError: (errorMsg) => {
        error.value = errorMsg
      },
      onConnectionChange: (connected) => {
        connectionStatus.value = connected ? 'Connected' : 'Disconnected'
      }
    })

    connectionStatus.value = 'Connected'
    logger.info('Tuner services initialized successfully', { operation: 'initializeTuner' })

  } catch (err) {
    error.value = 'Failed to initialize tuner services'
    logger.error('Failed to initialize tuner services', { operation: 'initializeTuner' }, err as Error)
  }
}

/**
 * Toggle tuning on/off
 */
async function toggleTuning() {
  if (!audioCapture || !hasPermission.value) {
    error.value = 'Audio capture not initialized'
    return
  }

  try {
    if (isActive.value) {
      // Stop tuning
      await audioCapture.stopCapture()
      isActive.value = false
      currentResult.value = null
      
      if (audioLevelInterval) {
        clearInterval(audioLevelInterval)
        audioLevelInterval = null
      }
      
      logger.info('Tuning stopped', { operation: 'toggleTuning', action: 'stop' })
    } else {
      // Start tuning
      await audioCapture.startCapture()
      isActive.value = true
      
      // Start audio level monitoring
      audioLevelInterval = window.setInterval(() => {
        if (audioCapture) {
          audioLevel.value = audioCapture.getAudioLevel()
        }
      }, 100)
      
      logger.info('Tuning started', { operation: 'toggleTuning', action: 'start' })
    }
  } catch (err) {
    error.value = 'Failed to toggle tuning'
    logger.error('Failed to toggle tuning', { operation: 'toggleTuning' }, err as Error)
  }
}

/**
 * Update configuration
 */
function updateConfig() {
  if (tuningWebSocket.isConnected()) {
    const config: any = {
      sensitivity: sensitivity.value
    }
    
    if (targetString.value) {
      config.targetString = targetString.value
    }
    
    tuningWebSocket.configure(config)
  }
}

/**
 * Play reference note
 */
function playReferenceNote(stringName: string) {
  const frequency = referenceFrequencies.value[stringName as keyof typeof referenceFrequencies.value]?.frequency
  if (!frequency) return

  try {
    // Create audio context for reference tone
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
    const oscillator = audioContext.createOscillator()
    const gainNode = audioContext.createGain()

    oscillator.connect(gainNode)
    gainNode.connect(audioContext.destination)

    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime)
    oscillator.type = 'sine'

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1)

    oscillator.start(audioContext.currentTime)
    oscillator.stop(audioContext.currentTime + 1)

    logger.debug('Playing reference tone', { operation: 'playReferenceTone', stringName, frequency })
  } catch (err) {
    logger.error('Failed to play reference tone', { operation: 'playReferenceTone', stringName }, err as Error)
  }
}

/**
 * Get CSS class for string status
 */
function getStringStatusClass(tuning: any): string {
  if (tuning.inTune) {
    return 'bg-green-50 border-green-200'
  } else if (Math.abs(tuning.cents) <= 10) {
    return 'bg-yellow-50 border-yellow-200'
  } else {
    return 'bg-red-50 border-red-200'
  }
}

/**
 * Get tuning recommendation text
 */
function getTuningRecommendationText(recommendation: string): string {
  switch (recommendation) {
    case 'perfect':
      return '✅ Perfect'
    case 'tune_up':
      return '⬆️ Tune up'
    case 'tune_down':
      return '⬇️ Tune down'
    case 'unclear':
      return '❓ Unclear'
    default:
      return recommendation
  }
}

/**
 * Clear error message
 */
function clearError() {
  error.value = ''
}

/**
 * Check initial permissions and setup
 */
async function checkInitialSetup() {
  try {
    // Check if audio capture is supported
    if (!AudioCaptureService.isSupported()) {
      error.value = 'Audio capture not supported in this browser'
      return
    }

    // Check if we already have permission
    const hasExistingPermission = await AudioCaptureService.requestPermissions()
    if (hasExistingPermission) {
      hasPermission.value = true
      await initializeServices()
    }

    // Load tuning reference from API
    try {
      const reference = await apiService.getTuningReference()
      if (reference.tuning) {
        referenceFrequencies.value = reference.tuning
      }
    } catch (err) {
      logger.warn('Failed to load tuning reference from API, using defaults', { operation: 'loadTuningReference' })
    }

  } catch (err) {
    logger.error('Initial setup error', { operation: 'onMounted' }, err as Error)
  }
}

// Lifecycle hooks
onMounted(() => {
  checkInitialSetup()
})

onUnmounted(() => {
  // Clean up resources
  if (isActive.value) {
    audioCapture?.stopCapture()
  }
  
  if (audioLevelInterval) {
    clearInterval(audioLevelInterval)
  }
  
  audioCapture?.destroy()
  tuningWebSocket.disconnect()
  
  logger.info('Tuner view cleaned up', { operation: 'onUnmounted' })
})
</script>
