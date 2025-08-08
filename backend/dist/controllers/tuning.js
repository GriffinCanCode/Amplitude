import { TuningRequestSchema, RealTimeTuningRequestSchema } from '../types/index.js';
import { AdvancedAudioProcessingService } from '../services/audio-processing.js';
/**
 * Tuning Controller
 * Handles both HTTP and WebSocket endpoints for tuning functionality
 */
export async function tuningRoutes(fastify) {
    const audioService = new AdvancedAudioProcessingService();
    const activeSessions = new Map();
    // HTTP endpoint for single pitch analysis
    fastify.post('/api/tuning/analyze', {
        schema: {
            body: {
                type: 'object',
                properties: {
                    audioData: { type: 'array', items: { type: 'number' } },
                    sampleRate: { type: 'number', minimum: 1, default: 44100 },
                    bufferSize: { type: 'number', minimum: 1, default: 4096 }
                },
                required: ['audioData']
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        data: {
                            type: 'object',
                            properties: {
                                pitch: {
                                    type: 'object',
                                    properties: {
                                        frequency: { type: 'number' },
                                        confidence: { type: 'number' },
                                        clarity: { type: 'number' },
                                        cents: { type: 'number' },
                                        note: { type: 'string' },
                                        octave: { type: 'number' },
                                        algorithm: { type: 'string' },
                                        timestamp: { type: 'number' }
                                    }
                                },
                                tuning: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            string: { type: 'string' },
                                            targetFrequency: { type: 'number' },
                                            detectedFrequency: { type: 'number' },
                                            cents: { type: 'number' },
                                            inTune: { type: 'boolean' },
                                            confidence: { type: 'number' },
                                            recommendation: { type: 'string' }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }, async (request, reply) => {
        try {
            // Validate request body with Zod
            const validatedData = TuningRequestSchema.parse(request.body);
            const { audioData, sampleRate } = validatedData;
            // Validate audio data
            if (!audioData || audioData.length === 0) {
                return reply.code(400).send({
                    success: false,
                    error: 'Invalid audio data provided'
                });
            }
            if (audioData.length < 1024) {
                return reply.code(400).send({
                    success: false,
                    error: 'Audio buffer too small for accurate analysis (minimum 1024 samples)'
                });
            }
            // Perform pitch analysis
            const pitchResult = await audioService.analyzePitch(audioData, sampleRate);
            // Perform tuning analysis
            const tuningResults = await audioService.detectTuning(audioData, sampleRate);
            // Calculate cents for the detected pitch against each string
            if (tuningResults.length > 0) {
                tuningResults.forEach(tuning => {
                    tuning.cents = audioService.calculateCents(tuning.detectedFrequency, tuning.targetFrequency);
                });
            }
            return reply.send({
                success: true,
                data: {
                    pitch: pitchResult,
                    tuning: tuningResults
                }
            });
        }
        catch (error) {
            const { logger } = await import('../config/logger.js');
            logger.error({
                operation: 'tuning_analysis',
                err: error
            }, 'Tuning analysis failed');
            return reply.code(500).send({
                success: false,
                error: error instanceof Error ? error.message : 'Internal server error'
            });
        }
    });
    // WebSocket endpoint for real-time tuning
    fastify.register(async function (fastify) {
        fastify.get('/api/tuning/realtime', { websocket: true }, async (connection, _request) => {
            const ws = connection;
            const sessionId = generateSessionId();
            ws.sessionId = sessionId;
            ws.isAlive = true;
            activeSessions.set(sessionId, ws);
            const { createWebSocketLogger } = await import('../middleware/logging.js');
            const wsLogger = createWebSocketLogger(sessionId);
            wsLogger.info('New tuning session started');
            // Send welcome message
            ws.send(JSON.stringify({
                type: 'connected',
                sessionId,
                message: 'Real-time tuning session established',
                timestamp: Date.now()
            }));
            // Handle incoming audio data
            ws.on('message', async (data) => {
                try {
                    const message = JSON.parse(data.toString());
                    if (message.type === 'audio') {
                        await handleRealtimeAudio(ws, message, audioService, fastify);
                    }
                    else if (message.type === 'ping') {
                        ws.isAlive = true;
                        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
                    }
                    else if (message.type === 'configure') {
                        // Handle configuration changes (sensitivity, target string, etc.)
                        ws.send(JSON.stringify({
                            type: 'configured',
                            config: message.config,
                            timestamp: Date.now()
                        }));
                    }
                }
                catch (error) {
                    wsLogger.error({ err: error }, 'WebSocket message processing error');
                    ws.send(JSON.stringify({
                        type: 'error',
                        error: 'Failed to process message',
                        timestamp: Date.now()
                    }));
                }
            });
            // Handle connection close
            ws.on('close', () => {
                activeSessions.delete(sessionId);
                wsLogger.info('Tuning session closed');
            });
            // Handle errors
            ws.on('error', (error) => {
                wsLogger.error({ err: error }, 'WebSocket connection error');
                activeSessions.delete(sessionId);
            });
            // Heartbeat to detect broken connections
            ws.on('pong', () => {
                ws.isAlive = true;
            });
        });
    });
    // Cleanup inactive sessions periodically
    const cleanupInterval = setInterval(() => {
        activeSessions.forEach((ws, sessionId) => {
            if (ws.isAlive === false) {
                ws.terminate();
                activeSessions.delete(sessionId);
                return;
            }
            ws.isAlive = false;
            ws.ping();
        });
    }, 30000); // Check every 30 seconds
    // Cleanup on server shutdown
    fastify.addHook('onClose', async () => {
        clearInterval(cleanupInterval);
        activeSessions.forEach((ws) => {
            ws.close();
        });
        activeSessions.clear();
    });
    // Health check endpoint
    fastify.get('/api/tuning/health', async (_request, _reply) => {
        return {
            success: true,
            service: 'tuning',
            activeSessions: activeSessions.size,
            timestamp: Date.now()
        };
    });
    // Get tuning reference frequencies
    fastify.get('/api/tuning/reference', async (_request, _reply) => {
        const { BARITONE_UKULELE_TUNING } = await import('../services/audio-processing.js');
        return {
            success: true,
            tuning: BARITONE_UKULELE_TUNING,
            accuracy: '±1 cent precision',
            algorithms: ['yin', 'autocorrelation', 'fft', 'hybrid']
        };
    });
}
/**
 * Handle real-time audio processing
 */
async function handleRealtimeAudio(ws, message, audioService, _fastify) {
    try {
        // Validate the real-time tuning request
        const validatedData = RealTimeTuningRequestSchema.parse(message.data);
        const { audioData, sampleRate, targetString, sensitivity } = validatedData;
        // Perform rapid pitch detection (optimized for real-time)
        const startTime = Date.now();
        const pitchResult = await audioService.hybridPitchDetection(audioData, sampleRate);
        const processingTime = Date.now() - startTime;
        // Only send results if confidence is above sensitivity threshold
        if (pitchResult.confidence >= (sensitivity || 0.8)) {
            const tuningResults = await audioService.detectTuning(audioData, sampleRate);
            // Filter for target string if specified
            const filteredResults = targetString
                ? tuningResults.filter(t => t.string === targetString)
                : tuningResults;
            // Send real-time response
            ws.send(JSON.stringify({
                type: 'tuning_result',
                data: {
                    pitch: pitchResult,
                    tuning: filteredResults,
                    processingTime,
                    targetString,
                    sensitivity
                },
                timestamp: Date.now()
            }));
            // Log performance metrics
            if (processingTime > 10) { // Log if processing takes more than 10ms
                const { logPerformance } = await import('../config/logger.js');
                logPerformance('tuning_processing', processingTime, { sessionId: ws.sessionId });
            }
        }
        else {
            // Send low confidence response
            ws.send(JSON.stringify({
                type: 'low_confidence',
                data: {
                    confidence: pitchResult.confidence,
                    required: sensitivity || 0.8,
                    suggestion: 'Try playing the string more clearly or adjusting microphone position'
                },
                timestamp: Date.now()
            }));
        }
    }
    catch (error) {
        const { logger } = await import('../config/logger.js');
        logger.error({
            sessionId: ws.sessionId,
            err: error
        }, 'Real-time audio processing error');
        ws.send(JSON.stringify({
            type: 'processing_error',
            error: error instanceof Error ? error.message : 'Unknown processing error',
            timestamp: Date.now()
        }));
    }
}
/**
 * Generate unique session ID
 */
function generateSessionId() {
    return `tuning_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
export default tuningRoutes;
//# sourceMappingURL=tuning.js.map