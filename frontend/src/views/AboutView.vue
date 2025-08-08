<template>
  <div class="min-h-screen bg-gray-50 py-8">
    <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900">About Amplitude</h1>
        <p class="mt-2 text-gray-600">
          Learn about our AI-powered baritone ukulele learning system
        </p>
      </div>

      <!-- About content -->
      <div class="card">
        <div class="prose max-w-none">
          <h2>The Future of Music Learning</h2>
          <p>
            Amplitude represents a new paradigm in music education, specifically designed for the baritone ukulele. 
            By combining cutting-edge AI technology with computer vision and audio processing, we provide 
            personalized, real-time feedback that adapts to your learning style.
          </p>

          <h3>Our Technology</h3>
          <ul>
            <li><strong>GPT OSS Integration:</strong> Local AI processing for intelligent song analysis and conversion</li>
            <li><strong>MediaPipe Computer Vision:</strong> Real-time hand and finger tracking for precise feedback</li>
            <li><strong>Advanced Audio Processing:</strong> High-accuracy tuning with cent-level precision</li>
            <li><strong>Privacy-First:</strong> All processing happens locally on your device</li>
          </ul>

          <h3>Why Baritone Ukulele?</h3>
          <p>
            The baritone ukulele offers a unique bridge between guitar and traditional ukulele, with its 
            D-G-B-E tuning matching the top four strings of a guitar. This makes it perfect for guitarists 
            looking to explore ukulele, or ukulele players wanting to expand their range.
          </p>

          <h3>Open Source & Community</h3>
          <p>
            Amplitude is built with modern web technologies and follows open source principles. 
            We believe in transparent, community-driven development that benefits all musicians.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Static about page, no additional logic needed
</script>

<style scoped>
.prose h2 {
  @apply text-xl font-semibold text-gray-900 mt-6 mb-3;
}

.prose h3 {
  @apply text-lg font-medium text-gray-900 mt-4 mb-2;
}

.prose p {
  @apply text-gray-600 mb-4 leading-relaxed;
}

.prose ul {
  @apply text-gray-600 mb-4;
}

.prose li {
  @apply mb-2;
}

.prose strong {
  @apply font-medium text-gray-900;
}
</style>
