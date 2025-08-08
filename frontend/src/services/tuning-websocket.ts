/**
 * Real-time Tuning WebSocket Service
 * Handles WebSocket connection for super accurate real-time tuning
 */

import { logger } from '@/services/logger';
import { WS_CONFIG, buildWsUrl } from '@/config/api';

interface RealTimeTuningRequest {
  audioData: number[];
  sampleRate: number;
  targetString?: 'D' | 'G' | 'B' | 'E';
  sensitivity?: number;
}

interface TuningResult {
  pitch: {
    frequency: number;
    confidence: number;
    clarity: number;
    cents: number;
    note: string;
    octave: number;
    algorithm: string;
    timestamp: number;
  };
  tuning: Array<{
    string: 'D' | 'G' | 'B' | 'E';
    targetFrequency: number;
    detectedFrequency: number;
    cents: number;
    inTune: boolean;
    confidence: number;
    recommendation: 'tune_up' | 'tune_down' | 'perfect' | 'unclear';
  }>;
  processingTime: number;
  targetString?: string;
  sensitivity: number;
}

interface WebSocketMessage {
  type: 'connected' | 'tuning_result' | 'low_confidence' | 'processing_error' | 'error' | 'pong';
  sessionId?: string;
  data?: any;
  error?: string;
  message?: string;
  timestamp: number;
}

export type TuningEventCallback = (result: TuningResult) => void;
export type ErrorCallback = (error: string) => void;
export type ConnectionCallback = (connected: boolean) => void;

export class TuningWebSocketService {
  private ws: WebSocket | null = null;
  private readonly wsUrl: string;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 5;
  private reconnectTimeout: number | null = null;
  private pingInterval: number | null = null;
  private sessionId: string | null = null;
  private connectionStartTime: number | null = null;

  // Event callbacks
  private onTuningResult: TuningEventCallback | null = null;
  private onError: ErrorCallback | null = null;
  private onConnectionChange: ConnectionCallback | null = null;

  // Logging
  private serviceLogger = logger.child({ 
    component: 'TuningWebSocketService' 
  });

  constructor(baseUrl?: string) {
    // Use centralized WebSocket configuration
    this.wsUrl = buildWsUrl(WS_CONFIG.endpoints.tuningRealtime);
    this.maxReconnectAttempts = WS_CONFIG.reconnectAttempts;
    this.serviceLogger.debug('TuningWebSocketService initialized', {
      wsUrl: this.wsUrl,
      maxReconnectAttempts: this.maxReconnectAttempts,
    });
  }

  /**
   * Connect to the tuning WebSocket
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.connectionStartTime = Date.now();
        this.serviceLogger.info('Initiating WebSocket connection', {
          url: this.wsUrl,
          attempt: this.reconnectAttempts + 1,
          maxAttempts: this.maxReconnectAttempts + 1,
        });
        
        this.ws = new WebSocket(this.wsUrl);

        this.ws.onopen = () => {
          const connectionTime = this.connectionStartTime ? Date.now() - this.connectionStartTime : 0;
          this.serviceLogger.info('WebSocket connection established', {
            url: this.wsUrl,
            sessionId: this.sessionId,
            connectionTime,
            reconnectAttempts: this.reconnectAttempts,
          });
          
          this.reconnectAttempts = 0;
          this.startPingInterval();
          this.onConnectionChange?.(true);
        };

        this.ws.onmessage = (event) => {
          try {
            // Handle both string and binary data
            let messageData: string;
            if (typeof event.data === 'string') {
              messageData = event.data;
            } else if (event.data instanceof ArrayBuffer) {
              messageData = new TextDecoder().decode(event.data);
            } else {
              logger.warn('Received unsupported message type', {
                service: 'tuning-websocket',
                dataType: typeof event.data,
                dataConstructor: event.data?.constructor?.name,
              });
              return;
            }

            // Try to parse as JSON
            let message: WebSocketMessage;
            try {
              message = JSON.parse(messageData);
            } catch (parseError) {
              // If parsing fails, treat as unknown message
              logger.debug('Unknown WebSocket message received', {
                service: 'tuning-websocket',
                rawMessage: messageData.substring(0, 200),
                parseError: (parseError as Error).message,
              });
              return;
            }

            // Validate message structure
            if (!message || typeof message !== 'object' || !message.type) {
              logger.debug('Invalid message structure', {
                service: 'tuning-websocket',
                messageKeys: message ? Object.keys(message) : [],
                hasType: !!message?.type,
              });
              return;
            }

            this.handleMessage(message);
            
            if (message.type === 'connected') {
              this.sessionId = message.sessionId || null;
              resolve();
            }
          } catch (error) {
            logger.error('Failed to process WebSocket message', {
              service: 'tuning-websocket',
              rawMessage: event.data?.toString?.()?.substring(0, 200),
              errorType: (error as Error).name,
            }, error as Error);
            this.onError?.('Failed to process server message');
          }
        };

        this.ws.onclose = () => {
          logger.info('Disconnected from tuning service', {
            service: 'tuning-websocket',
            sessionId: this.sessionId,
            reconnectAttempts: this.reconnectAttempts,
          });
          this.cleanup();
          this.onConnectionChange?.(false);
          this.attemptReconnect();
        };

        this.ws.onerror = () => {
          logger.error('WebSocket connection error', {
            service: 'tuning-websocket',
            url: this.wsUrl,
            reconnectAttempts: this.reconnectAttempts,
          });
          this.onError?.('Connection error occurred');
          reject(new Error('Failed to connect to tuning service'));
        };

        // Connection timeout
        setTimeout(() => {
          if (this.ws?.readyState === WebSocket.CONNECTING) {
            this.ws.close();
            reject(new Error('Connection timeout'));
          }
        }, 5000);

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect from the WebSocket
   */
  disconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    
    this.cleanup();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Send audio data for real-time analysis
   */
  sendAudioData(request: RealTimeTuningRequest): void {
    if (!this.isConnected()) {
      logger.warn('Cannot send audio data: not connected', {
        service: 'tuning-websocket',
        connectionState: this.ws?.readyState,
      });
      return;
    }

    try {
      this.ws!.send(JSON.stringify({
        type: 'audio',
        data: request
      }));
    } catch (error) {
      logger.error('Failed to send audio data', {
        service: 'tuning-websocket',
        audioDataLength: request.audioData.length,
        sampleRate: request.sampleRate,
        errorType: (error as Error).name,
      }, error as Error);
      this.onError?.('Failed to send audio data');
    }
  }

