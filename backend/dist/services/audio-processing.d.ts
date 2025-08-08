import type { AudioProcessingService, PitchDetectionResult, TuningAnalysis } from '../types/index.js';
/**
 * Baritone Ukulele Standard Tuning Frequencies (Hz)
 * Research-verified exact frequencies for 100% accuracy
 */
export declare const BARITONE_UKULELE_TUNING: {
    readonly D: {
        readonly frequency: 146.83;
        readonly note: "D3";
        readonly string: "D";
    };
    readonly G: {
        readonly frequency: 196;
        readonly note: "G3";
        readonly string: "G";
    };
    readonly B: {
        readonly frequency: 246.94;
        readonly note: "B3";
        readonly string: "B";
    };
    readonly E: {
        readonly frequency: 329.63;
        readonly note: "E4";
        readonly string: "E";
    };
};
/**
 * Advanced Audio Processing Service
 * Implements hybrid pitch detection for maximum accuracy
 *
 * Algorithm Strategy:
 * 1. Primary: YIN algorithm (97% accuracy from research)
 * 2. Secondary: Enhanced Autocorrelation with trimming
 * 3. Validation: FFT-based harmonic analysis
 * 4. Target: ±1 cent precision
 */
export declare class AdvancedAudioProcessingService implements AudioProcessingService {
    private readonly CENT_PRECISION;
    private readonly MIN_FREQUENCY;
    private readonly MAX_FREQUENCY;
    private readonly CONFIDENCE_THRESHOLD;
    /**
     * Main pitch analysis method using hybrid approach
     * Now with intelligent caching for improved performance
     */
    analyzePitch(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    /**
     * Detect tuning for all ukulele strings
     * Now with caching for consistent results
     */
    detectTuning(audioData: number[], sampleRate: number): Promise<TuningAnalysis[]>;
    /**
     * Internal tuning detection logic
     */
    private performTuningDetection;
    /**
     * Calculate cents deviation between frequencies
     * Formula: cents = 1200 * log2(f1/f2)
     */
    calculateCents(frequency: number, targetFrequency: number): number;
    /**
     * YIN Algorithm Implementation
     * Based on "YIN, a fundamental frequency estimator for speech and music" (2002)
     * Enhanced with 2025 optimizations
     */
    yinPitchDetection(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    /**
     * Enhanced Autocorrelation with Trimming
     * Based on dalatant's algorithm (90% error reduction from research)
     */
    autocorrelationPitchDetection(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    /**
     * Hybrid Pitch Detection
     * Combines YIN, Autocorrelation, and FFT for maximum accuracy
     */
    hybridPitchDetection(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    /**
     * FFT-based pitch detection for validation
     */
    private fftPitchDetection;
    /**
     * Audio preprocessing for better analysis
     */
    private preprocessAudio;
    /**
     * Simple high-pass filter
     */
    private highPassFilter;
    /**
     * Validate frequency is within reasonable range
     */
    private validateFrequency;
    /**
     * Convert frequency to musical note
     */
    private frequencyToNote;
    /**
     * Get tuning recommendation based on cents deviation
     */
    private getTuningRecommendation;
}
//# sourceMappingURL=audio-processing.d.ts.map