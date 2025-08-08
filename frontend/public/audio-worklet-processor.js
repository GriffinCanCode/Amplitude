/**
 * AudioWorklet Processor for Real-time Audio Processing
 * Replaces the deprecated ScriptProcessorNode
 */

class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    
    // Configuration from options
    this.bufferSize = options?.processorOptions?.bufferSize || 4096;
    this.channelCount = options?.processorOptions?.channelCount || 1;
    
    // Internal buffer to accumulate samples
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
    
    // Processing state
    this.isCapturing = true;
    
    // Listen for messages from main thread
    this.port.onmessage = (event) => {
      const { type, data } = event.data;
      
      switch (type) {
        case 'start':
          this.isCapturing = true;
          break;
        case 'stop':
          this.isCapturing = false;
          break;
        case 'configure':
          if (data.bufferSize && data.bufferSize !== this.bufferSize) {
            this.bufferSize = data.bufferSize;
            this.buffer = new Float32Array(this.bufferSize);
            this.bufferIndex = 0;
          }
          break;
      }
    };
  }

  process(inputs, outputs, parameters) {
    // Get the first input (microphone)
    const input = inputs[0];
    
    if (!input || !input[0] || !this.isCapturing) {
      return true; // Keep processor alive
    }
    
    // Get the first channel (mono)
    const inputChannel = input[0];
    const inputLength = inputChannel.length;
    
    // Accumulate samples in our buffer
    for (let i = 0; i < inputLength; i++) {
      this.buffer[this.bufferIndex] = inputChannel[i];
      this.bufferIndex++;
      
      // When buffer is full, send it to main thread
      if (this.bufferIndex >= this.bufferSize) {
        // Create a copy of the buffer to send
        const audioData = new Float32Array(this.buffer);
        
        // Send audio data to main thread
        this.port.postMessage({
          type: 'audiodata',
          data: {
            audioData: audioData,
            sampleRate: sampleRate,
            timestamp: currentTime
          }
        });
        
        // Reset buffer
        this.bufferIndex = 0;
      }
    }
    
    // Keep the processor alive
    return true;
  }
}

// Register the processor
registerProcessor('audio-capture-processor', AudioCaptureProcessor);
