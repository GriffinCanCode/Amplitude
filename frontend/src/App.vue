<template>
  <div id="app" class="min-h-screen bg-gray-50">
    <!-- Navigation -->
    <nav class="bg-white shadow-sm border-b border-gray-200">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex justify-between h-16">
          <!-- Logo and main nav -->
          <div class="flex items-center">
            <router-link
              to="/"
              class="flex items-center space-x-2 text-xl font-bold text-primary-600 hover:text-primary-700 transition-colors"
            >
              <svg class="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.94-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
              </svg>
              <span>Amplitude</span>
            </router-link>

            <!-- Desktop navigation -->
            <div class="hidden md:flex md:ml-10 md:space-x-8">
              <router-link
                to="/search"
                class="nav-link"
                active-class="nav-link-active"
              >
                Search Songs
              </router-link>
              <router-link
                to="/progressions"
                class="nav-link"
                active-class="nav-link-active"
              >
                Progressions
              </router-link>
              <router-link
                to="/tuner"
                class="nav-link"
                active-class="nav-link-active"
              >
                Tuner
              </router-link>
              <router-link
                to="/practice"
                class="nav-link"
                active-class="nav-link-active"
              >
                Practice
              </router-link>
              <router-link
                to="/nexus"
                class="nexus-nav-link"
                active-class="nexus-nav-link-active"
              >
                <svg class="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L13.09 8.26L22 9L13.09 9.74L12 16L10.91 9.74L2 9L10.91 8.26L12 2Z"/>
                </svg>
                Nexus
              </router-link>
            </div>
          </div>

          <!-- Right side nav -->
          <div class="flex items-center space-x-4">
            <!-- Settings -->
            <router-link
              to="/settings"
              class="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all"
              title="Settings"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
              </svg>
            </router-link>

            <!-- Mobile menu button -->
            <button
              @click="mobileMenuOpen = !mobileMenuOpen"
              class="md:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all"
            >
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path v-if="!mobileMenuOpen" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/>
                <path v-else stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Mobile navigation -->
        <div v-if="mobileMenuOpen" class="md:hidden pb-3 pt-2 border-t border-gray-200 mt-3">
          <div class="space-y-1">
            <router-link
              to="/search"
              class="mobile-nav-link"
              active-class="mobile-nav-link-active"
              @click="mobileMenuOpen = false"
            >
              Search Songs
            </router-link>
            <router-link
              to="/progressions"
              class="mobile-nav-link"
              active-class="mobile-nav-link-active"
              @click="mobileMenuOpen = false"
            >
              Progressions
            </router-link>
            <router-link
              to="/tuner"
              class="mobile-nav-link"
              active-class="mobile-nav-link-active"
              @click="mobileMenuOpen = false"
            >
              Tuner
            </router-link>
            <router-link
              to="/practice"
              class="mobile-nav-link"
              active-class="mobile-nav-link-active"
              @click="mobileMenuOpen = false"
            >
              Practice
            </router-link>
            <router-link
              to="/nexus"
              class="nexus-mobile-nav-link"
              active-class="nexus-mobile-nav-link-active"
              @click="mobileMenuOpen = false"
            >
              <svg class="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L13.09 8.26L22 9L13.09 9.74L12 16L10.91 9.74L2 9L10.91 8.26L12 2Z"/>
              </svg>
              Nexus Sound Machine
            </router-link>
          </div>
        </div>
      </div>
    </nav>

    <!-- Main content -->
    <main class="flex-1">
      <router-view />
    </main>

    <!-- Global loading overlay -->
    <div
      v-if="isLoading"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
    >
      <div class="bg-white rounded-lg p-6 flex items-center space-x-3">
        <div class="spinner w-6 h-6"></div>
        <span class="text-gray-900 font-medium">{{ loadingMessage }}</span>
      </div>
    </div>

    <!-- Global error notification -->
    <div
      v-if="globalError"
      class="fixed bottom-4 right-4 bg-error-600 text-white p-4 rounded-lg shadow-lg max-w-md z-40 animate-slide-up"
    >
      <div class="flex items-start space-x-3">
        <svg class="w-5 h-5 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
        </svg>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium">{{ globalError }}</p>
        </div>
        <button
          @click="clearError"
          class="flex-shrink-0 text-error-200 hover:text-white"
        >
          <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/>
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAppStore } from '@/stores/app';

const route = useRoute();
const appStore = useAppStore();

const mobileMenuOpen = ref(false);

// Computed properties
const isLoading = computed(() => appStore.isLoading);
const loadingMessage = computed(() => appStore.loadingMessage);
const globalError = computed(() => appStore.error);

// Methods
const clearError = () => {
  appStore.clearError();
};

// Update document title based on route meta
const updateTitle = () => {
  const title = route.meta?.title as string;
  if (title) {
    document.title = title;
  }
};

// Watch route changes
import { watch } from 'vue';
watch(() => route.path, updateTitle, { immediate: true });
</script>

<style scoped>
.nav-link {
  @apply text-gray-600 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium transition-colors;
}

.nav-link-active {
  @apply text-primary-600 bg-primary-50;
}

.mobile-nav-link {
  @apply block px-3 py-2 rounded-md text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors;
}

.mobile-nav-link-active {
  @apply text-primary-600 bg-primary-50;
}

/* Nexus Navigation Styles */
.nexus-nav-link {
  @apply flex items-center px-3 py-2 rounded-md text-sm font-medium transition-all duration-200;
  @apply text-white bg-gradient-to-r from-purple-600 to-pink-600;
  @apply hover:from-purple-700 hover:to-pink-700;
  @apply shadow-md hover:shadow-lg transform hover:scale-105;
}

.nexus-nav-link-active {
  @apply from-purple-700 to-pink-700 shadow-lg scale-105;
}

.nexus-mobile-nav-link {
  @apply flex items-center px-3 py-2 rounded-md text-base font-medium transition-all duration-200;
  @apply text-white bg-gradient-to-r from-purple-600 to-pink-600;
  @apply hover:from-purple-700 hover:to-pink-700;
  @apply shadow-md hover:shadow-lg;
}

.nexus-mobile-nav-link-active {
  @apply from-purple-700 to-pink-700 shadow-lg;
}
</style>
