import { z } from 'zod';
export declare const ChordSchema: z.ZodObject<{
    name: z.ZodString;
    frets: z.ZodArray<z.ZodNumber, "many">;
    fingers: z.ZodArray<z.ZodNumber, "many">;
    difficulty: z.ZodEnum<["beginner", "intermediate", "advanced"]>;
}, "strip", z.ZodTypeAny, {
    name: string;
    frets: number[];
    fingers: number[];
    difficulty: "beginner" | "intermediate" | "advanced";
}, {
    name: string;
    frets: number[];
    fingers: number[];
    difficulty: "beginner" | "intermediate" | "advanced";
}>;
export declare const ChordProgressionSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    pattern: z.ZodArray<z.ZodString, "many">;
    key: z.ZodString;
    commonKeys: z.ZodArray<z.ZodString, "many">;
    difficulty: z.ZodEnum<["beginner", "intermediate", "advanced"]>;
    description: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    difficulty: "beginner" | "intermediate" | "advanced";
    id: string;
    pattern: string[];
    key: string;
    commonKeys: string[];
    description?: string | undefined;
}, {
    name: string;
    difficulty: "beginner" | "intermediate" | "advanced";
    id: string;
    pattern: string[];
    key: string;
    commonKeys: string[];
    description?: string | undefined;
}>;
export declare const TabLineSchema: z.ZodObject<{
    string: z.ZodEnum<["D", "G", "B", "E"]>;
    frets: z.ZodArray<z.ZodNumber, "many">;
    timing: z.ZodOptional<z.ZodArray<z.ZodNumber, "many">>;
    techniques: z.ZodOptional<z.ZodArray<z.ZodEnum<["strum", "pick", "hammer", "pull", "slide", "bend"]>, "many">>;
}, "strip", z.ZodTypeAny, {
    string: "D" | "G" | "B" | "E";
    frets: number[];
    timing?: number[] | undefined;
    techniques?: ("strum" | "pick" | "hammer" | "pull" | "slide" | "bend")[] | undefined;
}, {
    string: "D" | "G" | "B" | "E";
    frets: number[];
    timing?: number[] | undefined;
    techniques?: ("strum" | "pick" | "hammer" | "pull" | "slide" | "bend")[] | undefined;
}>;
export declare const SongSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    artist: z.ZodString;
    key: z.ZodString;
    tempo: z.ZodNumber;
    timeSignature: z.ZodDefault<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
    difficulty: z.ZodEnum<["beginner", "intermediate", "advanced"]>;
    progression: z.ZodArray<z.ZodString, "many">;
    tabs: z.ZodArray<z.ZodObject<{
        string: z.ZodEnum<["D", "G", "B", "E"]>;
        frets: z.ZodArray<z.ZodNumber, "many">;
        timing: z.ZodOptional<z.ZodArray<z.ZodNumber, "many">>;
        techniques: z.ZodOptional<z.ZodArray<z.ZodEnum<["strum", "pick", "hammer", "pull", "slide", "bend"]>, "many">>;
    }, "strip", z.ZodTypeAny, {
        string: "D" | "G" | "B" | "E";
        frets: number[];
        timing?: number[] | undefined;
        techniques?: ("strum" | "pick" | "hammer" | "pull" | "slide" | "bend")[] | undefined;
    }, {
        string: "D" | "G" | "B" | "E";
        frets: number[];
        timing?: number[] | undefined;
        techniques?: ("strum" | "pick" | "hammer" | "pull" | "slide" | "bend")[] | undefined;
    }>, "many">;
    chords: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        frets: z.ZodArray<z.ZodNumber, "many">;
        fingers: z.ZodArray<z.ZodNumber, "many">;
        difficulty: z.ZodEnum<["beginner", "intermediate", "advanced"]>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        frets: number[];
        fingers: number[];
        difficulty: "beginner" | "intermediate" | "advanced";
    }, {
        name: string;
        frets: number[];
        fingers: number[];
        difficulty: "beginner" | "intermediate" | "advanced";
    }>, "many">;
    duration: z.ZodOptional<z.ZodNumber>;
    tags: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    createdAt: z.ZodDefault<z.ZodDate>;
    updatedAt: z.ZodDefault<z.ZodDate>;
}, "strip", z.ZodTypeAny, {
    difficulty: "beginner" | "intermediate" | "advanced";
    id: string;
    key: string;
    title: string;
    artist: string;
    tempo: number;
    timeSignature: [number, number];
    progression: string[];
    tabs: {
        string: "D" | "G" | "B" | "E";
        frets: number[];
        timing?: number[] | undefined;
        techniques?: ("strum" | "pick" | "hammer" | "pull" | "slide" | "bend")[] | undefined;
    }[];
    chords: {
        name: string;
        frets: number[];
        fingers: number[];
        difficulty: "beginner" | "intermediate" | "advanced";
    }[];
    tags: string[];
    createdAt: Date;
    updatedAt: Date;
    duration?: number | undefined;
}, {
    difficulty: "beginner" | "intermediate" | "advanced";
    id: string;
    key: string;
    title: string;
    artist: string;
    tempo: number;
    progression: string[];
    tabs: {
        string: "D" | "G" | "B" | "E";
        frets: number[];
        timing?: number[] | undefined;
        techniques?: ("strum" | "pick" | "hammer" | "pull" | "slide" | "bend")[] | undefined;
    }[];
    chords: {
        name: string;
        frets: number[];
        fingers: number[];
        difficulty: "beginner" | "intermediate" | "advanced";
    }[];
    duration?: number | undefined;
    timeSignature?: [number, number] | undefined;
    tags?: string[] | undefined;
    createdAt?: Date | undefined;
    updatedAt?: Date | undefined;
}>;
export declare const TuningSchema: z.ZodObject<{
    string: z.ZodEnum<["D", "G", "B", "E"]>;
    frequency: z.ZodNumber;
    note: z.ZodString;
    octave: z.ZodNumber;
    cents: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    string: "D" | "G" | "B" | "E";
    frequency: number;
    note: string;
    octave: number;
    cents: number;
}, {
    string: "D" | "G" | "B" | "E";
    frequency: number;
    note: string;
    octave: number;
    cents: number;
}>;
export declare const PitchDetectionResultSchema: z.ZodObject<{
    frequency: z.ZodNumber;
    confidence: z.ZodNumber;
    clarity: z.ZodNumber;
    cents: z.ZodNumber;
    note: z.ZodString;
    octave: z.ZodNumber;
    algorithm: z.ZodEnum<["yin", "autocorrelation", "fft", "hybrid"]>;
    timestamp: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    frequency: number;
    note: string;
    octave: number;
    cents: number;
    confidence: number;
    clarity: number;
    algorithm: "yin" | "autocorrelation" | "fft" | "hybrid";
    timestamp: number;
}, {
    frequency: number;
    note: string;
    octave: number;
    cents: number;
    confidence: number;
    clarity: number;
    algorithm: "yin" | "autocorrelation" | "fft" | "hybrid";
    timestamp: number;
}>;
export declare const TuningAnalysisSchema: z.ZodObject<{
    string: z.ZodEnum<["D", "G", "B", "E"]>;
    targetFrequency: z.ZodNumber;
    detectedFrequency: z.ZodNumber;
    cents: z.ZodNumber;
    inTune: z.ZodBoolean;
    confidence: z.ZodNumber;
    recommendation: z.ZodEnum<["tune_up", "tune_down", "perfect", "unclear"]>;
}, "strip", z.ZodTypeAny, {
    string: "D" | "G" | "B" | "E";
    cents: number;
    confidence: number;
    targetFrequency: number;
    detectedFrequency: number;
    inTune: boolean;
    recommendation: "tune_up" | "tune_down" | "perfect" | "unclear";
}, {
    string: "D" | "G" | "B" | "E";
    cents: number;
    confidence: number;
    targetFrequency: number;
    detectedFrequency: number;
    inTune: boolean;
    recommendation: "tune_up" | "tune_down" | "perfect" | "unclear";
}>;
export declare const BaritoneUkuleleStringsSchema: z.ZodObject<{
    D: z.ZodObject<{
        frequency: z.ZodLiteral<146.83>;
        note: z.ZodLiteral<"D3">;
    }, "strip", z.ZodTypeAny, {
        frequency: 146.83;
        note: "D3";
    }, {
        frequency: 146.83;
        note: "D3";
    }>;
    G: z.ZodObject<{
        frequency: z.ZodLiteral<196>;
        note: z.ZodLiteral<"G3">;
    }, "strip", z.ZodTypeAny, {
        frequency: 196;
        note: "G3";
    }, {
        frequency: 196;
        note: "G3";
    }>;
    B: z.ZodObject<{
        frequency: z.ZodLiteral<246.94>;
        note: z.ZodLiteral<"B3">;
    }, "strip", z.ZodTypeAny, {
        frequency: 246.94;
        note: "B3";
    }, {
        frequency: 246.94;
        note: "B3";
    }>;
    E: z.ZodObject<{
        frequency: z.ZodLiteral<329.63>;
        note: z.ZodLiteral<"E4">;
    }, "strip", z.ZodTypeAny, {
        frequency: 329.63;
        note: "E4";
    }, {
        frequency: 329.63;
        note: "E4";
    }>;
}, "strip", z.ZodTypeAny, {
    D: {
        frequency: 146.83;
        note: "D3";
    };
    G: {
        frequency: 196;
        note: "G3";
    };
    B: {
        frequency: 246.94;
        note: "B3";
    };
    E: {
        frequency: 329.63;
        note: "E4";
    };
}, {
    D: {
        frequency: 146.83;
        note: "D3";
    };
    G: {
        frequency: 196;
        note: "G3";
    };
    B: {
        frequency: 246.94;
        note: "B3";
    };
    E: {
        frequency: 329.63;
        note: "E4";
    };
}>;
export declare const AudioAnalysisSchema: z.ZodObject<{
    frequency: z.ZodNumber;
    amplitude: z.ZodNumber;
    confidence: z.ZodNumber;
    timestamp: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    frequency: number;
    confidence: number;
    timestamp: number;
    amplitude: number;
}, {
    frequency: number;
    confidence: number;
    timestamp: number;
    amplitude: number;
}>;
export declare const ComputerVisionResultSchema: z.ZodObject<{
    instrumentDetected: z.ZodBoolean;
    confidence: z.ZodNumber;
    boundingBox: z.ZodOptional<z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        width: z.ZodNumber;
        height: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        x: number;
        y: number;
        width: number;
        height: number;
    }, {
        x: number;
        y: number;
        width: number;
        height: number;
    }>>;
    handLandmarks: z.ZodOptional<z.ZodArray<z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        z: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        x: number;
        y: number;
        z: number;
    }, {
        x: number;
        y: number;
        z: number;
    }>, "many">>;
    fretPositions: z.ZodOptional<z.ZodArray<z.ZodObject<{
        string: z.ZodEnum<["D", "G", "B", "E"]>;
        fret: z.ZodNumber;
        confidence: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        string: "D" | "G" | "B" | "E";
        confidence: number;
        fret: number;
    }, {
        string: "D" | "G" | "B" | "E";
        confidence: number;
        fret: number;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    confidence: number;
    instrumentDetected: boolean;
    boundingBox?: {
        x: number;
        y: number;
        width: number;
        height: number;
    } | undefined;
    handLandmarks?: {
        x: number;
        y: number;
        z: number;
    }[] | undefined;
    fretPositions?: {
        string: "D" | "G" | "B" | "E";
        confidence: number;
        fret: number;
    }[] | undefined;
}, {
    confidence: number;
    instrumentDetected: boolean;
    boundingBox?: {
        x: number;
        y: number;
        width: number;
        height: number;
    } | undefined;
    handLandmarks?: {
        x: number;
        y: number;
        z: number;
    }[] | undefined;
    fretPositions?: {
        string: "D" | "G" | "B" | "E";
        confidence: number;
        fret: number;
    }[] | undefined;
}>;
export declare const SearchSongRequestSchema: z.ZodObject<{
    artist: z.ZodString;
    title: z.ZodString;
    source: z.ZodDefault<z.ZodEnum<["ultimate-guitar", "songsterr", "auto"]>>;
}, "strip", z.ZodTypeAny, {
    title: string;
    artist: string;
    source: "ultimate-guitar" | "songsterr" | "auto";
}, {
    title: string;
    artist: string;
    source?: "ultimate-guitar" | "songsterr" | "auto" | undefined;
}>;
export declare const AnalyzeSongRequestSchema: z.ZodObject<{
    songId: z.ZodString;
    analysisType: z.ZodDefault<z.ZodEnum<["progression", "difficulty", "techniques", "full"]>>;
}, "strip", z.ZodTypeAny, {
    songId: string;
    analysisType: "difficulty" | "techniques" | "progression" | "full";
}, {
    songId: string;
    analysisType?: "difficulty" | "techniques" | "progression" | "full" | undefined;
}>;
export declare const TuningRequestSchema: z.ZodObject<{
    audioData: z.ZodArray<z.ZodNumber, "many">;
    sampleRate: z.ZodDefault<z.ZodNumber>;
    bufferSize: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    audioData: number[];
    sampleRate: number;
    bufferSize: number;
}, {
    audioData: number[];
    sampleRate?: number | undefined;
    bufferSize?: number | undefined;
}>;
export declare const RealTimeTuningRequestSchema: z.ZodObject<{
    audioData: z.ZodArray<z.ZodNumber, "many">;
    sampleRate: z.ZodDefault<z.ZodNumber>;
    targetString: z.ZodOptional<z.ZodEnum<["D", "G", "B", "E"]>>;
    sensitivity: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    audioData: number[];
    sampleRate: number;
    sensitivity: number;
    targetString?: "D" | "G" | "B" | "E" | undefined;
}, {
    audioData: number[];
    sampleRate?: number | undefined;
    targetString?: "D" | "G" | "B" | "E" | undefined;
    sensitivity?: number | undefined;
}>;
export declare const ComputerVisionRequestSchema: z.ZodObject<{
    imageData: z.ZodString;
    analysisType: z.ZodDefault<z.ZodEnum<["instrument-detection", "hand-tracking", "fret-analysis", "full"]>>;
}, "strip", z.ZodTypeAny, {
    analysisType: "full" | "instrument-detection" | "hand-tracking" | "fret-analysis";
    imageData: string;
}, {
    imageData: string;
    analysisType?: "full" | "instrument-detection" | "hand-tracking" | "fret-analysis" | undefined;
}>;
export type Chord = z.infer<typeof ChordSchema>;
export type ChordProgression = z.infer<typeof ChordProgressionSchema>;
export type TabLine = z.infer<typeof TabLineSchema>;
export type Song = z.infer<typeof SongSchema>;
export type Tuning = z.infer<typeof TuningSchema>;
export type AudioAnalysis = z.infer<typeof AudioAnalysisSchema>;
export type ComputerVisionResult = z.infer<typeof ComputerVisionResultSchema>;
export type PitchDetectionResult = z.infer<typeof PitchDetectionResultSchema>;
export type TuningAnalysis = z.infer<typeof TuningAnalysisSchema>;
export type BaritoneUkuleleStrings = z.infer<typeof BaritoneUkuleleStringsSchema>;
export type SearchSongRequest = z.infer<typeof SearchSongRequestSchema>;
export type AnalyzeSongRequest = z.infer<typeof AnalyzeSongRequestSchema>;
export type TuningRequest = z.infer<typeof TuningRequestSchema>;
export type RealTimeTuningRequest = z.infer<typeof RealTimeTuningRequestSchema>;
export type ComputerVisionRequest = z.infer<typeof ComputerVisionRequestSchema>;
export interface DatabaseSong {
    id: string;
    title: string;
    artist: string;
    key: string;
    tempo: number;
    timeSignatureNumerator: number;
    timeSignatureDenominator: number;
    difficulty: Song['difficulty'];
    progressionJson: string;
    tabsJson: string;
    chordsJson: string;
    duration?: number;
    tagsJson: string;
    createdAt: string;
    updatedAt: string;
}
export interface DatabaseChordProgression extends ChordProgression {
    usageCount: number;
    lastUsed: Date;
}
export interface TabScrapingService {
    searchSong(artist: string, title: string): Promise<Song | null>;
    scrapeTabs(url: string): Promise<string>;
    parseTabData(rawTab: string): Promise<TabLine[]>;
}
export interface AIAnalysisService {
    analyzeSong(song: Song): Promise<{
        progression: ChordProgression;
        difficulty: Song['difficulty'];
        techniques: string[];
        insights: string;
    }>;
    convertProgression(chords: string[], fromKey: string, toKey: string): Promise<string[]>;
    generateExercises(progression: ChordProgression): Promise<{
        warmup: Chord[];
        practice: Chord[];
        challenge: Chord[];
    }>;
}
export interface AudioProcessingService {
    analyzePitch(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    detectTuning(audioData: number[], sampleRate: number): Promise<TuningAnalysis[]>;
    calculateCents(frequency: number, targetFrequency: number): number;
    yinPitchDetection(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    autocorrelationPitchDetection(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
    hybridPitchDetection(audioData: number[], sampleRate: number): Promise<PitchDetectionResult>;
}
export interface ComputerVisionService {
    detectInstrument(imageData: string): Promise<ComputerVisionResult>;
    trackHands(imageData: string): Promise<ComputerVisionResult>;
    analyzeFretboard(imageData: string): Promise<ComputerVisionResult>;
}
export declare class AmplitudeError extends Error {
    readonly code: string;
    readonly statusCode: number;
    readonly details?: unknown | undefined;
    constructor(message: string, code: string, statusCode?: number, details?: unknown | undefined);
}
export declare class ValidationError extends AmplitudeError {
    constructor(message: string, details?: unknown);
}
export declare class NotFoundError extends AmplitudeError {
    constructor(resource: string);
}
export declare class ExternalServiceError extends AmplitudeError {
    constructor(service: string, originalError?: Error);
}
//# sourceMappingURL=index.d.ts.map