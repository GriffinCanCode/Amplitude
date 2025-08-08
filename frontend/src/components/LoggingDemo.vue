<!--
  Logging System Demo Component
  
  This component demonstrates how to use the new logging system
  with various logging scenarios and best practices.
-->

<template>
  <div class="logging-demo p-6 bg-white rounded-lg shadow-md max-w-4xl mx-auto">
    <h2 class="text-2xl font-bold mb-6 text-gray-900">Logging System Demo</h2>
    
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <!-- Basic Logging -->
      <div class="demo-section">
        <h3 class="text-lg font-semibold mb-3 text-gray-800">Basic Logging</h3>
        <div class="space-y-2">
          <button @click="logTrace" class="demo-btn bg-gray-500">Log Trace</button>
          <button @click="logDebug" class="demo-btn bg-blue-500">Log Debug</button>
          <button @click="logInfo" class="demo-btn bg-green-500">Log Info</button>
          <button @click="logWarn" class="demo-btn bg-yellow-500">Log Warning</button>
          <button @click="logError" class="demo-btn bg-red-500">Log Error</button>
        </div>
      </div>

      <!-- User Interactions -->
      <div class="demo-section">
        <h3 class="text-lg font-semibold mb-3 text-gray-800">User Interactions</h3>
        <div class="space-y-2">
          <button @click="logButtonClick" class="demo-btn bg-purple-500">Track Button Click</button>
          <button @click="logFormSubmit" class="demo-btn bg-indigo-500">Track Form Submit</button>
          <button @click="logNavigation" class="demo-btn bg-pink-500">Track Navigation</button>
          <button @click="logSearch" class="demo-btn bg-teal-500">Track Search</button>
        </div>
      </div>

      <!-- API Calls -->
      <div class="demo-section">
        <h3 class="text-lg font-semibold mb-3 text-gray-800">API Calls</h3>
        <div class="space-y-2">
          <button @click="makeSuccessfulApiCall" class="demo-btn bg-green-600">Successful API Call</button>
          <button @click="makeFailedApiCall" class="demo-btn bg-red-600">Failed API Call</button>
          <button @click="makeSlowApiCall" class="demo-btn bg-orange-600">Slow API Call</button>
        </div>
      </div>

      <!-- Performance Monitoring -->
      <div class="demo-section">
        <h3 class="text-lg font-semibold mb-3 text-gray-800">Performance</h3>
        <div class="space-y-2">
          <button @click="measureSyncOperation" class="demo-btn bg-cyan-500">Measure Sync Operation</button>
          <button @click="measureAsyncOperation" class="demo-btn bg-lime-500">Measure Async Operation</button>
          <button @click="trackMemoryUsage" class="demo-btn bg-amber-500">Track Memory Usage</button>
        </div>
      </div>

      <!-- Error Scenarios -->
      <div class="demo-section">
        <h3 class="text-lg font-semibold mb-3 text-gray-800">Error Scenarios</h3>
        <div class="space-y-2">
          <button @click="throwSyncError" class="demo-btn bg-red-700">Throw Sync Error</button>
          <button @click="throwAsyncError" class="demo-btn bg-red-800">Throw Async Error</button>
          <button @click="throwUnhandledPromiseRejection" class="demo-btn bg-red-900">Unhandled Promise Rejection</button>
        </div>
      </div>

      <!-- State Tracking -->
      <div class="demo-section">
        <h3 class="text-lg font-semibold mb-3 text-gray-800">State Tracking</h3>
        <div class="space-y-2">
          <p class="text-sm text-gray-600">Counter: {{ counter }}</p>
          <button @click="incrementCounter" class="demo-btn bg-blue-600">Increment Counter</button>
          <button @click="updateUserData" class="demo-btn bg-purple-600">Update User Data</button>
        </div>
      </div>
    </div>

    <!-- Breadcrumbs Display -->
    <div class="mt-8">
      <h3 class="text-lg font-semibold mb-3 text-gray-800">Recent Breadcrumbs</h3>
      <div class="bg-gray-50 p-4 rounded-lg max-h-64 overflow-y-auto">
        <pre class="text-sm text-gray-700">{{ JSON.stringify(breadcrumbs, null, 2) }}</pre>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { 
  useLogging, 
  usePerformanceLogging, 
  useUserInteractionLogging 
} from '@/composables/useLogging';
// import { apiService } from '@/services/api'; // Unused for now

// Component setup
const componentLogger = useLogging({ 
  componentName: 'LoggingDemo',
  trackLifecycle: true,
  trackProps: true,
});

const performanceLogger = usePerformanceLogging();
const userInteractionLogger = useUserInteractionLogging();

// Reactive state for demonstration
const counter = ref(0);
const userData = ref({ name: 'John Doe', email: 'john@example.com' });
const breadcrumbs = ref<any[]>([]);

// Track state changes
componentLogger.trackReactiveState(counter, 'counter');
componentLogger.trackReactiveState(userData, 'userData');

// Update breadcrumbs display
const updateBreadcrumbs = () => {
  breadcrumbs.value = componentLogger.getBreadcrumbs().slice(-5);
};

onMounted(() => {
  componentLogger.info('LoggingDemo component mounted');
  updateBreadcrumbs();
  
  // Update breadcrumbs periodically
  setInterval(updateBreadcrumbs, 2000);
});

