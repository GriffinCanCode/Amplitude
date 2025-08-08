import { serviceCache } from '../cache/service-cache';
export class SongSearchService {
    COMMON_PROGRESSIONS = [
        ['C', 'Am', 'F', 'G'], // I-vi-IV-V in C
        ['G', 'Em', 'C', 'D'], // I-vi-IV-V in G
        ['D', 'Bm', 'G', 'A'], // I-vi-IV-V in D
        ['A', 'F#m', 'D', 'E'], // I-vi-IV-V in A
        ['E', 'C#m', 'A', 'B'], // I-vi-IV-V in E
        ['F', 'Dm', 'Bb', 'C'], // I-vi-IV-V in F
        ['C', 'F', 'G', 'C'], // I-IV-V-I in C
        ['G', 'C', 'D', 'G'], // I-IV-V-I in G
        ['Am', 'F', 'C', 'G'], // vi-IV-I-V
        ['Em', 'C', 'G', 'D'], // vi-IV-I-V in G
    ];
    SONG_DATABASE = [
        { artist: 'Israel Kamakawiwoʻole', title: 'Somewhere Over the Rainbow', key: 'C', tempo: 120, difficulty: 'beginner', tags: ['hawaiian', 'classic', 'easy'] },
        { artist: 'Vance Joy', title: 'Riptide', key: 'Am', tempo: 102, difficulty: 'beginner', tags: ['indie', 'pop', 'strumming'] },
        { artist: 'Jason Mraz', title: 'I\'m Yours', key: 'G', tempo: 76, difficulty: 'beginner', tags: ['pop', 'acoustic', 'chill'] },
        { artist: 'The Four Tops', title: 'Can\'t Help Myself', key: 'F', tempo: 120, difficulty: 'intermediate', tags: ['soul', 'motown', 'classic'] },
        { artist: 'Louis Armstrong', title: 'What a Wonderful World', key: 'F', tempo: 76, difficulty: 'beginner', tags: ['jazz', 'classic', 'easy'] },
        { artist: 'Ella Fitzgerald', title: 'Dream a Little Dream', key: 'C', tempo: 120, difficulty: 'intermediate', tags: ['jazz', 'swing', 'classic'] },
        { artist: 'Ed Sheeran', title: 'Perfect', key: 'G', tempo: 95, difficulty: 'beginner', tags: ['pop', 'ballad', 'modern'] },
        { artist: 'Johnny Cash', title: 'Ring of Fire', key: 'G', tempo: 149, difficulty: 'intermediate', tags: ['country', 'classic', 'upbeat'] },
        { artist: 'Bob Marley', title: 'Three Little Birds', key: 'A', tempo: 76, difficulty: 'beginner', tags: ['reggae', 'classic', 'positive'] },
        { artist: 'Leonard Cohen', title: 'Hallelujah', key: 'C', tempo: 112, difficulty: 'intermediate', tags: ['folk', 'ballad', 'spiritual'] },
        { artist: 'The Beatles', title: 'Let It Be', key: 'C', tempo: 73, difficulty: 'beginner', tags: ['rock', 'classic', 'piano'] },
        { artist: 'Eagles', title: 'Hotel California', key: 'Bm', tempo: 75, difficulty: 'advanced', tags: ['rock', 'classic', 'complex'] },
        { artist: 'Oasis', title: 'Wonderwall', key: 'Em', tempo: 87, difficulty: 'beginner', tags: ['rock', 'britpop', 'popular'] },
        { artist: 'Tracy Chapman', title: 'Fast Car', key: 'C', tempo: 115, difficulty: 'beginner', tags: ['folk', 'acoustic', 'storytelling'] },
        { artist: 'House of the Rising Sun', title: 'The Animals', key: 'Am', tempo: 125, difficulty: 'intermediate', tags: ['folk', 'rock', 'classic'] },
    ];
    /**
     * Search for songs based on artist and title
     * Now with intelligent caching for improved performance
     */
    async searchSongs(request) {
        return serviceCache.cacheSongSearch(request, async () => {
            try {
                // Search in our song database
                const matchingSongs = this.SONG_DATABASE.filter(song => song.artist.toLowerCase().includes(request.artist.toLowerCase()) ||
                    song.title.toLowerCase().includes(request.title.toLowerCase()) ||
                    (song.artist.toLowerCase().includes(request.artist.toLowerCase()) &&
                        song.title.toLowerCase().includes(request.title.toLowerCase())));
                if (matchingSongs.length === 0) {
                    // If no exact matches, create a generic song with the search terms
                    return [await this.createGenericSong(request.artist, request.title)];
                }
                // Convert matching songs to full Song objects
                const songs = await Promise.all(matchingSongs.slice(0, 5).map(song => this.enrichSongData({
                    ...song,
                    artist: song.artist,
                    title: song.title
                })));
                return songs;
            }
            catch (error) {
                const { logger } = await import('../config/logger');
                logger.error({
                    operation: 'song_search',
                    artist: request.artist,
                    title: request.title,
                    err: error
                }, 'Song search failed, using fallback');
                // Fallback to a generic song
                return [await this.createGenericSong(request.artist, request.title)];
            }
        });
    }
    /**
     * Create a generic song when no matches are found
     */
    async createGenericSong(artist, title) {
        const key = 'C'; // Default to C major
        const progression = this.getRandomProgression(key);
        const chords = await this.fetchChordsForProgression(progression);
        return {
            id: `${Date.now()}`,
            title,
            artist,
            key,
            tempo: 120,
            timeSignature: [4, 4],
            difficulty: 'beginner',
            progression,
            chords,
            tabs: this.generateBasicTabs(chords),
            duration: 180,
            tags: ['custom', 'user-search'],
            createdAt: new Date(),
            updatedAt: new Date(),
        };
    }
    /**
     * Enrich song data with chords and tabs
     */
    async enrichSongData(baseSong) {
        const progression = this.getProgressionForKey(baseSong.key);
        const chords = await this.fetchChordsForProgression(progression);
        return {
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            title: baseSong.title,
            artist: baseSong.artist,
            key: baseSong.key,
            tempo: baseSong.tempo,
            timeSignature: [4, 4],
            difficulty: baseSong.difficulty,
            progression,
            chords,
            tabs: this.generateBasicTabs(chords),
            duration: 180 + Math.floor(Math.random() * 120), // 3-5 minutes
            tags: baseSong.tags,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
    }
    /**
     * Get a chord progression for a given key
     */
    getProgressionForKey(key) {
        const randomIndex = Math.floor(Math.random() * this.COMMON_PROGRESSIONS.length);
        const progressionInC = this.COMMON_PROGRESSIONS[randomIndex];
        if (!progressionInC) {
            // Fallback to first progression if index is somehow invalid
            const fallback = this.COMMON_PROGRESSIONS[0];
            if (!fallback) {
                // Ultimate fallback if no progressions exist
                return ['C', 'Am', 'F', 'G'];
            }
            return this.transposeProgression(fallback, 'C', key);
        }
        return this.transposeProgression(progressionInC, 'C', key);
    }
    /**
     * Get a random progression
     */
    getRandomProgression(key) {
        const randomIndex = Math.floor(Math.random() * this.COMMON_PROGRESSIONS.length);
        const progressionInC = this.COMMON_PROGRESSIONS[randomIndex];
        if (!progressionInC) {
            // Fallback to first progression if index is somehow invalid
            const fallback = this.COMMON_PROGRESSIONS[0];
            if (!fallback) {
                // Ultimate fallback if no progressions exist
                return ['C', 'Am', 'F', 'G'];
            }
            return this.transposeProgression(fallback, 'C', key);
        }
        return this.transposeProgression(progressionInC, 'C', key);
    }
    /**
     * Transpose a chord progression from one key to another
     */
    transposeProgression(progression, fromKey, toKey) {
        const chromatic = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const fromIndex = chromatic.indexOf(fromKey);
        const toIndex = chromatic.indexOf(toKey);
        const interval = (toIndex - fromIndex + 12) % 12;
        return progression.map(chord => {
            // Handle basic chord transposition (this is simplified)
            const rootMatch = chord.match(/^([A-G][#b]?)/);
            if (!rootMatch)
                return chord;
            const root = rootMatch[1];
            if (!root)
                return chord;
            const rootIndex = chromatic.indexOf(root);
            if (rootIndex === -1)
                return chord;
            const newRootIndex = (rootIndex + interval) % 12;
            const newRoot = chromatic[newRootIndex];
            if (!newRoot)
                return chord;
            return chord.replace(root, newRoot);
        });
    }
    /**
     * Fetch chord data for a progression using the Scales-Chords API
     */
    async fetchChordsForProgression(progression) {
        const chords = [];
        for (const chordName of progression) {
            try {
                const chord = await this.fetchChordData(chordName);
                chords.push(chord);
            }
            catch (error) {
                const { logger } = await import('../config/logger');
                logger.warn({
                    operation: 'fetch_chord_data',
                    chordName,
                    err: error
                }, `Failed to fetch chord data for ${chordName}, using fallback`);
                chords.push(this.getFallbackChord(chordName));
            }
        }
        return chords;
    }
    /**
     * Fetch chord data from Scales-Chords API
     */
    async fetchChordData(chordName) {
        // For now, use fallback chords since the API requires JSONP
        // In a production environment, you'd set up a proxy or use CORS-enabled endpoints
        return this.getFallbackChord(chordName);
    }
    /**
     * Get fallback chord data for common chords
     */
    getFallbackChord(chordName) {
        // Baritone ukulele chord fingerings (D-G-B-E strings)
        const fallbackChords = {
            'C': { name: 'C', frets: [2, 0, 1, 3], fingers: [2, 0, 1, 3], difficulty: 'beginner' },
            'Am': { name: 'Am', frets: [2, 0, 0, 0], fingers: [1, 0, 0, 0], difficulty: 'beginner' },
            'F': { name: 'F', frets: [2, 0, 1, 0], fingers: [2, 0, 1, 0], difficulty: 'intermediate' },
            'G': { name: 'G', frets: [0, 2, 3, 2], fingers: [0, 1, 3, 2], difficulty: 'beginner' },
            'D': { name: 'D', frets: [2, 2, 2, 0], fingers: [1, 2, 3, 0], difficulty: 'beginner' },
            'E': { name: 'E', frets: [4, 4, 4, 0], fingers: [1, 2, 3, 0], difficulty: 'intermediate' },
            'Em': { name: 'Em', frets: [0, 4, 3, 2], fingers: [0, 3, 2, 1], difficulty: 'beginner' },
            'Dm': { name: 'Dm', frets: [1, 2, 2, 3], fingers: [1, 2, 2, 3], difficulty: 'beginner' },
            'A': { name: 'A', frets: [2, 1, 0, 0], fingers: [2, 1, 0, 0], difficulty: 'beginner' },
            'Bm': { name: 'Bm', frets: [4, 2, 2, 2], fingers: [4, 1, 2, 3], difficulty: 'intermediate' },
            'B': { name: 'B', frets: [4, 3, 2, 2], fingers: [4, 3, 1, 2], difficulty: 'intermediate' },
            'Bb': { name: 'Bb', frets: [3, 2, 1, 1], fingers: [4, 3, 1, 2], difficulty: 'intermediate' },
            'F#m': { name: 'F#m', frets: [2, 1, 2, 0], fingers: [2, 1, 3, 0], difficulty: 'intermediate' },
            'C#m': { name: 'C#m', frets: [1, 1, 0, 4], fingers: [1, 2, 0, 4], difficulty: 'intermediate' },
        };
        return fallbackChords[chordName] || {
            name: chordName,
            frets: [0, 0, 0, 0], // 4 strings for baritone ukulele
            fingers: [0, 0, 0, 0],
            difficulty: 'beginner'
        };
    }
    /**
     * Get popular songs with caching
     * Returns a curated list of popular songs for suggestions
     */
    async getPopularSongs() {
        return serviceCache.cachePopularSongs(async () => {
            // Return popular songs from our database
            return this.SONG_DATABASE.slice(0, 10).map((song, index) => ({
                id: (index + 1).toString(),
                title: song.title,
                artist: song.artist
            }));
        });
    }
    /**
     * Get song by ID with caching
     */
    async getSongById(id) {
        return serviceCache.cacheSongById(id, async () => {
            const songIndex = parseInt(id) - 1;
            if (songIndex < 0 || songIndex >= this.SONG_DATABASE.length) {
                return null;
            }
            const baseSong = this.SONG_DATABASE[songIndex];
            return this.enrichSongData({
                ...baseSong,
                id: id
            });
        });
    }
    /**
     * Invalidate song caches (for when data changes)
     */
    async invalidateSongCaches(songId, artist, title) {
        await serviceCache.invalidateSongCaches(songId, artist, title);
    }
    /**
     * Generate basic tabs from chords for baritone ukulele
     */
    generateBasicTabs(chords) {
        const strings = ['D', 'G', 'B', 'E']; // Baritone ukulele strings
        const tabs = [];
        strings.forEach((stringName, stringIndex) => {
            const frets = chords.map(chord => chord.frets[stringIndex] || 0);
            const timing = new Array(chords.length).fill(1);
            tabs.push({
                string: stringName,
                frets,
                timing,
            });
        });
        return tabs;
    }
}
export const songSearchService = new SongSearchService();
//# sourceMappingURL=songSearchService.js.map