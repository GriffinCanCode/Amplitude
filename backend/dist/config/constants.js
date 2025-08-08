// Baritone Ukulele tuning constants (D-G-B-E)
export const BARITONE_UKULELE_TUNING = {
    strings: ['D', 'G', 'B', 'E'],
    frequencies: {
        D: 146.83, // D3
        G: 196.00, // G3
        B: 246.94, // B3
        E: 329.63, // E4
    },
    octaves: {
        D: 3,
        G: 3,
        B: 3,
        E: 4,
    },
};
// Chord progression patterns
export const ESSENTIAL_PROGRESSIONS = [
    {
        id: '1-5-6-4',
        name: 'I-V-vi-IV',
        pattern: ['I', 'V', 'vi', 'IV'],
        commonKeys: ['C', 'G', 'D', 'A', 'F'],
        difficulty: 'beginner',
        description: 'The most common progression in popular music',
    },
    {
        id: '6-4-1-5',
        name: 'vi-IV-I-V',
        pattern: ['vi', 'IV', 'I', 'V'],
        commonKeys: ['Am', 'Em', 'Bm', 'F#m', 'Dm'],
        difficulty: 'beginner',
        description: 'Creates a more introspective, melancholic feel',
    },
    {
        id: '1-6-2-5',
        name: 'I-vi-ii-V',
        pattern: ['I', 'vi', 'ii', 'V'],
        commonKeys: ['C', 'F', 'G', 'D'],
        difficulty: 'intermediate',
        description: 'Common in jazz and R&B, incorporates the supertonic',
    },
    {
        id: '2-5-1',
        name: 'ii-V-I',
        pattern: ['ii', 'V', 'I'],
        commonKeys: ['C', 'F', 'G', 'D', 'A'],
        difficulty: 'intermediate',
        description: 'Jazz staple, part of the Circle of Fifths',
    },
    {
        id: '6-4-5-1',
        name: 'vi-IV-V-I',
        pattern: ['vi', 'IV', 'V', 'I'],
        commonKeys: ['C', 'G', 'D', 'A'],
        difficulty: 'beginner',
        description: 'Strong resolution, common in rock and pop',
    },
];
// Audio processing constants
export const AUDIO_CONFIG = {
    sampleRate: 44100,
    bufferSize: 4096,
    windowSize: 2048,
    hopSize: 512,
    minFrequency: 80, // Below low D
    maxFrequency: 2000, // Well above high E
    tuningTolerance: 10, // cents
    confidenceThreshold: 0.7,
};
// Computer vision constants
export const VISION_CONFIG = {
    imageWidth: 640,
    imageHeight: 480,
    confidenceThreshold: 0.8,
    maxHands: 2,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.5,
    modelComplexity: 1, // 0 = lite, 1 = full
};
// API rate limiting
export const RATE_LIMITS = {
    global: {
        max: 100,
        timeWindow: '1 minute',
    },
    scraping: {
        max: 10,
        timeWindow: '1 minute',
    },
    analysis: {
        max: 20,
        timeWindow: '1 minute',
    },
    upload: {
        max: 5,
        timeWindow: '1 minute',
    },
};
// File upload limits
export const UPLOAD_LIMITS = {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedImageTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedAudioTypes: ['audio/wav', 'audio/mp3', 'audio/ogg'],
    maxImageDimension: 2048,
};
// Tab scraping configuration
export const SCRAPING_CONFIG = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    timeout: 10000,
    retryAttempts: 3,
    retryDelay: 1000,
    concurrency: 2,
    sources: {
        'ultimate-guitar': {
            baseUrl: 'https://www.ultimate-guitar.com',
            searchPath: '/search.php',
            rateLimit: 1000, // ms between requests
        },
        'songsterr': {
            baseUrl: 'https://www.songsterr.com',
            searchPath: '/a/wa/bestMatchForQueryString',
            rateLimit: 2000,
        },
    },
};
// Error codes
export const ERROR_CODES = {
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    NOT_FOUND: 'NOT_FOUND',
    EXTERNAL_SERVICE_ERROR: 'EXTERNAL_SERVICE_ERROR',
    RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
    FILE_TOO_LARGE: 'FILE_TOO_LARGE',
    UNSUPPORTED_FORMAT: 'UNSUPPORTED_FORMAT',
    PROCESSING_ERROR: 'PROCESSING_ERROR',
    DATABASE_ERROR: 'DATABASE_ERROR',
    AUTHENTICATION_ERROR: 'AUTHENTICATION_ERROR',
};
// Cache configuration
export const CACHE_CONFIG = {
    defaultTTL: parseInt(process.env.CACHE_DEFAULT_TTL || '3600'), // 1 hour in seconds
    audioAnalysisTTL: parseInt(process.env.CACHE_AUDIO_TTL || '86400'), // 24 hours
    tabDataTTL: parseInt(process.env.CACHE_TAB_TTL || '604800'), // 1 week
    progressionTTL: parseInt(process.env.CACHE_PROGRESSION_TTL || '2592000'), // 30 days
    maxCacheSize: parseInt(process.env.CACHE_MAX_SIZE || '100'), // MB
    enabled: process.env.CACHE_ENABLED !== 'false', // Enable by default
    compressionThreshold: parseInt(process.env.CACHE_COMPRESSION_THRESHOLD || '1024'), // Compress data > 1KB
    batchSize: parseInt(process.env.CACHE_BATCH_SIZE || '100'), // Batch operations size
    metricsEnabled: process.env.CACHE_METRICS_ENABLED !== 'false', // Enable metrics by default
};
// WebSocket events
export const WS_EVENTS = {
    // Client to server
    AUDIO_DATA: 'audio:data',
    IMAGE_DATA: 'image:data',
    START_TUNING: 'tuning:start',
    STOP_TUNING: 'tuning:stop',
    START_PRACTICE: 'practice:start',
    STOP_PRACTICE: 'practice:stop',
    // Server to client
    TUNING_RESULT: 'tuning:result',
    VISION_RESULT: 'vision:result',
    PRACTICE_FEEDBACK: 'practice:feedback',
    ERROR: 'error',
    CONNECTED: 'connected',
    DISCONNECTED: 'disconnected',
};
// Environment configuration
export const ENV_CONFIG = {
    development: {
        logLevel: 'debug',
        corsOrigins: ['http://localhost:3000', 'http://localhost:5173'],
        dbPath: './data/amplitude-dev.db',
    },
    production: {
        logLevel: 'info',
        corsOrigins: [], // Will be set from environment
        dbPath: './data/amplitude.db',
    },
    test: {
        logLevel: 'silent',
        corsOrigins: ['http://localhost:3000'],
        dbPath: ':memory:',
    },
};
//# sourceMappingURL=constants.js.map