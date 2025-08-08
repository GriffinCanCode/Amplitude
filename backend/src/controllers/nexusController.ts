import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '../config/logger';

export interface BaseSound {
  id: string;
  name: string;
  type: 'kick' | 'snare' | 'hihat' | 'bass';
  frequency: number;
  duration: number;
  waveform: 'sine' | 'square' | 'sawtooth' | 'triangle';
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
  color: string;
  position: {
    x: number;
    y: number;
    z: number;
  };
}

// Base sound library with 4 fundamental sounds
const BASE_SOUNDS: BaseSound[] = [
  {
    id: 'kick-001',
    name: 'Deep Kick',
    type: 'kick',
    frequency: 60,
    duration: 0.5,
    waveform: 'sine',
    envelope: {
      attack: 0.01,
      decay: 0.1,
      sustain: 0.3,
      release: 0.4
    },
    color: '#ff4444',
    position: { x: -2, y: 0, z: 0 }
  },
  {
    id: 'snare-001',
    name: 'Crisp Snare',
    type: 'snare',
    frequency: 200,
    duration: 0.2,
    waveform: 'square',
    envelope: {
      attack: 0.005,
      decay: 0.05,
      sustain: 0.1,
      release: 0.145
    },
    color: '#44ff44',
    position: { x: -1, y: 1, z: 0 }
  },
  {
    id: 'hihat-001',
    name: 'Bright Hi-Hat',
    type: 'hihat',
    frequency: 8000,
    duration: 0.1,
    waveform: 'sawtooth',
    envelope: {
      attack: 0.001,
      decay: 0.02,
      sustain: 0.05,
      release: 0.029
    },
    color: '#4444ff',
    position: { x: 1, y: 1, z: 0 }
  },
  {
    id: 'bass-001',
    name: 'Sub Bass',
    type: 'bass',
    frequency: 80,
    duration: 1.0,
    waveform: 'triangle',
    envelope: {
      attack: 0.1,
      decay: 0.2,
      sustain: 0.5,
      release: 0.2
    },
    color: '#ff44ff',
    position: { x: 2, y: 0, z: 0 }
  }
];

export const nexusController = {
  // Get all base sounds
  getBaseSounds: async (req: FastifyRequest, res: FastifyReply) => {
    try {
      logger.info('Fetching base sounds for Nexus');
      
      return res.send({
        success: true,
        data: {
          sounds: BASE_SOUNDS,
          count: BASE_SOUNDS.length
        }
      });
    } catch (error) {
      logger.error('Error fetching base sounds:', error);
      return res.status(500).send({
        success: false,
        error: 'Failed to fetch base sounds'
      });
    }
  },

  // Get specific sound by ID
  getSound: async (req: FastifyRequest, res: FastifyReply) => {
    try {
      const { id } = (req.params as any);
      const sound = BASE_SOUNDS.find(s => s.id === id);
      
      if (!sound) {
        return res.status(404).send({
          success: false,
          error: 'Sound not found'
        });
      }

      logger.info(`Fetching sound: ${id}`);
      
      return res.send({
        success: true,
        data: sound
      });
    } catch (error) {
      logger.error('Error fetching sound:', error);
      return res.status(500).send({
        success: false,
        error: 'Failed to fetch sound'
      });
    }
  },

  // Generate audio buffer for a sound
  generateAudioBuffer: async (req: FastifyRequest, res: FastifyReply) => {
    try {
      const { id } = (req.params as any);
      const sound = BASE_SOUNDS.find(s => s.id === id);
      
      if (!sound) {
        return res.status(404).send({
          success: false,
          error: 'Sound not found'
        });
      }

      // Generate basic audio parameters for client-side synthesis
      const audioParams = {
        frequency: sound.frequency,
        duration: sound.duration,
        waveform: sound.waveform,
        envelope: sound.envelope,
        sampleRate: 44100
      };

      logger.info(`Generating audio buffer for: ${id}`);
      
      return res.send({
        success: true,
        data: {
          soundId: id,
          audioParams,
          generatedAt: new Date().toISOString()
        }
      });
    } catch (error) {
      logger.error('Error generating audio buffer:', error);
      return res.status(500).send({
        success: false,
        error: 'Failed to generate audio buffer'
      });
    }
  },

  // Save user composition (for future enhancement)
  saveComposition: async (req: FastifyRequest, res: FastifyReply) => {
    try {
      const { name, blocks, arrangement } = (req.body as any);
      
      // For now, just return success - could save to database later
      logger.info(`Saving composition: ${name}`);
      
      return res.send({
        success: true,
        data: {
          compositionId: `comp-${Date.now()}`,
          name,
          savedAt: new Date().toISOString()
        }
      });
    } catch (error) {
      logger.error('Error saving composition:', error);
      return res.status(500).send({
        success: false,
        error: 'Failed to save composition'
      });
    }
  }
};
