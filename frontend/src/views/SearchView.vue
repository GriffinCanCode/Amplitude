<template>
  <div class="min-h-screen bg-gray-50 py-8">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <!-- Header -->
      <div class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900">Find Songs to Learn</h1>
        <p class="mt-2 text-gray-600">
          Search for your favorite songs and convert them to baritone ukulele format
        </p>
        <div v-if="!apiAvailable" class="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
          <div class="flex items-center">
            <svg class="w-4 h-4 text-yellow-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
            </svg>
            <span class="text-sm text-yellow-800">
              API offline - using sample data for demonstration
            </span>
          </div>
        </div>
      </div>

      <!-- Search Form -->
      <div class="card mb-8">
        <form @submit.prevent="searchSongs" class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label for="artist" class="block text-sm font-medium text-gray-700 mb-2">
                Artist
              </label>
              <input
                id="artist"
                v-model="searchForm.artist"
                type="text"
                class="input-primary"
                placeholder="Enter artist name..."
                required
              />
            </div>
            <div>
              <label for="title" class="block text-sm font-medium text-gray-700 mb-2">
                Song Title
              </label>
              <input
                id="title"
                v-model="searchForm.title"
                type="text"
                class="input-primary"
                placeholder="Enter song title..."
                required
              />
            </div>
          </div>
          
          <div class="flex justify-between items-center">
            <div class="flex items-center space-x-4">
              <label class="block text-sm font-medium text-gray-700">
                Source:
              </label>
              <select v-model="searchForm.source" class="input-primary w-40">
                <option value="auto">Auto</option>
                <option value="ultimate-guitar">Ultimate Guitar</option>
                <option value="songsterr">Songsterr</option>
              </select>
            </div>
            
            <button
              type="submit"
              :disabled="isSearching"
              class="btn-primary flex items-center space-x-2"
            >
              <svg v-if="isSearching" class="spinner w-4 h-4" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none" />
              </svg>
              <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
              <span>{{ isSearching ? 'Searching...' : 'Search' }}</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Search Results -->
      <div v-if="searchResults" class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-xl font-semibold text-gray-900">
            Search Results
            <span class="text-sm font-normal text-gray-500 ml-2">
              ({{ searchResults.total }} found)
            </span>
          </h2>
        </div>

        <!-- No results -->
        <div v-if="searchResults.songs.length === 0" class="card text-center py-12">
          <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0112 15c-2.34 0-4.29-1.02-5.7-2.536M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
          </svg>
          <h3 class="mt-4 text-lg font-medium text-gray-900">No songs found</h3>
          <p class="mt-2 text-gray-500">
            Try adjusting your search terms or check the spelling.
          </p>
        </div>

        <!-- Results grid -->
        <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div
            v-for="song in searchResults.songs"
            :key="song.id"
            class="card-hover cursor-pointer"
            @click="selectSong(song)"
          >
            <div class="flex items-start justify-between">
              <div class="flex-1 min-w-0">
                <h3 class="text-lg font-medium text-gray-900 truncate">
                  {{ song.title }}
                </h3>
                <p class="text-sm text-gray-500 truncate">{{ song.artist }}</p>
              </div>
              <span
                class="badge ml-2 flex-shrink-0"
                :class="{
                  'difficulty-beginner': song.difficulty === 'beginner',
                  'difficulty-intermediate': song.difficulty === 'intermediate',
                  'difficulty-advanced': song.difficulty === 'advanced'
                }"
              >
                {{ song.difficulty }}
              </span>
            </div>
            
            <div class="mt-4 space-y-2">
              <div class="flex items-center text-sm text-gray-600">
                <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"/>
                </svg>
                Key: {{ song.key }} | Tempo: {{ song.tempo }} BPM
              </div>
              
              <div class="flex items-center text-sm text-gray-600">
                <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14-4H5m14 8H5m14 4H5"/>
                </svg>
                Progression: {{ song.progression.slice(0, 4).join(' - ') }}
                <span v-if="song.progression.length > 4" class="text-gray-400">...</span>
              </div>
              
              <div class="flex flex-wrap gap-1 mt-2">
                <span
                  v-for="tag in song.tags.slice(0, 3)"
                  :key="tag"
                  class="badge-secondary text-xs"
                >
                  {{ tag }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick suggestions -->
      <div v-if="!searchResults" class="mt-12">
        <h2 class="text-xl font-semibold text-gray-900 mb-6">Popular Songs for Baritone Ukulele</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            v-for="suggestion in popularSongs"
            :key="suggestion.id"
            @click="searchSuggestion(suggestion)"
            class="card-hover text-left p-4"
          >
            <h3 class="font-medium text-gray-900">{{ suggestion.title }}</h3>
            <p class="text-sm text-gray-500">{{ suggestion.artist }}</p>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import type { Song, SearchResults } from '@/types';
import { useAppStore } from '@/stores/app';
import { apiService } from '@/services/api';
import { useLogging, useUserInteractionLogging } from '@/composables/useLogging';

const router = useRouter();
const appStore = useAppStore();

// Logging setup
const componentLogger = useLogging({ 
  componentName: 'SearchView',
  trackLifecycle: true 
});
const userInteractionLogger = useUserInteractionLogging();

// Reactive state
const searchForm = reactive({
  artist: '',
  title: '',
  source: 'auto' as 'auto' | 'ultimate-guitar' | 'songsterr',
});

const isSearching = ref(false);
const searchResults = ref<SearchResults | null>(null);
const apiAvailable = ref(true);

// Popular songs suggestions
const popularSongs = ref([
  { id: '1', title: 'Somewhere Over the Rainbow', artist: 'Israel Kamakawiwoʻole' },
  { id: '2', title: 'Riptide', artist: 'Vance Joy' },
  { id: '3', title: 'I\'m Yours', artist: 'Jason Mraz' },
  { id: '4', title: 'Can\'t Help Myself', artist: 'The Four Tops' },
  { id: '5', title: 'What a Wonderful World', artist: 'Louis Armstrong' },
  { id: '6', title: 'Dream a Little Dream', artist: 'Ella Fitzgerald' },
]);

// Methods
const searchSongs = async (): Promise<void> => {
  if (!searchForm.artist.trim() || !searchForm.title.trim()) {
    return;
  }

  isSearching.value = true;
  
  try {
    await appStore.withLoading(async () => {
      try {
        // Call the real API
        const results = await apiService.searchSongs({
          artist: searchForm.artist,
          title: searchForm.title,
          source: searchForm.source,
        });
        
        searchResults.value = results;
      } catch (error) {
        componentLogger.error('API search failed, falling back to mock data', {
          searchQuery: { artist: searchForm.artist, title: searchForm.title },
          source: searchForm.source,
        }, error as Error);
        apiAvailable.value = false;
        
        // Fallback to mock data if API is unavailable
        const mockSong: Song = {
          id: '1',
          title: searchForm.title,
          artist: searchForm.artist,
          key: 'C',
          tempo: 120,
          timeSignature: [4, 4],
          difficulty: 'beginner',
          progression: ['C', 'Am', 'F', 'G'],
          tabs: [
            {
              string: 'E',
              frets: [0, 0, 1, 0],
              timing: [1, 1, 1, 1],
            },
          ],
          chords: [
            {
              name: 'C',
              frets: [0, 0, 0, 3],
              fingers: [0, 0, 0, 3],
              difficulty: 'beginner',
            },
          ],
          duration: 180,
          tags: ['pop', 'easy', 'beginner', 'offline'],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        searchResults.value = {
          songs: [mockSong],
          total: 1,
          page: 1,
          limit: 20,
        };
      }
    }, 'Searching for songs...');
  } catch (error) {
    componentLogger.error('Search operation failed', {
      searchQuery: { artist: searchForm.artist, title: searchForm.title },
      source: searchForm.source,
    }, error as Error);
  } finally {
    isSearching.value = false;
  }
};

const searchSuggestion = (suggestion: { title: string; artist: string }): void => {
  componentLogger.info('User selected song suggestion', {
    suggestion,
    previousSearch: { artist: searchForm.artist, title: searchForm.title }
  });
  
  searchForm.title = suggestion.title;
  searchForm.artist = suggestion.artist;
  
  userInteractionLogger.logClick('song-suggestion', {
    suggestionTitle: suggestion.title,
    suggestionArtist: suggestion.artist,
  });
  
  searchSongs();
};

const selectSong = (song: Song): void => {
  componentLogger.info('User selected song for practice', {
    songId: song.id,
    songTitle: song.title,
    songArtist: song.artist,
    difficulty: song.difficulty,
  });
  
  userInteractionLogger.logNavigation(`/song/${song.id}`, {
    songId: song.id,
    songTitle: song.title,
    navigationType: 'song-selection',
  });
  
  router.push(`/song/${song.id}`);
};

const loadPopularSongs = async (): Promise<void> => {
  try {
    const popular = await apiService.getPopularSongs();
    popularSongs.value = popular;
  } catch (error) {
    componentLogger.warn('Failed to load popular songs from API, using fallback', {
      fallbackSongsCount: popularSongs.value.length,
    });
    // Keep the default popular songs as fallback
  }
};

// Load popular songs on component mount
onMounted(() => {
  loadPopularSongs();
});
</script>
