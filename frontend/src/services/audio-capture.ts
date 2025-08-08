/**
 * Audio Capture Service
 * Handles microphone access and audio processing for tuning
 */

import { logger } from '@/services/logger';

export interface AudioCaptureConfig {
  sampleRate: number;
  bufferSize: number;
  channelCount: number;
  autoGainControl: boolean;
  noiseSuppression: boolean;
  echoCancellation: boolean;
}

export type AudioDataCallback = (audioData: Float32Array, sampleRate: number) => void;
export type ErrorCallback = (error: string) => void;

export class AudioCaptureService {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyserNode: AnalyserNode | null = null;
  private audioWorkletNode: AudioWorkletNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  
  private isCapturing = false;
  private animationFrameId: number | null = null;
  private isWorkletLoaded = false;
  
  private onAudioData: AudioDataCallback | null = null;
  private onError: ErrorCallback | null = null;

  private readonly defaultConfig: AudioCaptureConfig = {
    sampleRate: 44100,
    bufferSize: 4096,
    channelCount: 1, // Mono for better pitch detection
    autoGainControl: false, // Disable AGC for accurate tuning
    noiseSuppression: false, // Disable noise suppression for raw audio
    echoCancellation: false, // Disable echo cancellation
  };

  constructor(private config: AudioCaptureConfig = {} as AudioCaptureConfig) {
    this.config = { ...this.defaultConfig, ...config };
  }

  /**
   * Initialize audio capture
   */
  async initialize(): Promise<void> {
    try {
      // Request microphone access with specific constraints for tuning
      const constraints: MediaStreamConstraints = {
        audio: {
          sampleRate: this.config.sampleRate,
          channelCount: this.config.channelCount,
          autoGainControl: this.config.autoGainControl,
          noiseSuppression: this.config.noiseSuppression,
          echoCancellation: this.config.echoCancellation,
          // Additional constraints for better audio quality
          // latency: 0, // Minimize latency - not supported in all browsers
          // volume: 1.0, // Maximum volume - not supported in all browsers
        },
        video: false
      };

      this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      
      // Create audio context with the desired sample rate
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: this.config.sampleRate,
        latencyHint: 'interactive' // Low latency for real-time processing
      });

      // Load AudioWorklet processor
      if (!this.isWorkletLoaded) {
        await this.audioContext.audioWorklet.addModule('/audio-worklet-processor.js');
        this.isWorkletLoaded = true;
      }

      // Create audio nodes
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyserNode = this.audioContext.createAnalyser();
      
      // Configure analyser for pitch detection
      this.analyserNode.fftSize = this.config.bufferSize * 2; // Power of 2
      this.analyserNode.smoothingTimeConstant = 0; // No smoothing for accurate pitch detection
      this.analyserNode.minDecibels = -90;
      this.analyserNode.maxDecibels = -10;

      // Create AudioWorklet node for audio data extraction
      this.audioWorkletNode = new AudioWorkletNode(this.audioContext, 'audio-capture-processor', {
        processorOptions: {
          bufferSize: this.config.bufferSize,
          channelCount: this.config.channelCount,
        }
      });

      // Set up audio processing message handler
      this.audioWorkletNode.port.onmessage = (event) => {
        const { type, data } = event.data;
        
        if (type === 'audiodata' && this.isCapturing && this.onAudioData) {
          this.onAudioData(data.audioData, data.sampleRate);
        }
      };

      // Connect audio nodes
      this.sourceNode.connect(this.analyserNode);
      this.analyserNode.connect(this.audioWorkletNode);
      this.audioWorkletNode.connect(this.audioContext.destination);

