<template>
  <div class="min-h-screen bg-gray-50 flex items-center justify-center">
    <div class="text-center">
      <h1 class="text-9xl font-bold text-primary-600">404</h1>
      <h2 class="text-2xl font-semibold text-gray-900 mt-4">Page Not Found</h2>
      <p class="text-gray-600 mt-2 max-w-md mx-auto">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div class="mt-8">
        <router-link
          to="/"
          class="btn-primary"
        >
          Go Back Home
        </router-link>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Simple 404 page, no additional logic needed
</script>