  /**
   * Configure tuning parameters
   */
  configure(config: { sensitivity?: number; targetString?: 'D' | 'G' | 'B' | 'E' }): void {
    if (!this.isConnected()) {
      logger.warn('Cannot configure: not connected', {
        service: 'tuning-websocket',
        connectionState: this.ws?.readyState,
        config,
      });
      return;
    }

    try {
      this.ws!.send(JSON.stringify({
        type: 'configure',
        config
      }));
    } catch (error) {
      logger.error('Failed to send configuration', {
        service: 'tuning-websocket',
        config,
        errorType: (error as Error).name,
      }, error as Error);
      this.onError?.('Failed to send configuration');
    }
  }

  /**
   * Check if WebSocket is connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get current session ID
   */
  getSessionId(): string | null {
    return this.sessionId;
  }

  /**
   * Set event callbacks
   */
  setCallbacks(callbacks: {
    onTuningResult?: TuningEventCallback;
    onError?: ErrorCallback;
    onConnectionChange?: ConnectionCallback;
  }): void {
    this.onTuningResult = callbacks.onTuningResult || null;
    this.onError = callbacks.onError || null;
    this.onConnectionChange = callbacks.onConnectionChange || null;
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(message: WebSocketMessage): void {
    switch (message.type) {
      case 'connected':
        logger.info('Tuning session established', {
          service: 'tuning-websocket',
          sessionId: message.sessionId,
        });
        break;

      case 'tuning_result':
        if (message.data && this.onTuningResult) {
          this.onTuningResult(message.data as TuningResult);
        }
        break;

      case 'low_confidence':
        logger.debug('Low confidence detection', {
          service: 'tuning-websocket',
          confidence: message.data?.confidence,
          frequency: message.data?.frequency,
        });
        break;

      case 'processing_error':
        logger.error('Processing error from server', {
          service: 'tuning-websocket',
          serverError: message.error,
        });
        this.onError?.(message.error || 'Processing error occurred');
        break;

      case 'error':
        logger.error('Server error', {
          service: 'tuning-websocket',
          serverError: message.error,
        });
        this.onError?.(message.error || 'Server error occurred');
        break;

      case 'pong':
        // Heartbeat response - connection is alive
        break;

      default:
        logger.debug('Unknown message type received', {
          service: 'tuning-websocket',
          messageType: message.type,
          hasData: !!message.data,
        });
    }
  }

  /**
   * Attempt to reconnect to the WebSocket
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached', {
        service: 'tuning-websocket',
        maxAttempts: this.maxReconnectAttempts,
        url: this.wsUrl,
      });
      this.onError?.('Connection lost - please refresh the page');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000); // Exponential backoff, max 30s

    logger.info('Attempting to reconnect', {
      service: 'tuning-websocket',
      delayMs: delay,
      attempt: this.reconnectAttempts,
      maxAttempts: this.maxReconnectAttempts,
      url: this.wsUrl,
    });

    this.reconnectTimeout = window.setTimeout(() => {
      this.connect().catch((error) => {
        logger.error('Reconnection failed', {
          service: 'tuning-websocket',
          attempt: this.reconnectAttempts,
          maxAttempts: this.maxReconnectAttempts,
          url: this.wsUrl,
        }, error as Error);
      });
    }, delay);
  }

  /**
   * Start ping interval to keep connection alive
   */
  private startPingInterval(): void {
    this.pingInterval = window.setInterval(() => {
      if (this.isConnected()) {
        try {
          this.ws!.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
        } catch (error) {
          logger.error('Failed to send ping', {
            service: 'tuning-websocket',
            errorType: (error as Error).name,
          }, error as Error);
        }
      }
    }, 30000); // Ping every 30 seconds
  }

  /**
   * Clean up intervals and timeouts
   */
  private cleanup(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}

// Export singleton instance
export const tuningWebSocket = new TuningWebSocketService();
