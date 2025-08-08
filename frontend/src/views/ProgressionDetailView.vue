<template>
  <div class="min-h-screen bg-gray-50 py-8">
    <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <!-- Back button -->
      <button
        @click="router.go(-1)"
        class="btn-ghost mb-6 flex items-center space-x-2"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
        </svg>
        <span>Back</span>
      </button>

      <!-- Progression details placeholder -->
      <div class="card text-center py-12">
        <h2 class="text-xl font-semibold text-gray-900 mb-2">Chord Progression Details</h2>
        <p class="text-gray-600">
          Progression ID: {{ route.params.id }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'

// Placeholder for progression detail view
const router = useRouter()
const route = useRoute()
</script>