// Basic logging methods
const logTrace = () => {
  componentLogger.trace('This is a trace message', { level: 'trace', demo: true });
  updateBreadcrumbs();
};

const logDebug = () => {
  componentLogger.debug('This is a debug message', { level: 'debug', demo: true });
  updateBreadcrumbs();
};

const logInfo = () => {
  componentLogger.info('This is an info message', { level: 'info', demo: true });
  updateBreadcrumbs();
};

const logWarn = () => {
  componentLogger.warn('This is a warning message', { level: 'warn', demo: true });
  updateBreadcrumbs();
};

const logError = () => {
  const error = new Error('This is a demo error');
  componentLogger.logComponentError(error, 'Demo error context', { level: 'error', demo: true });
  updateBreadcrumbs();
};

// User interaction logging
const logButtonClick = () => {
  userInteractionLogger.logClick('demo-button', { action: 'demo-click' });
  componentLogger.logComponentEvent('button-clicked', { buttonType: 'demo' });
  updateBreadcrumbs();
};

const logFormSubmit = () => {
  userInteractionLogger.logFormSubmit('demo-form', { formData: { field1: 'value1' } });
  updateBreadcrumbs();
};

const logNavigation = () => {
  userInteractionLogger.logNavigation('/demo-page', { navigationType: 'button-click' });
  updateBreadcrumbs();
};

const logSearch = () => {
  userInteractionLogger.logSearch('demo search query', { searchType: 'demo' });
  updateBreadcrumbs();
};

// API call demonstrations
const makeSuccessfulApiCall = async () => {
  try {
    componentLogger.info('Making successful API call demo');
    // Simulate a successful API call
    const startTime = performance.now();
    await new Promise(resolve => setTimeout(resolve, 500));
    const duration = performance.now() - startTime;
    
    componentLogger.logApiCall('GET', '/api/demo/success', 200, duration, { demo: true });
    updateBreadcrumbs();
  } catch (error) {
    componentLogger.logComponentError(error as Error, 'API call failed');
  }
};

const makeFailedApiCall = async () => {
  const startTime = performance.now();
  try {
    componentLogger.info('Making failed API call demo');
    await new Promise((_, reject) => setTimeout(() => reject(new Error('API call failed')), 300));
  } catch (error) {
    const duration = performance.now() - startTime;
    componentLogger.logApiCall('POST', '/api/demo/error', 500, duration, { 
      demo: true, 
      errorType: 'simulated' 
    });
    componentLogger.logComponentError(error as Error, 'Failed API call demo');
    updateBreadcrumbs();
  }
};

const makeSlowApiCall = async () => {
  try {
    componentLogger.info('Making slow API call demo');
    const result = await performanceLogger.measureAsyncOperation('slow-api-call', async () => {
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { data: 'slow response' };
    }, { demo: true, callType: 'slow' });
    
    componentLogger.info('Slow API call completed', { result });
    updateBreadcrumbs();
  } catch (error) {
    componentLogger.logComponentError(error as Error, 'Slow API call failed');
  }
};

// Performance monitoring
const measureSyncOperation = () => {
  componentLogger.measureComponent('sync-heavy-operation', () => {
    // Simulate heavy computation
    let result = 0;
    for (let i = 0; i < 1000000; i++) {
      result += Math.sqrt(i);
    }
    return result;
  });
  updateBreadcrumbs();
};

const measureAsyncOperation = async () => {
  await performanceLogger.measureAsyncOperation('async-operation-demo', async () => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    return 'async result';
  }, { demo: true });
  updateBreadcrumbs();
};

const trackMemoryUsage = () => {
  performanceLogger.trackMemoryUsage('memory-demo');
  updateBreadcrumbs();
};

// Error scenarios
const throwSyncError = () => {
  try {
    throw new Error('This is a synchronous error for demo purposes');
  } catch (error) {
    componentLogger.logComponentError(error as Error, 'Sync error demo');
    updateBreadcrumbs();
  }
};

const throwAsyncError = async () => {
  try {
    await new Promise((_, reject) => {
      setTimeout(() => reject(new Error('This is an async error for demo purposes')), 100);
    });
  } catch (error) {
    componentLogger.logComponentError(error as Error, 'Async error demo');
    updateBreadcrumbs();
  }
};

const throwUnhandledPromiseRejection = () => {
  // This will be caught by the global handler
  Promise.reject(new Error('This is an unhandled promise rejection for demo purposes'));
  componentLogger.warn('Triggered unhandled promise rejection (will be caught by global handler)');
  updateBreadcrumbs();
};

// State tracking
const incrementCounter = () => {
  counter.value++;
  componentLogger.logComponentEvent('counter-incremented', { newValue: counter.value });
  updateBreadcrumbs();
};

const updateUserData = () => {
  const updatedData = {
    ...userData.value,
    lastUpdated: new Date().toISOString(),
    updateCount: (userData.value as any).updateCount ? (userData.value as any).updateCount + 1 : 1,
  };
  userData.value = updatedData as typeof userData.value;
  componentLogger.logComponentEvent('user-data-updated', { userData: userData.value });
  updateBreadcrumbs();
};
</script>

<style scoped>
.demo-btn {
  @apply px-4 py-2 text-white rounded-md hover:opacity-90 transition-opacity w-full text-sm font-medium;
}

.demo-section {
  @apply p-4 bg-gray-50 rounded-lg;
}
</style>
