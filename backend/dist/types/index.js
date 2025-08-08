import { z } from 'zod';
// Core domain types
export const ChordSchema = z.object({
    name: z.string(),
    frets: z.array(z.number().min(-1).max(24)), // -1 for muted strings
    fingers: z.array(z.number().min(0).max(4)), // 0 for open, 1-4 for fingers
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
});
export const ChordProgressionSchema = z.object({
    id: z.string().uuid(),
    name: z.string(),
    pattern: z.array(z.string()),
    key: z.string(),
    commonKeys: z.array(z.string()),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
    description: z.string().optional(),
});
export const TabLineSchema = z.object({
    string: z.enum(['D', 'G', 'B', 'E']), // Baritone ukulele strings
    frets: z.array(z.number().min(-1).max(24)),
    timing: z.array(z.number()).optional(),
    techniques: z.array(z.enum(['strum', 'pick', 'hammer', 'pull', 'slide', 'bend'])).optional(),
});
export const SongSchema = z.object({
    id: z.string().uuid(),
    title: z.string(),
    artist: z.string(),
    key: z.string(),
    tempo: z.number().min(60).max(200),
    timeSignature: z.tuple([z.number(), z.number()]).default([4, 4]),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
    progression: z.array(z.string()),
    tabs: z.array(TabLineSchema),
    chords: z.array(ChordSchema),
    duration: z.number().positive().optional(),
    tags: z.array(z.string()).default([]),
    createdAt: z.date().default(() => new Date()),
    updatedAt: z.date().default(() => new Date()),
});
export const TuningSchema = z.object({
    string: z.enum(['D', 'G', 'B', 'E']),
    frequency: z.number().positive(),
    note: z.string(),
    octave: z.number().min(2).max(7),
    cents: z.number().min(-50).max(50), // Deviation from perfect pitch
});
export const PitchDetectionResultSchema = z.object({
    frequency: z.number().positive(),
    confidence: z.number().min(0).max(1),
    clarity: z.number().min(0).max(1),
    cents: z.number(),
    note: z.string(),
    octave: z.number(),
    algorithm: z.enum(['yin', 'autocorrelation', 'fft', 'hybrid']),
    timestamp: z.number(),
});
export const TuningAnalysisSchema = z.object({
    string: z.enum(['D', 'G', 'B', 'E']),
    targetFrequency: z.number().positive(),
    detectedFrequency: z.number().positive(),
    cents: z.number(),
    inTune: z.boolean(),
    confidence: z.number().min(0).max(1),
    recommendation: z.enum(['tune_up', 'tune_down', 'perfect', 'unclear']),
});
export const BaritoneUkuleleStringsSchema = z.object({
    D: z.object({ frequency: z.literal(146.83), note: z.literal('D3') }),
    G: z.object({ frequency: z.literal(196.00), note: z.literal('G3') }),
    B: z.object({ frequency: z.literal(246.94), note: z.literal('B3') }),
    E: z.object({ frequency: z.literal(329.63), note: z.literal('E4') }),
});
export const AudioAnalysisSchema = z.object({
    frequency: z.number().positive(),
    amplitude: z.number().min(0).max(1),
    confidence: z.number().min(0).max(1),
    timestamp: z.number().positive(),
});
export const ComputerVisionResultSchema = z.object({
    instrumentDetected: z.boolean(),
    confidence: z.number().min(0).max(1),
    boundingBox: z.object({
        x: z.number(),
        y: z.number(),
        width: z.number(),
        height: z.number(),
    }).optional(),
    handLandmarks: z.array(z.object({
        x: z.number(),
        y: z.number(),
        z: z.number(),
    })).optional(),
    fretPositions: z.array(z.object({
        string: z.enum(['D', 'G', 'B', 'E']),
        fret: z.number().min(0).max(24),
        confidence: z.number().min(0).max(1),
    })).optional(),
});
// API Request/Response types
export const SearchSongRequestSchema = z.object({
    artist: z.string().min(1),
    title: z.string().min(1),
    source: z.enum(['ultimate-guitar', 'songsterr', 'auto']).default('auto'),
});
export const AnalyzeSongRequestSchema = z.object({
    songId: z.string().uuid(),
    analysisType: z.enum(['progression', 'difficulty', 'techniques', 'full']).default('full'),
});
export const TuningRequestSchema = z.object({
    audioData: z.array(z.number()), // Float32Array as number array
    sampleRate: z.number().positive().default(44100),
    bufferSize: z.number().positive().default(4096),
});
export const RealTimeTuningRequestSchema = z.object({
    audioData: z.array(z.number()),
    sampleRate: z.number().positive().default(44100),
    targetString: z.enum(['D', 'G', 'B', 'E']).optional(),
    sensitivity: z.number().min(0).max(1).default(0.8),
});
export const ComputerVisionRequestSchema = z.object({
    imageData: z.string(), // Base64 encoded image
    analysisType: z.enum(['instrument-detection', 'hand-tracking', 'fret-analysis', 'full']).default('full'),
});
// Error types
export class AmplitudeError extends Error {
    code;
    statusCode;
    details;
    constructor(message, code, statusCode = 500, details) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
        this.name = 'AmplitudeError';
    }
}
export class ValidationError extends AmplitudeError {
    constructor(message, details) {
        super(message, 'VALIDATION_ERROR', 400, details);
        this.name = 'ValidationError';
    }
}
export class NotFoundError extends AmplitudeError {
    constructor(resource) {
        super(`${resource} not found`, 'NOT_FOUND', 404);
        this.name = 'NotFoundError';
    }
}
export class ExternalServiceError extends AmplitudeError {
    constructor(service, originalError) {
        super(`External service error: ${service}`, 'EXTERNAL_SERVICE_ERROR', 502, originalError);
        this.name = 'ExternalServiceError';
    }
}
//# sourceMappingURL=index.js.map