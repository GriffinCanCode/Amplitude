import { fetchWithLogging } from '@/utils/api-logger';
import { logger } from '@/services/logger';
import { API_CONFIG, buildApiUrl, type BackendApiResponse } from '@/config/api';
import type {
  Song,
  SearchResults,
  SearchSongRequest,
  TuningRequest,
  TuningResponse,
  BaritoneUkuleleStrings,
  PopularSong,
  ApiStatusResponse,
  TuningHealthResponse,
  TuningReferenceResponse,
  CacheHealthResponse,
  CacheMetricsResponse,
  CacheInvalidationResponse
} from '@/types/api';

// Use the centralized BackendApiResponse type
type ApiResponse<T = unknown> = BackendApiResponse<T>;

export class ApiService {
  private readonly maxRetries = API_CONFIG.retries;
  private readonly baseDelay = 1000; // 1 second
  private readonly timeout = API_CONFIG.timeout;

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    return this.makeRequestWithRetry<T>(endpoint, options, 0);
  }

  private async makeRequestWithRetry<T>(endpoint: string, options: RequestInit = {}, attempt: number): Promise<T> {
    const url = buildApiUrl(endpoint);
    const method = options.method || 'GET';
    const isRetry = attempt > 0;
    
    try {
      if (isRetry) {
        const delay = this.baseDelay * Math.pow(2, attempt - 1); // Exponential backoff
        logger.info(`Retrying API request (attempt ${attempt + 1}/${this.maxRetries + 1})`, {
          endpoint,
          method,
          delay,
          url,
        });
        await this.sleep(delay);
      }
      // Use the logged fetch wrapper
      const response = await fetchWithLogging(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
        metadata: {
          endpoint,
          service: 'api',
        },
      }, {
        includeRequestBody: import.meta.env.DEV,
        includeResponseBody: import.meta.env.DEV,
        includeHeaders: true,
        maxBodyLength: 2000,
      });

      if (!response.ok) {
        const errorText = await response.text();
        const error = new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
        logger.error('API request failed', {
          endpoint,
          method,
          status: response.status,
          statusText: response.statusText,
          url,
          responseText: errorText.substring(0, 500), // Limit error response text
        }, error);
        throw error;
      }

      const data: ApiResponse<T> = await response.json();
      
      if (!data.success) {
        const error = new Error(data.error || 'API request failed');
        logger.error('API business logic error', {
          endpoint,
          method,
          url,
          apiError: data.error,
          apiData: data,
        }, error);
        throw error;
      }

      // Log successful API calls in debug mode
      logger.debug('API request successful', {
        endpoint,
        method,
        url,
        hasData: !!data.data,
        dataType: typeof data.data,
      });

      return data.data;
    } catch (error) {
      const shouldRetry = this.shouldRetryError(error as Error, method) && attempt < this.maxRetries;
      
      if (shouldRetry) {
        logger.warn(`API request failed, will retry (attempt ${attempt + 1}/${this.maxRetries + 1})`, {
          endpoint,
          method,
          url,
          errorType: (error as Error).name,
          errorMessage: (error as Error).message,
          nextRetryDelay: this.baseDelay * Math.pow(2, attempt),
        });
        
        return this.makeRequestWithRetry<T>(endpoint, options, attempt + 1);
      }

      // Final error after all retries exhausted or non-retryable error
      logger.error(`API request failed permanently (${attempt + 1} attempts)`, {
        endpoint,
        method,
        url,
        errorType: (error as Error).name,
        errorMessage: (error as Error).message,
        totalAttempts: attempt + 1,
        maxRetries: this.maxRetries,
      }, error as Error);
      throw error;
    }
  }

  private shouldRetryError(error: Error, method: string): boolean {
    // Don't retry for POST/PUT/DELETE methods to avoid duplicate operations
    if (['POST', 'PUT', 'DELETE'].includes(method.toUpperCase())) {
      return false;
    }

    // Retry for network errors
    if (error.name === 'NetworkError' || error.name === 'TypeError') {
      return true;
    }

    // Retry for specific HTTP status codes (5xx server errors)
    if (error.message.includes('HTTP error! status: 5')) {
      return true;
    }

    // Retry for timeout errors
    if (error.message.includes('timeout') || error.message.includes('aborted')) {
      return true;
    }

    return false;
  }

  /**
   * Search for songs by artist and title
   */
  async searchSongs(request: SearchSongRequest): Promise<SearchResults> {
    return this.makeRequest<SearchResults>(API_CONFIG.endpoints.searchSongs, {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  /**
   * Get popular songs for suggestions
   */
  async getPopularSongs(): Promise<PopularSong[]> {
    return this.makeRequest<PopularSong[]>(API_CONFIG.endpoints.popularSongs);
  }

  /**
   * Get song details by ID
   */
  async getSongById(id: string): Promise<Song> {
    return this.makeRequest<Song>(API_CONFIG.endpoints.songById(id));
  }

  /**
   * Check if the API is available
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(buildApiUrl(API_CONFIG.endpoints.health));
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get API status information
   */
  async getApiStatus(): Promise<ApiStatusResponse> {
    return this.makeRequest(API_CONFIG.endpoints.status);
  }

  /**
   * Analyze audio for pitch detection and tuning
   */
  async analyzeTuning(request: TuningRequest): Promise<TuningResponse> {
    return this.makeRequest<TuningResponse>(API_CONFIG.endpoints.tuningAnalyze, {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  /**
   * Get tuning reference frequencies for baritone ukulele
   */
  async getTuningReference(): Promise<TuningReferenceResponse> {
    return this.makeRequest(API_CONFIG.endpoints.tuningReference);
  }

  /**
   * Check tuning service health
   */
  async checkTuningHealth(): Promise<TuningHealthResponse> {
    return this.makeRequest(API_CONFIG.endpoints.tuningHealth);
  }

  /**
   * Cache management methods
   */
  async getCacheHealth(): Promise<CacheHealthResponse> {
    return this.makeRequest(API_CONFIG.endpoints.cacheHealth);
  }

  async getCacheMetrics(): Promise<CacheMetricsResponse> {
    return this.makeRequest(API_CONFIG.endpoints.cacheMetrics);
  }

  async invalidateCache(pattern?: string): Promise<CacheInvalidationResponse> {
    return this.makeRequest(API_CONFIG.endpoints.cacheInvalidate, {
      method: 'POST',
      body: JSON.stringify({ pattern }),
    });
  }
}

export const apiService = new ApiService();
