<template>
  <div class="cached-song-search">
    <div class="search-form mb-6">
      <div class="flex gap-4">
        <input
          v-model="searchQuery.artist"
          placeholder="Artist name"
          class="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <input
          v-model="searchQuery.title"
          placeholder="Song title"
          class="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <button
          @click="performSearch"
          :disabled="loading || !canSearch"
          class="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ loading ? 'Searching...' : 'Search' }}
        </button>
      </div>
      
      <div class="flex items-center gap-4 mt-2">
        <label class="flex items-center">
          <input
            v-model="forceRefresh"
            type="checkbox"
            class="mr-2"
          />
          Force refresh (bypass cache)
        </label>
        
        <div v-if="isStale" class="text-yellow-600 text-sm">
          ⚠️ Showing cached results (updating in background)
        </div>
        
        <div v-if="error" class="text-red-600 text-sm">
          ❌ {{ error }}
        </div>
      </div>
    </div>

    <!-- Popular songs (cached) -->
    <div v-if="popularSongs.length > 0" class="popular-songs mb-6">
      <h3 class="text-lg font-semibold mb-3">Popular Songs</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          v-for="song in popularSongs"
          :key="song.id"
          @click="selectPopularSong(song)"
          class="p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <div class="font-medium">{{ song.title }}</div>
          <div class="text-sm text-gray-600">{{ song.artist }}</div>
        </button>
      </div>
    </div>

    <!-- Search results -->
    <div v-if="searchResults" class="search-results">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-lg font-semibold">
          Search Results ({{ searchResults.total }} found)
        </h3>
        
        <div class="flex items-center gap-2 text-sm text-gray-600">
          <span v-if="cacheHit" class="text-green-600">📋 From cache</span>
          <span v-else class="text-blue-600">🌐 From network</span>
          <button
            @click="invalidateSearch"
            class="text-red-600 hover:underline"
          >
            Clear cache
          </button>
        </div>
      </div>

      <div v-if="searchResults.songs.length === 0" class="text-gray-500 text-center py-8">
        No songs found matching your search criteria.
      </div>

      <div v-else class="space-y-4">
        <div
          v-for="song in searchResults.songs"
          :key="song.id"
          class="song-card p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow"
        >
          <div class="flex items-start justify-between">
            <div class="flex-1">
              <h4 class="font-semibold text-lg">{{ song.title }}</h4>
              <p class="text-gray-600">{{ song.artist }}</p>
              <div class="flex items-center gap-4 mt-2 text-sm text-gray-500">
                <span>Key: {{ song.key }}</span>
                <span>Tempo: {{ song.tempo }} BPM</span>
                <span class="capitalize">{{ song.difficulty }}</span>
              </div>
            </div>
            
            <div class="flex flex-col gap-2">
              <button
                @click="loadSongDetails(song.id)"
                :disabled="loadingSong === song.id"
                class="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
              >
                {{ loadingSong === song.id ? 'Loading...' : 'View Details' }}
              </button>
              
              <button
                @click="startPractice(song)"
                class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Practice
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Selected song details (cached) -->
    <div v-if="selectedSong" class="selected-song mt-6 p-6 bg-gray-50 rounded-lg">
      <h3 class="text-xl font-semibold mb-4">{{ selectedSong.title }} - {{ selectedSong.artist }}</h3>
      
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div>
          <div class="text-sm text-gray-600">Key</div>
          <div class="font-medium">{{ selectedSong.key }}</div>
        </div>
        <div>
          <div class="text-sm text-gray-600">Tempo</div>
          <div class="font-medium">{{ selectedSong.tempo }} BPM</div>
        </div>
        <div>
          <div class="text-sm text-gray-600">Time Signature</div>
          <div class="font-medium">{{ selectedSong.timeSignature.join('/') }}</div>
        </div>
        <div>
          <div class="text-sm text-gray-600">Difficulty</div>
          <div class="font-medium capitalize">{{ selectedSong.difficulty }}</div>
        </div>
      </div>

      <div v-if="selectedSong.chords.length > 0" class="chords mb-4">
        <div class="text-sm text-gray-600 mb-2">Chords</div>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="chord in selectedSong.chords"
            :key="chord.name"
            class="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
          >
            {{ chord.name }}
          </span>
        </div>
      </div>

      <button
        @click="selectedSong = null"
        class="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
      >
        Close Details
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useLogging } from '@/composables/useLogging';
import { useCachedApi } from '@/composables/useCache';
import { cachedApiService } from '@/services/cached-api';
import type { Song, SearchResults } from '@/types';

// Initialize component logging
const logger = useLogging({ 
  componentName: 'CachedSongSearch',
  trackLifecycle: true 
});

// Component state
const searchQuery = ref({
  artist: '',
  title: '',
  source: 'auto' as const
});

const forceRefresh = ref(false);
const searchResults = ref<SearchResults | null>(null);
const selectedSong = ref<Song | null>(null);
const popularSongs = ref<any[]>([]);
const loadingSong = ref<string | null>(null);
const cacheHit = ref(false);

// Cached API calls using composable
const {
  data: searchData,
  loading,
  error,
  isStale,
  execute: executeSearch
} = useCachedApi(
  () => cachedApiService.searchSongs(searchQuery.value, { 
    forceRefresh: forceRefresh.value 
  }),
  {
    configKey: 'API_RESPONSES',
    key: computed(() => `search:${searchQuery.value.artist}:${searchQuery.value.title}`).value
  },
  {
    staleWhileRevalidate: true,
    retryOnError: true,
    maxRetries: 2
  }
);

// Computed properties
const canSearch = computed(() => 
  searchQuery.value.artist.trim().length > 0 && 
  searchQuery.value.title.trim().length > 0
);

// Methods
const performSearch = async () => {
  if (!canSearch.value) return;
  
  try {
    const result = await executeSearch();
    searchResults.value = result;
    cacheHit.value = !loading.value; // If not loading, it came from cache
  } catch (err) {
    logger.error('Song search failed', { operation: 'performSearch', query: searchQuery.value }, err);
  }
};

const selectPopularSong = (song: any) => {
  searchQuery.value.artist = song.artist;
  searchQuery.value.title = song.title;
  performSearch();
};

const loadSongDetails = async (songId: string) => {
  loadingSong.value = songId;
  
  try {
    const song = await cachedApiService.getSongById(songId);
    selectedSong.value = song;
  } catch (err) {
    logger.error('Failed to load song details', { operation: 'loadSongDetails', songId }, err as Error);
  } finally {
    loadingSong.value = null;
  }
};

const startPractice = (song: Song) => {
  // Navigate to practice mode with this song
  // This would integrate with your router
  logger.info('Starting practice with song', { operation: 'startPractice', songTitle: song.title, songId: song.id });
};

const invalidateSearch = async () => {
  await cachedApiService.invalidateSearch();
  searchResults.value = null;
};

const loadPopularSongs = async () => {
  try {
    popularSongs.value = await cachedApiService.getPopularSongs();
  } catch (err) {
    logger.error('Failed to load popular songs', { operation: 'loadPopularSongs' }, err);
  }
};

// Lifecycle
onMounted(() => {
  loadPopularSongs();
});
</script>

<style scoped>
.cached-song-search {
  @apply max-w-4xl mx-auto p-6;
}

.song-card {
  transition: all 0.2s ease;
}

.song-card:hover {
  @apply shadow-lg border-gray-300;
}
</style>
