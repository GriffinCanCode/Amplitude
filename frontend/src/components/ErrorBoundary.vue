<template>
  <div v-if="hasError" class="error-boundary">
    <div class="error-boundary-content">
      <div class="error-icon">
        <svg class="w-12 h-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"/>
        </svg>
      </div>
      <h3 class="error-title">Something went wrong</h3>
      <p class="error-message">{{ friendlyMessage }}</p>
      <div v-if="showDetails" class="error-details">
        <details>
          <summary class="cursor-pointer text-sm text-gray-600 hover:text-gray-800">
            Technical Details
          </summary>
          <pre class="error-stack">{{ errorInfo.message }}</pre>
          <div v-if="errorInfo.errorId" class="text-xs text-gray-500 mt-2">
            Error ID: {{ errorInfo.errorId }}
          </div>
        </details>
      </div>
      <div class="error-actions">
        <button @click="retry" class="btn-primary">
          Try Again
        </button>
        <button @click="reportError" class="btn-secondary ml-3">
          Report Issue
        </button>
      </div>
    </div>
  </div>
  <slot v-else />
</template>

<script setup lang="ts">
import { ref, onErrorCaptured, nextTick } from 'vue';
import { useLogging } from '@/composables/useLogging';
import { useRoute } from 'vue-router';

interface Props {
  fallback?: string;
  showDetails?: boolean;
  onError?: (error: Error, errorInfo: any) => void;
}

const props = withDefaults(defineProps<Props>(), {
  fallback: 'An unexpected error occurred. Please try refreshing the page.',
  showDetails: false,
});

const emit = defineEmits<{
  error: [error: Error, errorInfo: any];
  retry: [];
}>();

// Logging setup
const componentLogger = useLogging({ 
  componentName: 'ErrorBoundary',
  trackLifecycle: true 
});

const route = useRoute();

// Reactive state
const hasError = ref(false);
const errorInfo = ref<{
  error?: Error;
  message?: string;
  errorId?: string;
  timestamp?: string;
  componentStack?: string;
}>({});

const friendlyMessage = ref(props.fallback);

// Error capture
onErrorCaptured((error: Error, instance: any, info: string) => {
  const errorId = `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Log the error with full context
  componentLogger.error('Component error boundary triggered', {
    errorId,
    errorType: error.name,
    errorMessage: error.message,
    componentName: instance?.$options?.name || 'Unknown',
    componentInfo: info,
    route: route.path,
    userAgent: navigator.userAgent,
    timestamp: new Date().toISOString(),
    stack: error.stack,
  }, error);

  // Add breadcrumb
  componentLogger.addBreadcrumb('system', 'Error boundary activated', 'error', {
    errorId,
    component: instance?.$options?.name,
    errorType: error.name,
  });

  // Set error state
  hasError.value = true;
  errorInfo.value = {
    error,
    message: error.message,
    errorId,
    timestamp: new Date().toISOString(),
    componentStack: info,
  };

  // Determine user-friendly message based on error type
  if (error.name === 'ChunkLoadError' || error.message.includes('Loading chunk')) {
    friendlyMessage.value = 'Failed to load application resources. Please refresh the page.';
  } else if (error.name === 'NetworkError' || error.message.includes('fetch')) {
    friendlyMessage.value = 'Network connection issue. Please check your internet connection and try again.';
  } else if (error.name === 'TypeError' && error.message.includes('null')) {
    friendlyMessage.value = 'A component failed to load properly. Please refresh the page.';
  } else {
    friendlyMessage.value = props.fallback;
  }

  // Call custom error handler
  if (props.onError) {
    props.onError(error, { errorId, info, timestamp: errorInfo.value.timestamp });
  }

  // Emit error event
  emit('error', error, errorInfo.value);

  // Prevent the error from propagating further up
  return false;
});

// Methods
const retry = () => {
  componentLogger.info('User initiated error boundary retry', {
    errorId: errorInfo.value.errorId,
    route: route.path,
  });

  // Reset error state
  hasError.value = false;
  errorInfo.value = {};
  friendlyMessage.value = props.fallback;

  emit('retry');

  // Force re-render
  nextTick(() => {
    componentLogger.debug('Error boundary retry completed');
  });
};

const reportError = () => {
  const errorReport = {
    errorId: errorInfo.value.errorId,
    message: errorInfo.value.message,
    timestamp: errorInfo.value.timestamp,
    route: route.path,
    userAgent: navigator.userAgent,
    stack: errorInfo.value.error?.stack,
  };

  componentLogger.info('User initiated error report', {
    errorId: errorInfo.value.errorId,
    reportData: errorReport,
  });

  // In a real application, you would send this to your error reporting service
  // For now, we'll copy it to clipboard
  if (navigator.clipboard) {
    navigator.clipboard.writeText(JSON.stringify(errorReport, null, 2))
      .then(() => {
        componentLogger.debug('Error report copied to clipboard');
        alert('Error details copied to clipboard. Please share this with support.');
      })
      .catch(() => {
        componentLogger.warn('Failed to copy error report to clipboard');
        componentLogger.info('Error Report for manual sharing', { errorReport });
        alert('Please check the console for error details to share with support.');
      });
  } else {
    componentLogger.info('Error Report for manual sharing', { errorReport });
    alert('Please check the console for error details to share with support.');
  }
};
</script>

<style scoped>
.error-boundary {
  min-height: 16rem;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  background-color: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 0.5rem;
}

.error-boundary-content {
  text-align: center;
  max-width: 28rem;
}

.error-icon {
  display: flex;
  justify-content: center;
  margin-bottom: 1rem;
}

.error-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #111827;
  margin-bottom: 0.5rem;
}

.error-message {
  color: #4b5563;
  margin-bottom: 1.5rem;
}

.error-details {
  text-align: left;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background-color: #f9fafb;
  border-radius: 0.25rem;
  border: 1px solid #e5e7eb;
}

.error-stack {
  font-size: 0.75rem;
  color: #374151;
  background-color: white;
  padding: 0.5rem;
  border-radius: 0.25rem;
  border: 1px solid #e5e7eb;
  overflow-x: auto;
  font-family: 'Courier New', monospace;
}

.error-actions {
  display: flex;
  justify-content: center;
}
</style>
