import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import { initializeDatabase } from '@/config/database';
import { ENV_CONFIG } from '@/config/constants';
import { logger } from '@/config/logger';
import { registerLoggingMiddleware, createWebSocketLogger } from '@/middleware/logging';
import { searchController } from '@/controllers/searchController';
import { cacheController } from '@/controllers/cacheController';
import { nexusController } from '@/controllers/nexusController';
import { initializeCache, shutdownCache, cacheMiddleware } from '@/cache';
import tuningRoutes from '@/controllers/tuning';

const fastify = Fastify({
  logger: false, // Disable built-in logging, we'll use our custom Pino logger
  disableRequestLogging: true, // We'll handle this with our custom middleware
});

async function start(): Promise<void> {
  try {
    // Initialize database
    await initializeDatabase();
    logger.info('Database initialized successfully');

    // Initialize cache system
    await initializeCache();
    logger.info('Cache system initialized successfully');

    // Register logging middleware first
    await registerLoggingMiddleware(fastify);

    // Register plugins
    await fastify.register(cors, {
      origin: [...ENV_CONFIG.development.corsOrigins],
      credentials: true,
    });

    await fastify.register(multipart, {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
    });

    await fastify.register(websocket);

    // Health check endpoint
    fastify.get('/health', async () => ({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    }));

    // API routes placeholder
    fastify.get('/api/status', async () => ({
      message: 'Amplitude API is running',
      features: {
        songSearch: true,
        chordProgressions: true,
        tuning: true,
        computerVision: true,
        aiAnalysis: true,
      },
    }));

    // Search routes with caching middleware
    fastify.post('/api/search/songs', 
      { preHandler: cacheMiddleware.searchCache() },
      async (request, reply) => {
        return searchController.searchSongs(request as any, reply);
      }
    );
    fastify.get('/api/search/popular', 
      { preHandler: cacheMiddleware.popularCache() },
      async (request, reply) => {
        return searchController.getPopularSongs(request as any, reply);
      }
    );
    fastify.get('/api/songs/:id', 
      { preHandler: cacheMiddleware.routeCache({ namespace: 'songs', ttl: 3600 }) },
      async (request, reply) => {
        return searchController.getSongById(request as any, reply);
      }
    );

    // Cache management routes
    fastify.get('/api/cache/health', async (request, reply) => {
      return cacheController.getHealth(request as any, reply);
    });
    fastify.get('/api/cache/metrics', async (request, reply) => {
      return cacheController.getMetrics(request as any, reply);
    });
    fastify.get('/api/cache/config', async (request, reply) => {
      return cacheController.getConfiguration(request as any, reply);
    });
    fastify.delete('/api/cache/namespace/:namespace', async (request, reply) => {
      return cacheController.clearNamespace(request as any, reply);
    });
    fastify.get('/api/cache/namespace/:namespace/keys', async (request, reply) => {
      return cacheController.getNamespaceKeys(request as any, reply);
    });
    fastify.post('/api/cache/warmup', async (request, reply) => {
      return cacheController.warmupCache(request as any, reply);
    });
    fastify.post('/api/cache/invalidate', async (request, reply) => {
      return cacheController.invalidateCache(request as any, reply);
    });

    // Nexus sound machine routes
    fastify.get('/api/nexus/sounds', async (request, reply) => {
      return nexusController.getBaseSounds(request as any, reply);
    });
    fastify.get('/api/nexus/sounds/:id', async (request, reply) => {
      return nexusController.getSound(request as any, reply);
    });
    fastify.get('/api/nexus/sounds/:id/audio', async (request, reply) => {
      return nexusController.generateAudioBuffer(request as any, reply);
    });
    fastify.post('/api/nexus/compositions', async (request, reply) => {
      return nexusController.saveComposition(request as any, reply);
    });

    // Tuning routes - Super accurate code-powered tuner
    await fastify.register(tuningRoutes);

    // WebSocket connection handler
    fastify.register(async function (fastify) {
      fastify.get('/ws', { websocket: true }, (connection) => {
        const sessionId = `ws-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const wsLogger = createWebSocketLogger(sessionId);
        
        wsLogger.info('WebSocket client connected');
        
        connection.on('message', (message: Buffer) => {
          wsLogger.debug({ messageLength: message.length }, 'WebSocket message received');
          // Echo back for now
          connection.send(`Echo: ${message.toString()}`);
        });

        connection.on('close', () => {
          wsLogger.info('WebSocket client disconnected');
        });

        connection.on('error', (error: Error) => {
          wsLogger.error({ err: error }, 'WebSocket error occurred');
        });

        // Send welcome message
        connection.send(JSON.stringify({
          type: 'connected',
          message: 'Welcome to Amplitude WebSocket',
          sessionId,
        }));
      });
    });

    // Start server
    const port = 3333;
    const host = '0.0.0.0';

    await fastify.listen({ port, host });
    logger.info({
      port,
      host,
      environment: process.env.NODE_ENV || 'development',
      endpoints: {
        api: `http://localhost:${port}/api`,
        websocket: `ws://localhost:${port}/ws`,
        tuning: `http://localhost:${port}/api/tuning/`,
        realtimeTuning: `ws://localhost:${port}/api/tuning/realtime`,
        health: `http://localhost:${port}/health`,
      }
    }, 'Amplitude backend server started successfully');

  } catch (err) {
    logger.fatal({ err }, 'Failed to start server');
    process.exit(1);
  }
}

// Handle graceful shutdown
async function gracefulShutdown(signal: string) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  try {
    // Close server first
    await fastify.close();
    logger.info('Server closed successfully');
    
    // Shutdown cache system
    await shutdownCache();
    logger.info('Cache system shutdown completed');
    
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.fatal({ reason, promise }, 'Unhandled promise rejection');
  process.exit(1);
});

start().catch((err) => {
  logger.fatal({ err }, 'Failed to start application');
  process.exit(1);
});
