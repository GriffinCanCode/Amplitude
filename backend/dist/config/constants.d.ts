export declare const BARITONE_UKULELE_TUNING: {
    readonly strings: readonly ["D", "G", "B", "E"];
    readonly frequencies: {
        readonly D: 146.83;
        readonly G: 196;
        readonly B: 246.94;
        readonly E: 329.63;
    };
    readonly octaves: {
        readonly D: 3;
        readonly G: 3;
        readonly B: 3;
        readonly E: 4;
    };
};
export declare const ESSENTIAL_PROGRESSIONS: readonly [{
    readonly id: "1-5-6-4";
    readonly name: "I-V-vi-IV";
    readonly pattern: readonly ["I", "V", "vi", "IV"];
    readonly commonKeys: readonly ["C", "G", "D", "A", "F"];
    readonly difficulty: "beginner";
    readonly description: "The most common progression in popular music";
}, {
    readonly id: "6-4-1-5";
    readonly name: "vi-IV-I-V";
    readonly pattern: readonly ["vi", "IV", "I", "V"];
    readonly commonKeys: readonly ["Am", "Em", "Bm", "F#m", "Dm"];
    readonly difficulty: "beginner";
    readonly description: "Creates a more introspective, melancholic feel";
}, {
    readonly id: "1-6-2-5";
    readonly name: "I-vi-ii-V";
    readonly pattern: readonly ["I", "vi", "ii", "V"];
    readonly commonKeys: readonly ["C", "F", "G", "D"];
    readonly difficulty: "intermediate";
    readonly description: "Common in jazz and R&B, incorporates the supertonic";
}, {
    readonly id: "2-5-1";
    readonly name: "ii-V-I";
    readonly pattern: readonly ["ii", "V", "I"];
    readonly commonKeys: readonly ["C", "F", "G", "D", "A"];
    readonly difficulty: "intermediate";
    readonly description: "Jazz staple, part of the Circle of Fifths";
}, {
    readonly id: "6-4-5-1";
    readonly name: "vi-IV-V-I";
    readonly pattern: readonly ["vi", "IV", "V", "I"];
    readonly commonKeys: readonly ["C", "G", "D", "A"];
    readonly difficulty: "beginner";
    readonly description: "Strong resolution, common in rock and pop";
}];
export declare const AUDIO_CONFIG: {
    readonly sampleRate: 44100;
    readonly bufferSize: 4096;
    readonly windowSize: 2048;
    readonly hopSize: 512;
    readonly minFrequency: 80;
    readonly maxFrequency: 2000;
    readonly tuningTolerance: 10;
    readonly confidenceThreshold: 0.7;
};
export declare const VISION_CONFIG: {
    readonly imageWidth: 640;
    readonly imageHeight: 480;
    readonly confidenceThreshold: 0.8;
    readonly maxHands: 2;
    readonly minDetectionConfidence: 0.7;
    readonly minTrackingConfidence: 0.5;
    readonly modelComplexity: 1;
};
export declare const RATE_LIMITS: {
    readonly global: {
        readonly max: 100;
        readonly timeWindow: "1 minute";
    };
    readonly scraping: {
        readonly max: 10;
        readonly timeWindow: "1 minute";
    };
    readonly analysis: {
        readonly max: 20;
        readonly timeWindow: "1 minute";
    };
    readonly upload: {
        readonly max: 5;
        readonly timeWindow: "1 minute";
    };
};
export declare const UPLOAD_LIMITS: {
    readonly maxFileSize: number;
    readonly allowedImageTypes: readonly ["image/jpeg", "image/png", "image/webp"];
    readonly allowedAudioTypes: readonly ["audio/wav", "audio/mp3", "audio/ogg"];
    readonly maxImageDimension: 2048;
};
export declare const SCRAPING_CONFIG: {
    readonly userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36";
    readonly timeout: 10000;
    readonly retryAttempts: 3;
    readonly retryDelay: 1000;
    readonly concurrency: 2;
    readonly sources: {
        readonly 'ultimate-guitar': {
            readonly baseUrl: "https://www.ultimate-guitar.com";
            readonly searchPath: "/search.php";
            readonly rateLimit: 1000;
        };
        readonly songsterr: {
            readonly baseUrl: "https://www.songsterr.com";
            readonly searchPath: "/a/wa/bestMatchForQueryString";
            readonly rateLimit: 2000;
        };
    };
};
export declare const ERROR_CODES: {
    readonly VALIDATION_ERROR: "VALIDATION_ERROR";
    readonly NOT_FOUND: "NOT_FOUND";
    readonly EXTERNAL_SERVICE_ERROR: "EXTERNAL_SERVICE_ERROR";
    readonly RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED";
    readonly FILE_TOO_LARGE: "FILE_TOO_LARGE";
    readonly UNSUPPORTED_FORMAT: "UNSUPPORTED_FORMAT";
    readonly PROCESSING_ERROR: "PROCESSING_ERROR";
    readonly DATABASE_ERROR: "DATABASE_ERROR";
    readonly AUTHENTICATION_ERROR: "AUTHENTICATION_ERROR";
};
export declare const CACHE_CONFIG: {
    readonly defaultTTL: number;
    readonly audioAnalysisTTL: number;
    readonly tabDataTTL: number;
    readonly progressionTTL: number;
    readonly maxCacheSize: number;
    readonly enabled: boolean;
    readonly compressionThreshold: number;
    readonly batchSize: number;
    readonly metricsEnabled: boolean;
};
export declare const WS_EVENTS: {
    readonly AUDIO_DATA: "audio:data";
    readonly IMAGE_DATA: "image:data";
    readonly START_TUNING: "tuning:start";
    readonly STOP_TUNING: "tuning:stop";
    readonly START_PRACTICE: "practice:start";
    readonly STOP_PRACTICE: "practice:stop";
    readonly TUNING_RESULT: "tuning:result";
    readonly VISION_RESULT: "vision:result";
    readonly PRACTICE_FEEDBACK: "practice:feedback";
    readonly ERROR: "error";
    readonly CONNECTED: "connected";
    readonly DISCONNECTED: "disconnected";
};
export declare const ENV_CONFIG: {
    readonly development: {
        readonly logLevel: "debug";
        readonly corsOrigins: readonly ["http://localhost:3000", "http://localhost:5173"];
        readonly dbPath: "./data/amplitude-dev.db";
    };
    readonly production: {
        readonly logLevel: "info";
        readonly corsOrigins: readonly [];
        readonly dbPath: "./data/amplitude.db";
    };
    readonly test: {
        readonly logLevel: "silent";
        readonly corsOrigins: readonly ["http://localhost:3000"];
        readonly dbPath: ":memory:";
    };
};
//# sourceMappingURL=constants.d.ts.map