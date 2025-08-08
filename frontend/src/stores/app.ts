import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { AppState } from '@/types';

export const useAppStore = defineStore('app', () => {
  // State
  const isLoading = ref(false);
  const loadingMessage = ref('Loading...');
  const error = ref<string | null>(null);
  const currentView = ref<AppState['currentView']>('search');

  // Getters
  const hasError = computed(() => error.value !== null);

  // Actions
  const setLoading = (loading: boolean, message = 'Loading...') => {
    isLoading.value = loading;
    loadingMessage.value = message;
  };

  const setError = (errorMessage: string) => {
    error.value = errorMessage;
    isLoading.value = false;
  };

  const clearError = () => {
    error.value = null;
  };

  const setCurrentView = (view: AppState['currentView']) => {
    currentView.value = view;
  };

  // Utility actions
  const withLoading = async <T>(
    operation: () => Promise<T>,
    message = 'Loading...'
  ): Promise<T> => {
    try {
      setLoading(true, message);
      clearError();
      const result = await operation();
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    // State
    isLoading,
    loadingMessage,
    error,
    currentView,
    
    // Getters
    hasError,
    
    // Actions
    setLoading,
    setError,
    clearError,
    setCurrentView,
    withLoading,
  };
});
