/**
 * Chord Detection Service
 * Real-time chord progression detection using Tonal.js and Web Audio API
 * Integrates with existing AudioCaptureService for seamless audio analysis
 */

import { Note, Chord, ChordType } from 'tonal';
import { logger } from '@/services/logger';
import type { AudioCaptureService } from '@/services/audio-capture';

export interface ChordDetectionResult {
  chord: string;
  confidence: number;
  notes: string[];
  timestamp: number;
  frequency: number;
  clarity: number;
  audioLevel?: number;
  prominentNotes?: string[];
  rawChroma?: ChromaVector;
}

export interface ChordProgressionResult {
  progression: ChordDetectionResult[];
  key?: string;
  confidence: number;
  timeWindow: number; // seconds
}

export interface ChromaVector {
  C: number;
  Db: number;
  D: number;
  Eb: number;
  E: number;
  F: number;
  Fs: number;
  G: number;
  Ab: number;
  A: number;
  Bb: number;
  B: number;
}

export interface ChordDetectionConfig {
  // Analysis parameters
  fftSize: number;
  hopLength: number;
  chromaThreshold: number;
  
  // Chord detection
  minChordConfidence: number;
  maxChordsToDetect: number;
  
  // Progression analysis
  progressionWindowSize: number; // number of chords to analyze
  keyDetectionEnabled: boolean;
  
  // Performance
  analysisInterval: number; // ms between analyses
  smoothingFactor: number;
}

export type ChordDetectionCallback = (result: ChordDetectionResult) => void;
export type ProgressionDetectionCallback = (result: ChordProgressionResult) => void;

export class ChordDetectionService {
  private audioContext: AudioContext | null = null;
  private analyserNode: AnalyserNode | null = null;
  private audioCapture: AudioCaptureService | null = null;
  
  private isDetecting = false;
  private analysisIntervalId: number | null = null;
  
  private chordHistory: ChordDetectionResult[] = [];
  private chromaHistory: ChromaVector[] = [];
  
  private onChordDetected: ChordDetectionCallback | null = null;
  private onProgressionDetected: ProgressionDetectionCallback | null = null;
  
  private lastDebugLog = 0;

  private readonly defaultConfig: ChordDetectionConfig = {
    fftSize: 8192, // Higher resolution for better chord detection
    hopLength: 2048,
    chromaThreshold: 0.05, // Lower threshold for more sensitive detection
    minChordConfidence: 0.2, // Lower minimum confidence for practice mode
    maxChordsToDetect: 3,
    progressionWindowSize: 4,
    keyDetectionEnabled: true,
    analysisInterval: 200, // 5 times per second for more responsive detection
    smoothingFactor: 0.5, // Less smoothing for more responsive detection
  };

  constructor(
    private config: Partial<ChordDetectionConfig> = {},
    audioCapture?: AudioCaptureService
  ) {
    this.config = { ...this.defaultConfig, ...config };
    this.audioCapture = audioCapture || null;
  }

