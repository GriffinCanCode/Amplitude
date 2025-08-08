/**
 * API Configuration
 * Centralized configuration for all API and WebSocket endpoints
 */

// Environment-based configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3333/api';
const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:3333';
const NODE_ENV = import.meta.env.NODE_ENV || 'development';

// API endpoints configuration
export const API_CONFIG = {
  baseUrl: API_BASE_URL,
  endpoints: {
    // Search endpoints
    searchSongs: '/search/songs',
    popularSongs: '/search/popular',
    songById: (id: string) => `/songs/${id}`,
    
    // Tuning endpoints
    tuningAnalyze: '/tuning/analyze',
    tuningReference: '/tuning/reference',
    tuningHealth: '/tuning/health',
    
    // Cache endpoints
    cacheHealth: '/cache/health',
    cacheMetrics: '/cache/metrics',
    cacheStats: '/cache/stats',
    cacheInvalidate: '/cache/invalidate',
    
    // System endpoints
    health: '/health',
    status: '/status',
  },
  timeout: 30000, // 30 seconds
  retries: 3,
} as const;

// WebSocket endpoints configuration
export const WS_CONFIG = {
  baseUrl: WS_BASE_URL,
  endpoints: {
    general: '/ws',
    tuningRealtime: '/api/tuning/realtime',
  },
  reconnectAttempts: 5,
  pingInterval: 30000, // 30 seconds
} as const;

// Development vs production settings
export const ENV_CONFIG = {
  isDevelopment: NODE_ENV === 'development',
  isProduction: NODE_ENV === 'production',
  enableLogging: import.meta.env.VITE_ENABLE_LOGGING !== 'false',
  enableCacheDebug: import.meta.env.VITE_ENABLE_CACHE_DEBUG === 'true',
} as const;

// API Response type for consistent backend communication
export interface BackendApiResponse<T = unknown> {
  success: boolean;
  data: T;
  error?: string;
  details?: unknown;
}

// Common API error handling
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// URL builders for consistent endpoint construction
export const buildApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.baseUrl}${endpoint}`;
};

export const buildWsUrl = (endpoint: string): string => {
  return `${WS_CONFIG.baseUrl}${endpoint}`;
};
