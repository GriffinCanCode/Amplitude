<template>
  <div class="fret-calibration card">
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-lg font-semibold text-gray-900">Fret Detection Calibration</h3>
      <button
        @click="isExpanded = !isExpanded"
        class="p-2 text-gray-500 hover:text-gray-700 transition-colors"
        :title="isExpanded ? 'Collapse' : 'Expand'"
      >
        <svg class="w-5 h-5 transition-transform" :class="{ 'rotate-180': isExpanded }" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd"/>
        </svg>
      </button>
    </div>

    <div v-if="isExpanded" class="space-y-4">
      <!-- Current Detection Info -->
      <div class="bg-gray-50 rounded-lg p-4">
        <h4 class="font-medium text-gray-900 mb-3">Current Detection</h4>
        <div class="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span class="text-gray-600">Detected Fret:</span>
            <span class="ml-2 font-mono font-bold text-lg" :class="{
              'text-green-600': lastDetectedFret !== null,
              'text-gray-400': lastDetectedFret === null
            }">
              {{ lastDetectedFret !== null ? lastDetectedFret : 'None' }}
            </span>
          </div>
          <div>
            <span class="text-gray-600">Confidence:</span>
            <span class="ml-2 font-mono" :class="{
              'text-green-600': lastConfidence > 0.8,
              'text-yellow-600': lastConfidence > 0.5 && lastConfidence <= 0.8,
              'text-red-600': lastConfidence <= 0.5
            }">
              {{ lastConfidence ? Math.round(lastConfidence * 100) + '%' : '0%' }}
            </span>
          </div>
          <div>
            <span class="text-gray-600">Relative X:</span>
            <span class="ml-2 font-mono">{{ lastRelativeX?.toFixed(3) || '0.000' }}</span>
          </div>
          <div>
            <span class="text-gray-600">String:</span>
            <span class="ml-2 font-mono">{{ lastDetectedString || 'None' }}</span>
          </div>
        </div>
      </div>

      <!-- Quick Calibration -->
      <div class="bg-blue-50 rounded-lg p-4">
        <h4 class="font-medium text-blue-900 mb-3">Quick Calibration</h4>
        <div class="space-y-3">
          <div class="flex items-center space-x-4">
            <label class="text-sm font-medium text-blue-800 w-24">Current Fret:</label>
            <select 
              v-model="actualFret" 
              class="px-3 py-1 border border-blue-200 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="0">Open (0)</option>
              <option v-for="fret in 12" :key="fret" :value="fret">{{ fret }}</option>
            </select>
            <button
              @click="calibrateFret"
              :disabled="!canCalibrate"
              class="px-4 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Calibrate
            </button>
          </div>
          <p class="text-xs text-blue-700">
            Place your finger on the fret above, select the correct fret number, then click Calibrate.
          </p>
        </div>
      </div>

      <!-- Fret Boundary Adjustments -->
      <div class="space-y-3">
        <h4 class="font-medium text-gray-900">Fine-tune Fret Boundaries</h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="(boundary, index) in fretBoundaries"
            :key="index"
            class="space-y-2"
          >
            <label class="block text-xs font-medium text-gray-700">
              Fret {{ index + 1 }}
            </label>
            <div class="flex items-center space-x-2">
              <input
                v-model.number="fretBoundaries[index]"
                type="range"
                :min="index === 0 ? 0.05 : fretBoundaries[index - 1] + 0.01"
                :max="index === fretBoundaries.length - 1 ? 0.95 : fretBoundaries[index + 1] - 0.01"
                step="0.01"
                class="flex-1"
                @input="updateFretBoundary(index, $event.target.value)"
              />
              <span class="text-xs font-mono w-12 text-gray-600">
                {{ boundary.toFixed(2) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Reset and Actions -->
      <div class="flex items-center justify-between pt-4 border-t border-gray-200">
        <div class="flex space-x-3">
          <button
            @click="resetToDefault"
            class="px-3 py-1 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
          >
            Reset to Default
          </button>
          <button
            @click="saveCalibration"
            class="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
          >
            Save Calibration
          </button>
        </div>
        <div class="text-xs text-gray-500">
          {{ calibrationCount }} calibration points saved
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { ComputerVisionResult } from '@/types';
import { useLogging } from '@/composables/useLogging';

interface Props {
  visionResult?: ComputerVisionResult | null;
}

const props = withDefaults(defineProps<Props>(), {
  visionResult: null
});

const emit = defineEmits<{
  calibrationUpdated: [boundaries: number[]];
}>();

const componentLogger = useLogging({ componentName: 'FretCalibration' });

// State
const isExpanded = ref(false);
const actualFret = ref(1);
const calibrationCount = ref(0);

// Current detection state
const lastDetectedFret = ref<number | null>(null);
const lastDetectedString = ref<string | null>(null);
const lastConfidence = ref<number>(0);
const lastRelativeX = ref<number | null>(null);

// Default fret boundaries (improved from analysis)
// Based on user feedback, fret 2 detection improved
const defaultBoundaries = [
  0.08, 0.22, 0.32, 0.40, 0.47, 0.54, 0.60, 0.66, 0.71, 0.76, 0.81, 0.86
];

const fretBoundaries = ref([...defaultBoundaries]);

// Computed properties
const canCalibrate = computed(() => {
  return lastDetectedFret.value !== null && lastRelativeX.value !== null;
});

// Watch for vision result changes
watch(() => props.visionResult, (newResult) => {
  if (newResult?.fretPositions && newResult.fretPositions.length > 0) {
    // Get the most confident detection
    const bestDetection = newResult.fretPositions.reduce((best, current) => 
      current.confidence > best.confidence ? current : best
    );
    
    lastDetectedFret.value = bestDetection.fret;
    lastDetectedString.value = bestDetection.string;
    lastConfidence.value = bestDetection.confidence;
    lastRelativeX.value = bestDetection.fingerPosition.x; // This should be the relative X position
  } else {
    lastDetectedFret.value = null;
    lastDetectedString.value = null;
    lastConfidence.value = 0;
    lastRelativeX.value = null;
  }
}, { immediate: true });

// Methods
const calibrateFret = (): void => {
  if (!canCalibrate.value || lastRelativeX.value === null) return;

  const targetFret = actualFret.value;
  const detectedX = lastRelativeX.value;

  componentLogger.info('Calibrating fret', {
    targetFret,
    detectedX: detectedX.toFixed(3),
    currentBoundary: targetFret > 0 ? fretBoundaries.value[targetFret - 1]?.toFixed(3) : 'N/A'
  });

  if (targetFret === 0) {
    // For open string, we don't adjust boundaries but log the position
    componentLogger.info('Open string calibration point', { relativeX: detectedX });
  } else if (targetFret <= fretBoundaries.value.length) {
    // Adjust the boundary for this fret
    const boundaryIndex = targetFret - 1;
    const adjustment = detectedX * 0.3 + fretBoundaries.value[boundaryIndex] * 0.7; // Weighted average
    fretBoundaries.value[boundaryIndex] = Math.max(0.01, Math.min(0.99, adjustment));
    
    // Ensure boundaries are in ascending order
    for (let i = 1; i < fretBoundaries.value.length; i++) {
      if (fretBoundaries.value[i] <= fretBoundaries.value[i - 1]) {
        fretBoundaries.value[i] = fretBoundaries.value[i - 1] + 0.01;
      }
    }
    
    calibrationCount.value++;
    emit('calibrationUpdated', [...fretBoundaries.value]);
    
    componentLogger.info('Fret boundary updated', {
      fret: targetFret,
      newBoundary: fretBoundaries.value[boundaryIndex].toFixed(3),
      calibrationCount: calibrationCount.value
    });
  }
};

const updateFretBoundary = (index: number, value: string): void => {
  const numValue = parseFloat(value);
  if (!isNaN(numValue)) {
    fretBoundaries.value[index] = numValue;
    emit('calibrationUpdated', [...fretBoundaries.value]);
  }
};

const resetToDefault = (): void => {
  fretBoundaries.value = [...defaultBoundaries];
  calibrationCount.value = 0;
  emit('calibrationUpdated', [...fretBoundaries.value]);
  componentLogger.info('Fret boundaries reset to default');
};

const saveCalibration = (): void => {
  // Save to localStorage for persistence
  try {
    localStorage.setItem('fret-calibration', JSON.stringify({
      boundaries: fretBoundaries.value,
      count: calibrationCount.value,
      timestamp: Date.now()
    }));
    componentLogger.info('Calibration saved to localStorage');
  } catch (error) {
    componentLogger.error('Failed to save calibration', { error });
  }
};

// Load saved calibration on mount
const loadSavedCalibration = (): void => {
  try {
    const saved = localStorage.getItem('fret-calibration');
    if (saved) {
      const data = JSON.parse(saved);
      if (data.boundaries && Array.isArray(data.boundaries) && data.boundaries.length === 12) {
        fretBoundaries.value = data.boundaries;
        calibrationCount.value = data.count || 0;
        emit('calibrationUpdated', [...fretBoundaries.value]);
        componentLogger.info('Loaded saved calibration', { count: calibrationCount.value });
      }
    }
  } catch (error) {
    componentLogger.warn('Failed to load saved calibration', { error });
  }
};

// Load calibration on component mount
loadSavedCalibration();
</script>

<style scoped>
/* Custom range slider styling */
input[type="range"] {
  background: #e5e7eb;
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
  border: 2px solid white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

input[type="range"]::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #3b82f6;
  cursor: pointer;
  border: 2px solid white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
</style>