  /**
   * Initialize chord detection with audio capture service
   */
  async initialize(audioCapture?: AudioCaptureService): Promise<void> {
    try {
      if (audioCapture) {
        this.audioCapture = audioCapture;
      }

      if (!this.audioCapture) {
        throw new Error('AudioCaptureService is required for chord detection');
      }

      // Get audio context from the capture service
      const captureAudioContext = (this.audioCapture as any).getAudioContext();
      if (!captureAudioContext) {
        throw new Error('AudioCaptureService must be initialized and started first');
      }

      this.audioContext = captureAudioContext;

      // Create dedicated analyser for chord detection
      this.analyserNode = this.audioContext.createAnalyser();
      this.analyserNode.fftSize = this.config.fftSize!;
      this.analyserNode.smoothingTimeConstant = 1 - this.config.smoothingFactor!;
      this.analyserNode.minDecibels = -90;
      this.analyserNode.maxDecibels = -10;

      // Connect to the existing audio pipeline
      const sourceNode = (this.audioCapture as any).getSourceNode();
      if (sourceNode) {
        sourceNode.connect(this.analyserNode);
      } else {
        throw new Error('AudioCaptureService source node not available');
      }

      logger.info('Chord detection service initialized', {
        service: 'chord-detection',
        fftSize: this.config.fftSize,
        analysisInterval: this.config.analysisInterval,
        minConfidence: this.config.minChordConfidence,
      });

    } catch (error) {
      logger.error('Failed to initialize chord detection service', {
        service: 'chord-detection',
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Start chord detection
   */
  startDetection(): void {
    if (!this.analyserNode || !this.audioContext) {
      throw new Error('Chord detection service not initialized');
    }

    if (this.isDetecting) {
      logger.warn('Chord detection already active');
      return;
    }

    this.isDetecting = true;
    
    // Start analysis loop
    this.analysisIntervalId = window.setInterval(() => {
      this.analyzeAudio();
    }, this.config.analysisInterval);

    logger.info('Started chord detection', {
      service: 'chord-detection',
      analysisInterval: this.config.analysisInterval,
    });
  }

  /**
   * Stop chord detection
   */
  stopDetection(): void {
    this.isDetecting = false;

    if (this.analysisIntervalId) {
      clearInterval(this.analysisIntervalId);
      this.analysisIntervalId = null;
    }

    logger.info('Stopped chord detection', {
      service: 'chord-detection',
      historyLength: this.chordHistory.length,
    });
  }

  /**
   * Main audio analysis function
   */
  private analyzeAudio(): void {
    if (!this.analyserNode || !this.isDetecting) return;

    try {
      // Get frequency data
      const bufferLength = this.analyserNode.frequencyBinCount;
      const frequencyData = new Float32Array(bufferLength);
      this.analyserNode.getFloatFrequencyData(frequencyData);

      // Check audio input level
      const audioLevel = this.calculateAudioLevel(frequencyData);
      
      // Debug logging every 5 seconds to avoid spam
      const now = Date.now();
      if (!this.lastDebugLog || now - this.lastDebugLog > 5000) {
        logger.debug('Chord detection audio analysis', {
          service: 'chord-detection',
          audioLevel: audioLevel.toFixed(3),
          isAudioDetected: audioLevel > 0.001,
          bufferLength,
          analyserState: this.analyserNode ? 'active' : 'inactive',
          isDetecting: this.isDetecting,
        });
        this.lastDebugLog = now;
      }

      // Only proceed if we have sufficient audio input
      if (audioLevel < 0.001) {
        // Audio level too low - might need to speak louder or check microphone
        return;
      }

      // Convert to chroma vector
      const chromaVector = this.calculateChromaVector(frequencyData);
      this.chromaHistory.push(chromaVector);

      // Keep history manageable
      if (this.chromaHistory.length > 20) {
        this.chromaHistory.shift();
      }

      // Detect chord from chroma
      const chordResult = this.detectChordFromChroma(chromaVector, audioLevel);
      
      // Always notify listeners with results, even if confidence is low
      if (chordResult) {
        // Add audio level and raw data for UI display
        chordResult.audioLevel = audioLevel;
        chordResult.rawChroma = chromaVector;
        
        // Always notify listeners so UI can show what's being detected
        this.onChordDetected?.(chordResult);
        
        // Only add to history if confidence meets threshold
        if (chordResult.confidence >= this.config.minChordConfidence!) {
          logger.debug('High confidence chord detected', {
            service: 'chord-detection',
            chord: chordResult.chord,
            confidence: chordResult.confidence.toFixed(3),
            audioLevel: audioLevel.toFixed(3),
          });

          this.chordHistory.push(chordResult);
          
          // Keep chord history manageable
          if (this.chordHistory.length > this.config.progressionWindowSize! * 3) {
            this.chordHistory.shift();
          }

          // Analyze progression if we have enough history
          if (this.chordHistory.length >= this.config.progressionWindowSize!) {
            this.analyzeProgression();
          }
        } else if (audioLevel > 0.01) {
          logger.debug('Low confidence chord detected', {
            service: 'chord-detection',
            chord: chordResult.chord || 'unknown',
            confidence: chordResult.confidence.toFixed(3),
            audioLevel: audioLevel.toFixed(3),
            prominentNotes: chordResult.prominentNotes?.join(', ') || 'none',
          });
        }
      }

    } catch (error) {
      logger.error('Error during chord analysis', {
        service: 'chord-detection',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Calculate chroma vector from frequency data
   */
  private calculateChromaVector(frequencyData: Float32Array): ChromaVector {
    const sampleRate = this.audioContext!.sampleRate;
    const chromaVector: ChromaVector = {
      C: 0, Db: 0, D: 0, Eb: 0, E: 0, F: 0,
      Fs: 0, G: 0, Ab: 0, A: 0, Bb: 0, B: 0
    };

    const chromaKeys = Object.keys(chromaVector) as (keyof ChromaVector)[];

    // Map frequency bins to chroma classes
    for (let i = 0; i < frequencyData.length; i++) {
      const frequency = (i * sampleRate) / (2 * frequencyData.length);
      
      // Skip very low and very high frequencies
      if (frequency < 80 || frequency > 2000) continue;

      const magnitude = Math.pow(10, frequencyData[i] / 20); // Convert from dB
      
      if (magnitude > this.config.chromaThreshold!) {
        const noteNumber = this.frequencyToMidi(frequency);
        const chroma = noteNumber % 12;
        const chromaKey = chromaKeys[chroma];
        
        if (chromaKey) {
          chromaVector[chromaKey] += magnitude;
        }
      }
    }

    // Normalize chroma vector
    const maxValue = Math.max(...Object.values(chromaVector));
    if (maxValue > 0) {
      for (const key of chromaKeys) {
        chromaVector[key] /= maxValue;
      }
    }

    return chromaVector;
  }

  /**
   * Detect chord from chroma vector
   */
  private detectChordFromChroma(chroma: ChromaVector, audioLevel: number = 0): ChordDetectionResult | null {
    const chromaKeys = Object.keys(chroma) as (keyof ChromaVector)[];
    
    // Find prominent notes (above threshold)
    const prominentNotes = chromaKeys
      .filter(key => chroma[key] > this.config.chromaThreshold!)
      .map(key => this.chromaKeyToNote(key))
      .sort();

    // For interactive display, also get all audible notes (lower threshold)
    const allAudibleNotes = chromaKeys
      .filter(key => chroma[key] > 0.02) // Much lower threshold for display
      .map(key => ({ note: this.chromaKeyToNote(key), strength: chroma[key] }))
      .sort((a, b) => b.strength - a.strength)
      .map(item => item.note);

    // Always return something if there's audio, even if no clear chord
    if (audioLevel < 0.001) {
      return null; // No audio input
    }

    let bestChord = 'Unknown';
    let chordNotes: string[] = [];
    let confidence = 0;

    if (prominentNotes.length >= 2) {
      try {
        // Use Tonal.js to detect possible chords
        const detectedChords = Chord.detect(prominentNotes);
        
        if (detectedChords.length > 0) {
          bestChord = detectedChords[0];
          chordNotes = Chord.get(bestChord).notes;
          confidence = this.calculateChordConfidence(chroma, chordNotes);
        }
      } catch (error) {
        logger.debug('Error detecting chord from chroma', {
          service: 'chord-detection',
          prominentNotes,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    // If no chord detected but we have audible notes, show the strongest notes
    if (confidence < 0.1 && allAudibleNotes.length > 0) {
      bestChord = allAudibleNotes.slice(0, 3).join(' + '); // Show up to 3 strongest notes
      confidence = Math.min(0.3, audioLevel * 10); // Base confidence on audio level
    }

    // Get fundamental frequency for the chord
    const fundamentalFreq = this.estimateFundamentalFrequency(chroma);

    return {
      chord: bestChord,
      confidence,
      notes: chordNotes.length > 0 ? chordNotes : allAudibleNotes.slice(0, 4),
      timestamp: Date.now(),
      frequency: fundamentalFreq,
      clarity: confidence,
      prominentNotes: allAudibleNotes, // Include all audible notes for UI
    };
  }

  /**
   * Analyze chord progression
   */
  private analyzeProgression(): void {
    if (this.chordHistory.length < this.config.progressionWindowSize!) {
      return;
    }

    const recentChords = this.chordHistory.slice(-this.config.progressionWindowSize!);
    
    // Simple progression analysis - can be enhanced
    const progression = recentChords.filter((chord, index, array) => {
      // Remove duplicate consecutive chords
      return index === 0 || chord.chord !== array[index - 1].chord;
    });

    if (progression.length >= 2) {
      const avgConfidence = progression.reduce((sum, chord) => sum + chord.confidence, 0) / progression.length;
      
      const progressionResult: ChordProgressionResult = {
        progression,
        confidence: avgConfidence,
        timeWindow: this.config.progressionWindowSize! * (this.config.analysisInterval! / 1000),
      };

      // Detect key if enabled
      if (this.config.keyDetectionEnabled) {
        progressionResult.key = this.detectKey(progression);
      }

      this.onProgressionDetected?.(progressionResult);
    }
  }

  /**
   * Simple key detection from chord progression
   */
  private detectKey(progression: ChordDetectionResult[]): string | undefined {
    // This is a simplified key detection - can be enhanced with music theory
    const chordRoots = progression.map(chord => {
      const chordInfo = Chord.get(chord.chord);
      return chordInfo.tonic || '';
    }).filter(Boolean);

    if (chordRoots.length === 0) return undefined;

    // Find most common root note as a simple key estimate
    const rootCounts: Record<string, number> = {};
    chordRoots.forEach(root => {
      rootCounts[root] = (rootCounts[root] || 0) + 1;
    });

    const mostCommonRoot = Object.keys(rootCounts).reduce((a, b) => 
      rootCounts[a] > rootCounts[b] ? a : b
    );

    return `${mostCommonRoot} major`; // Simple assumption - can be enhanced
  }

  /**
   * Calculate overall audio input level
   */
  private calculateAudioLevel(frequencyData: Float32Array): number {
    let sum = 0;
    let count = 0;
    
    // Focus on frequency range relevant for musical instruments (80Hz - 2000Hz)
    const sampleRate = this.audioContext!.sampleRate;
    const binSize = sampleRate / (2 * frequencyData.length);
    
    for (let i = 0; i < frequencyData.length; i++) {
      const frequency = i * binSize;
      if (frequency >= 80 && frequency <= 2000) {
        // Convert from dB to linear scale
        const magnitude = Math.pow(10, frequencyData[i] / 20);
        sum += magnitude;
        count++;
      }
    }
    
    return count > 0 ? sum / count : 0;
  }

  /**
   * Helper functions
   */
  private chromaKeyToNote(chromaKey: keyof ChromaVector): string {
    const mapping: Record<keyof ChromaVector, string> = {
      C: 'C', Db: 'Db', D: 'D', Eb: 'Eb', E: 'E', F: 'F',
      Fs: 'F#', G: 'G', Ab: 'Ab', A: 'A', Bb: 'Bb', B: 'B'
    };
    return mapping[chromaKey];
  }

  private frequencyToMidi(frequency: number): number {
    return 12 * Math.log2(frequency / 440) + 69;
  }

  private calculateChordConfidence(chroma: ChromaVector, chordNotes: string[]): number {
    if (chordNotes.length === 0) return 0;

    let matchSum = 0;
    let totalSum = 0;

    const chromaKeys = Object.keys(chroma) as (keyof ChromaVector)[];
    
    for (const key of chromaKeys) {
      const note = this.chromaKeyToNote(key);
      const chromaValue = chroma[key];
      
      totalSum += chromaValue;
      
      if (chordNotes.includes(note)) {
        matchSum += chromaValue;
      }
    }

    return totalSum > 0 ? matchSum / totalSum : 0;
  }

  private estimateFundamentalFrequency(chroma: ChromaVector): number {
    // Find the strongest chroma component and estimate its frequency
    const chromaKeys = Object.keys(chroma) as (keyof ChromaVector)[];
    let maxChroma = 0;
    let maxKey: keyof ChromaVector = 'C';

    for (const key of chromaKeys) {
      if (chroma[key] > maxChroma) {
        maxChroma = chroma[key];
        maxKey = key;
      }
    }

    // Convert chroma key to approximate frequency (assuming octave 4)
    const noteFrequencies: Record<keyof ChromaVector, number> = {
      C: 261.63, Db: 277.18, D: 293.66, Eb: 311.13, E: 329.63, F: 349.23,
      Fs: 369.99, G: 392.00, Ab: 415.30, A: 440.00, Bb: 466.16, B: 493.88
    };

    return noteFrequencies[maxKey];
  }

  /**
   * Set callbacks
   */
  setChordDetectionCallback(callback: ChordDetectionCallback): void {
    this.onChordDetected = callback;
  }

  setProgressionDetectionCallback(callback: ProgressionDetectionCallback): void {
    this.onProgressionDetected = callback;
  }

  /**
   * Get current state
   */
  isActive(): boolean {
    return this.isDetecting;
  }

  getChordHistory(): ChordDetectionResult[] {
    return [...this.chordHistory];
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.stopDetection();

    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }

    this.chordHistory = [];
    this.chromaHistory = [];
    this.audioContext = null;
    this.audioCapture = null;

    logger.info('Chord detection service destroyed', {
      service: 'chord-detection',
    });
  }
}
