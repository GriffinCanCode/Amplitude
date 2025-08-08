<template>
  <div class="fretboard-container">
    <!-- Header with Instructions -->
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-lg font-semibold text-gray-900">Fretboard Guide</h3>
      <div v-if="showProximityWarning" class="flex items-center space-x-2 text-warning-600">
        <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
        </svg>
        <span class="text-sm font-medium">Move closer to your ukulele</span>
      </div>
    </div>

    <!-- Current Chord Display -->
    <div v-if="currentChord" class="mb-4 p-3 bg-primary-50 rounded-lg border border-primary-200">
      <div class="flex items-center justify-between">
        <div>
          <span class="text-sm text-primary-600 font-medium">Current Chord:</span>
          <span class="ml-2 text-lg font-bold text-primary-800">{{ currentChord.name }}</span>
        </div>
        <div v-if="currentChord.difficulty" class="badge" :class="{
          'difficulty-beginner': currentChord.difficulty === 'beginner',
          'difficulty-intermediate': currentChord.difficulty === 'intermediate', 
          'difficulty-advanced': currentChord.difficulty === 'advanced'
        }">
          {{ currentChord.difficulty }}
        </div>
      </div>
    </div>

    <!-- Fretboard Visualization -->
    <div class="fretboard bg-gradient-to-b from-amber-100 to-amber-200 rounded-xl p-6 border border-amber-300 shadow-inner">
      <!-- Nut -->
      <div class="nut bg-gray-800 h-2 rounded-sm mb-4 relative">
        <div class="absolute -top-1 -bottom-1 left-0 right-0 bg-gray-900 rounded-sm"></div>
      </div>

      <!-- Fretboard Grid -->
      <div class="fretboard-grid relative">
        <!-- Strings (horizontal lines) -->
        <div class="strings-container absolute inset-0">
          <div 
            v-for="(stringName, stringIndex) in strings" 
            :key="stringName"
            class="string-line absolute left-0 right-0 bg-gray-600 rounded-full"
            :style="{
              top: `${(stringIndex * 25) + 12.5}%`,
              height: `${getStringThickness(stringIndex)}px`
            }"
          >
            <!-- String label -->
            <div class="absolute -left-8 top-1/2 transform -translate-y-1/2 text-sm font-semibold text-gray-700">
              {{ stringName }}
            </div>
          </div>
        </div>

        <!-- Frets (vertical lines) -->
        <div class="frets-container absolute inset-0">
          <div 
            v-for="fretNumber in 12" 
            :key="fretNumber"
            class="fret-line absolute top-0 bottom-0 bg-gray-400"
            :style="{
              left: `${getFretPosition(fretNumber)}%`,
              width: '2px'
            }"
          >
            <!-- Fret number -->
            <div class="absolute -bottom-6 left-1/2 transform -translate-x-1/2 text-xs text-gray-600 font-medium">
              {{ fretNumber }}
            </div>
          </div>
        </div>

        <!-- Fret Position Indicators -->
        <div class="fret-positions absolute inset-0">
          <!-- Expected fret positions (what should be pressed) -->
          <div
            v-for="expectedFret in expectedFrets"
            :key="`expected-${expectedFret.string}-${expectedFret.fret}`"
            class="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            :style="{
              left: `${getFretPosition(expectedFret.fret - 0.5)}%`,
              top: `${getStringPosition(expectedFret.string)}%`
            }"
          >
            <!-- Highlighted fret position -->
            <div class="expected-fret-indicator relative">
              <div class="w-8 h-8 bg-accent-500 rounded-full animate-pulse shadow-lg border-2 border-white">
                <div class="absolute inset-0 bg-accent-400 rounded-full animate-ping"></div>
              </div>
              <!-- Finger number if available -->
              <div v-if="getFingerNumber(expectedFret)" 
                   class="absolute inset-0 flex items-center justify-center text-white text-sm font-bold">
                {{ getFingerNumber(expectedFret) }}
              </div>
            </div>
            
            <!-- Instruction tooltip -->
            <div class="absolute -top-10 left-1/2 transform -translate-x-1/2 bg-accent-600 text-white text-xs px-2 py-1 rounded whitespace-nowrap">
              Press {{ expectedFret.string }}{{ expectedFret.fret }}
            </div>
          </div>

          <!-- Detected finger positions (where fingers actually are) -->
          <div
            v-for="(detectedFret, index) in detectedFrets"
            :key="`detected-${index}`"
            class="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            :style="{
              left: `${getFretPosition(detectedFret.fret - 0.5)}%`,
              top: `${getStringPosition(detectedFret.string)}%`
            }"
          >
            <!-- Detected finger position -->
            <div class="detected-fret-indicator relative">
              <div 
                class="w-6 h-6 rounded-full border-2 shadow-md"
                :class="{
                  'bg-green-400 border-green-600': isCorrectPosition(detectedFret),
                  'bg-yellow-400 border-yellow-600': isClosePosition(detectedFret),
                  'bg-red-400 border-red-600': !isCorrectPosition(detectedFret) && !isClosePosition(detectedFret)
                }"
                :style="{ opacity: 0.3 + (detectedFret.confidence * 0.7) }"
              >
              </div>
              
              <!-- Confidence indicator -->
              <div class="absolute -bottom-6 left-1/2 transform -translate-x-1/2 text-xs text-gray-600">
                {{ Math.round(detectedFret.confidence * 100) }}%
              </div>
            </div>
          </div>
        </div>

        <!-- Position markers (3rd, 5th, 7th, 9th frets) -->
        <div class="position-markers absolute inset-0 pointer-events-none">
          <div
            v-for="markerFret in [3, 5, 7, 9]"
            :key="`marker-${markerFret}`"
            class="absolute top-1/2 transform -translate-x-1/2 -translate-y-1/2"
            :style="{ left: `${getFretPosition(markerFret - 0.5)}%` }"
          >
            <div class="w-3 h-3 bg-gray-300 rounded-full opacity-60"></div>
          </div>
          <!-- Double marker at 12th fret -->
          <div class="absolute top-1/3 transform -translate-x-1/2 -translate-y-1/2" :style="{ left: `${getFretPosition(11.5)}%` }">
            <div class="w-2 h-2 bg-gray-300 rounded-full opacity-60"></div>
          </div>
          <div class="absolute top-2/3 transform -translate-x-1/2 -translate-y-1/2" :style="{ left: `${getFretPosition(11.5)}%` }">
            <div class="w-2 h-2 bg-gray-300 rounded-full opacity-60"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Instructions -->
    <div class="mt-4 space-y-2 text-sm text-gray-600">
      <div class="flex items-center space-x-2">
        <div class="w-4 h-4 bg-accent-500 rounded-full animate-pulse"></div>
        <span>Press these frets</span>
      </div>
      <div class="flex items-center space-x-2">
        <div class="w-4 h-4 bg-green-400 rounded-full"></div>
        <span>Correct finger position</span>
      </div>
      <div class="flex items-center space-x-2">
        <div class="w-4 h-4 bg-yellow-400 rounded-full"></div>
        <span>Close, but not quite</span>
      </div>
      <div class="flex items-center space-x-2">
        <div class="w-4 h-4 bg-red-400 rounded-full"></div>
        <span>Wrong position</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ComputerVisionResult } from '@/types';