      logger.info('Audio capture initialized successfully', {
        service: 'audio-capture',
        sampleRate: this.audioContext.sampleRate,
        bufferSize: this.config.bufferSize,
        channelCount: this.config.channelCount,
        audioContextState: this.audioContext.state,
        usingAudioWorklet: true,
      });
      
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);
      logger.error('Failed to initialize audio capture', {
        service: 'audio-capture',
        errorType: (error as Error).name,
        userFriendlyMessage: errorMessage,
        config: this.config,
      });
      this.onError?.(errorMessage);
      throw new Error(errorMessage);
    }
  }

  /**
   * Start capturing audio
   */
  async startCapture(): Promise<void> {
    if (!this.audioContext || !this.audioWorkletNode) {
      throw new Error('Audio capture not initialized');
    }

    if (this.isCapturing) {
      logger.warn('Audio capture already active', {
        service: 'audio-capture',
        audioContextState: this.audioContext?.state,
      });
      return;
    }

    try {
      // Resume audio context if suspended
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      this.isCapturing = true;
      
      // Send start message to AudioWorklet processor
      this.audioWorkletNode.port.postMessage({
        type: 'start'
      });

      logger.info('Started audio capture for tuning', {
        service: 'audio-capture',
        audioContextState: this.audioContext.state,
        sampleRate: this.audioContext.sampleRate,
        usingAudioWorklet: true,
      });
      
    } catch (error) {
      const errorMessage = `Failed to start audio capture: ${error}`;
      logger.error('Failed to start audio capture', {
        service: 'audio-capture',
        audioContextState: this.audioContext?.state,
      });
      this.onError?.(errorMessage);
      throw new Error(errorMessage);
    }
  }

  /**
   * Stop capturing audio
   */
  stopCapture(): void {
    this.isCapturing = false;
    
    // Send stop message to AudioWorklet processor
    if (this.audioWorkletNode) {
      this.audioWorkletNode.port.postMessage({
        type: 'stop'
      });
    }
    
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    logger.info('Stopped audio capture', {
      service: 'audio-capture',
      wasCapturing: this.isCapturing,
      usingAudioWorklet: !!this.audioWorkletNode,
    });
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.stopCapture();

    // Disconnect and clean up audio nodes
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }

    if (this.audioWorkletNode) {
      this.audioWorkletNode.disconnect();
      this.audioWorkletNode.port.onmessage = null;
      this.audioWorkletNode = null;
    }

    // Close audio context
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    // Stop media stream
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    logger.info('Audio capture resources cleaned up', {
      service: 'audio-capture',
      hadAudioContext: !!this.audioContext,
      hadMediaStream: !!this.mediaStream,
      usingAudioWorklet: true,
    });
  }

  /**
   * Get current audio level (for visual feedback)
   */
  getAudioLevel(): number {
    if (!this.analyserNode) return 0;

    const bufferLength = this.analyserNode.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyserNode.getByteFrequencyData(dataArray);

    // Calculate RMS level
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    
    const rms = Math.sqrt(sum / bufferLength);
    return rms / 255; // Normalize to 0-1
  }

  /**
   * Check if audio capture is active
   */
  isActive(): boolean {
    return this.isCapturing;
  }

  /**
   * Get current sample rate
   */
  getSampleRate(): number {
    return this.audioContext?.sampleRate || this.config.sampleRate;
  }

  /**
   * Get audio context (for chord detection service)
   */
  getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  /**
   * Get source node (for chord detection service)
   */
  getSourceNode(): MediaStreamAudioSourceNode | null {
    return this.sourceNode;
  }

  /**
   * Get analyser node (for chord detection service)
   */
  getAnalyserNode(): AnalyserNode | null {
    return this.analyserNode;
  }

  /**
   * Set audio data callback
   */
  setAudioDataCallback(callback: AudioDataCallback): void {
    this.onAudioData = callback;
  }

  /**
   * Set error callback
   */
  setErrorCallback(callback: ErrorCallback): void {
    this.onError = callback;
  }

  /**
   * Check if audio capture is supported
   */
  static isSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /**
   * Request microphone permissions
   */
  static async requestPermissions(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop()); // Clean up test stream
      return true;
    } catch (error) {
      logger.warn('Microphone permission denied', {
        service: 'audio-capture',
        errorType: (error as Error).name,
      });
      return false;
    }
  }

  /**
   * Get available audio input devices
   */
  static async getAudioInputDevices(): Promise<MediaDeviceInfo[]> {
    if (!this.isSupported()) {
      return [];
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(device => device.kind === 'audioinput');
    } catch (error) {
      logger.error('Failed to enumerate audio devices', {
        service: 'audio-capture',
      });
      return [];
    }
  }

  /**
   * Get user-friendly error message
   */
  private getErrorMessage(error: any): string {
    if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
      return 'Microphone access denied. Please allow microphone permissions and try again.';
    }
    
    if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
      return 'No microphone found. Please connect a microphone and try again.';
    }
    
    if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
      return 'Microphone is already in use by another application.';
    }
    
    if (error?.name === 'OverconstrainedError' || error?.name === 'ConstraintNotSatisfiedError') {
      return 'Audio constraints not supported by your device.';
    }
    
    return error?.message || 'Unknown audio error occurred';
  }
}
