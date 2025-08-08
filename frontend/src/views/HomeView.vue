<template>
  <div class="min-h-screen bg-gradient-to-br from-primary-50 to-accent-50">
    <!-- Hero Section -->
    <div class="relative overflow-hidden">
      <div class="max-w-7xl mx-auto">
        <div class="relative z-10 pb-8 sm:pb-16 md:pb-20 lg:pb-28 xl:pb-32">
          <main class="mt-10 mx-auto max-w-7xl px-4 sm:mt-12 sm:px-6 md:mt-16 lg:mt-20 lg:px-8 xl:mt-28">
            <div class="sm:text-center lg:text-left">
              <h1 class="text-4xl tracking-tight font-extrabold text-gray-900 sm:text-5xl md:text-6xl">
                <span class="block xl:inline">Master the</span>
                <span class="block text-primary-600 xl:inline">Baritone Ukulele</span>
                <span class="block xl:inline">with AI</span>
              </h1>
              <p class="mt-3 text-base text-gray-500 sm:mt-5 sm:text-lg sm:max-w-xl sm:mx-auto md:mt-5 md:text-xl lg:mx-0">
                Learn your favorite songs with AI-powered feedback, real-time computer vision guidance, 
                and a high-accuracy tuner designed specifically for baritone ukulele (D-G-B-E tuning).
              </p>
              <div class="mt-5 sm:mt-8 sm:flex sm:justify-center lg:justify-start">
                <div class="rounded-md shadow">
                  <router-link
                    to="/search"
                    class="w-full flex items-center justify-center px-8 py-3 border border-transparent text-base font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700 md:py-4 md:text-lg md:px-10 transition-colors"
                  >
                    Find Songs to Learn
                  </router-link>
                </div>
                <div class="mt-3 sm:mt-0 sm:ml-3">
                  <router-link
                    to="/tuner"
                    class="w-full flex items-center justify-center px-8 py-3 border border-transparent text-base font-medium rounded-md text-primary-700 bg-primary-100 hover:bg-primary-200 md:py-4 md:text-lg md:px-10 transition-colors"
                  >
                    Tune Your Ukulele
                  </router-link>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>

    <!-- Features Section -->
    <div class="py-12 bg-white">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="lg:text-center">
          <h2 class="text-base text-primary-600 font-semibold tracking-wide uppercase">Features</h2>
          <p class="mt-2 text-3xl leading-8 font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            Everything you need to learn
          </p>
          <p class="mt-4 max-w-2xl text-xl text-gray-500 lg:mx-auto">
            Our AI-powered system provides comprehensive learning tools designed specifically for baritone ukulele.
          </p>
        </div>

        <div class="mt-10">
          <div class="space-y-10 md:space-y-0 md:grid md:grid-cols-2 md:gap-x-8 md:gap-y-10">
            <!-- Feature 1: AI Song Analysis -->
            <div class="relative">
              <dt>
                <div class="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-500 text-white">
                  <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
                  </svg>
                </div>
                <p class="ml-16 text-lg leading-6 font-medium text-gray-900">AI Song Analysis</p>
              </dt>
              <dd class="mt-2 ml-16 text-base text-gray-500">
                Our AI analyzes guitar tabs and converts them to baritone ukulele format, identifying chord progressions and providing learning insights.
              </dd>
            </div>

            <!-- Feature 2: Real-time Feedback -->
            <div class="relative">
              <dt>
                <div class="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-500 text-white">
                  <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/>
                  </svg>
                </div>
                <p class="ml-16 text-lg leading-6 font-medium text-gray-900">Computer Vision Guidance</p>
              </dt>
              <dd class="mt-2 ml-16 text-base text-gray-500">
                MediaPipe-powered hand tracking provides real-time feedback on finger positioning and fret accuracy.
              </dd>
            </div>

            <!-- Feature 3: Accurate Tuning -->
            <div class="relative">
              <dt>
                <div class="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-500 text-white">
                  <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"/>
                  </svg>
                </div>
                <p class="ml-16 text-lg leading-6 font-medium text-gray-900">High-Accuracy Tuner</p>
              </dt>
              <dd class="mt-2 ml-16 text-base text-gray-500">
                Precision tuner calibrated specifically for baritone ukulele (D-G-B-E) with cent-level accuracy.
              </dd>
            </div>

            <!-- Feature 4: Chord Progressions -->
            <div class="relative">
              <dt>
                <div class="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-500 text-white">
                  <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14-4H5m14 8H5m14 4H5"/>
                  </svg>
                </div>
                <p class="ml-16 text-lg leading-6 font-medium text-gray-900">Essential Progressions</p>
              </dt>
              <dd class="mt-2 ml-16 text-base text-gray-500">
                Master the 5 essential chord progressions that form the foundation of thousands of popular songs.
              </dd>
            </div>

            <!-- Feature 5: Nexus Sound Machine -->
            <div class="relative md:col-span-2">
              <dt>
                <div class="absolute flex items-center justify-center h-12 w-12 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                  <svg class="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2L13.09 8.26L22 9L13.09 9.74L12 16L10.91 9.74L2 9L10.91 8.26L12 2Z"/>
                  </svg>
                </div>
                <p class="ml-16 text-lg leading-6 font-medium text-gray-900">Nexus Sound Machine</p>
              </dt>
              <dd class="mt-2 ml-16 text-base text-gray-500">
                Create unique compositions with our 3D drag-and-drop sound playground. Manipulate audio blocks in a stunning 3D environment powered by Three.js and Web Audio API for an immersive music creation experience.
              </dd>
              <div class="mt-4 ml-16">
                <router-link
                  to="/nexus"
                  class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 transition-all duration-200 transform hover:scale-105 shadow-md hover:shadow-lg"
                >
                  <svg class="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2L13.09 8.26L22 9L13.09 9.74L12 16L10.91 9.74L2 9L10.91 8.26L12 2Z"/>
                  </svg>
                  Try Nexus Sound Machine
                </router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Start Section -->
    <div class="bg-primary-700">
      <div class="max-w-2xl mx-auto text-center py-16 px-4 sm:py-20 sm:px-6 lg:px-8">
        <h2 class="text-3xl font-extrabold text-white sm:text-4xl">
          <span class="block">Ready to start learning?</span>
        </h2>
        <p class="mt-4 text-lg leading-6 text-primary-200">
          Begin your baritone ukulele journey with AI-powered guidance and real-time feedback.
        </p>
        <div class="mt-8 flex flex-col sm:flex-row sm:justify-center sm:space-x-4 space-y-3 sm:space-y-0">
          <router-link
            to="/progressions"
            class="inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-primary-600 bg-white hover:bg-primary-50 transition-colors"
          >
            Learn Chord Progressions
          </router-link>
          <router-link
            to="/search"
            class="inline-flex items-center justify-center px-5 py-3 border border-transparent text-base font-medium rounded-md text-white bg-primary-600 hover:bg-primary-500 transition-colors"
          >
            Find a Song
          </router-link>
        </div>
      </div>
    </div>

    <!-- Stats Section -->
    <div class="bg-white py-12">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div class="text-center">
            <div class="text-2xl font-bold text-primary-600">5</div>
            <div class="text-sm text-gray-500">Essential Progressions</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-primary-600">±1¢</div>
            <div class="text-sm text-gray-500">Tuning Accuracy</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-primary-600">30fps</div>
            <div class="text-sm text-gray-500">Real-time Tracking</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-primary-600">100%</div>
            <div class="text-sm text-gray-500">Local Processing</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useAppStore } from '@/stores/app';
import { useLogging, useUserInteractionLogging } from '@/composables/useLogging';

const appStore = useAppStore();

// Logging setup
const componentLogger = useLogging({ 
  componentName: 'HomeView',
  trackLifecycle: true 
});
const userInteractionLogger = useUserInteractionLogging();

onMounted(() => {
  componentLogger.info('HomeView mounted, setting current view to search');
  appStore.setCurrentView('search');
  
  // Track page view
  userInteractionLogger.logNavigation('/home', {
    landingPage: true,
    timestamp: new Date().toISOString(),
  });
});
</script>