import type { Chord } from '@/types/api';
import type { FretAnalysis } from '@/services/mediapipe/types';

interface ExpectedFret {
  string: 'D' | 'G' | 'B' | 'E';
  fret: number;
  finger?: number;
}

interface Props {
  currentChord?: Chord | null;
  expectedFrets?: ExpectedFret[];
  visionResult?: ComputerVisionResult | null;
  proximityThreshold?: number;
}

const props = withDefaults(defineProps<Props>(), {
  currentChord: null,
  expectedFrets: () => [],
  visionResult: null,
  proximityThreshold: 0.6
});

// Ukulele strings from low to high
const strings = ['D', 'G', 'B', 'E'];

// Computed properties
const detectedFrets = computed((): FretAnalysis[] => {
  return props.visionResult?.fretPositions || [];
});

const showProximityWarning = computed((): boolean => {
  if (!props.visionResult) return true;
  return !props.visionResult.instrumentDetected || 
         props.visionResult.confidence < props.proximityThreshold;
});

// Methods
const getFretPosition = (fretNumber: number): number => {
  // Logarithmic spacing for realistic fret positions
  const fretPositions = [
    0,    // Open
    8.33, // 1st fret
    15.47, // 2nd fret
    22.22, // 3rd fret
    28.57, // 4th fret
    34.52, // 5th fret
    40.08, // 6th fret
    45.24, // 7th fret
    50.00, // 8th fret
    54.37, // 9th fret
    58.33, // 10th fret
    61.90, // 11th fret
    65.08, // 12th fret
  ];
  
  if (fretNumber <= 0) return fretPositions[0];
  if (fretNumber >= fretPositions.length) return fretPositions[fretPositions.length - 1];
  
  // Interpolate for fractional fret positions
  const lowerFret = Math.floor(fretNumber);
  const upperFret = Math.ceil(fretNumber);
  const fraction = fretNumber - lowerFret;
  
  const lowerPos = fretPositions[lowerFret] || 0;
  const upperPos = fretPositions[upperFret] || fretPositions[fretPositions.length - 1];
  
  return lowerPos + (upperPos - lowerPos) * fraction;
};

const getStringPosition = (stringName: string): number => {
  const stringIndex = strings.indexOf(stringName as 'D' | 'G' | 'B' | 'E');
  if (stringIndex === -1) return 50;
  
  // Convert string index to percentage position (12.5%, 37.5%, 62.5%, 87.5%)
  return (stringIndex * 25) + 12.5;
};

const getStringThickness = (stringIndex: number): number => {
  // Different thicknesses for different strings (D is thickest, E is thinnest)
  const thicknesses = [3, 2.5, 2, 1.5];
  return thicknesses[stringIndex] || 2;
};

const getFingerNumber = (expectedFret: ExpectedFret): number | null => {
  if (props.currentChord && props.currentChord.fingers) {
    const stringIndex = strings.indexOf(expectedFret.string);
    return props.currentChord.fingers[stringIndex] || null;
  }
  return expectedFret.finger || null;
};

const isCorrectPosition = (detectedFret: FretAnalysis): boolean => {
  return props.expectedFrets.some(expected => 
    expected.string === detectedFret.string && 
    Math.abs(expected.fret - detectedFret.fret) <= 0.5 &&
    detectedFret.confidence > 0.7
  );
};

const isClosePosition = (detectedFret: FretAnalysis): boolean => {
  return props.expectedFrets.some(expected => 
    expected.string === detectedFret.string && 
    Math.abs(expected.fret - detectedFret.fret) <= 1 &&
    Math.abs(expected.fret - detectedFret.fret) > 0.5 &&
    detectedFret.confidence > 0.5
  );
};
</script>

<style scoped>
.fretboard-container {
  @apply w-full max-w-4xl mx-auto;
}

.fretboard {
  min-height: 200px;
  position: relative;
}

.fretboard-grid {
  height: 120px;
  margin: 0 2rem;
}

.string-line {
  z-index: 1;
}

.fret-line {
  z-index: 2;
}

.expected-fret-indicator {
  z-index: 10;
}

.detected-fret-indicator {
  z-index: 9;
}

.position-markers {
  z-index: 3;
}

/* Animation for expected frets */
.expected-fret-indicator .animate-pulse {
  animation: fret-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

@keyframes fret-pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.7;
    transform: scale(1.1);
  }
}

/* Gradient background for wood effect */
.fretboard {
  background: linear-gradient(135deg, 
    #fbbf24 0%, 
    #f59e0b 25%, 
    #d97706 50%, 
    #b45309 75%, 
    #92400e 100%
  );
}

/* String shadows for depth */
.string-line {
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

/* Fret wire effect */
.fret-line {
  background: linear-gradient(to bottom, #e5e7eb, #9ca3af, #e5e7eb);
  box-shadow: 0 0 1px rgba(0, 0, 0, 0.5);
}
</style>
