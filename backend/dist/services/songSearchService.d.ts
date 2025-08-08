import { Song, SearchSongRequest } from '../types';
export declare class SongSearchService {
    private readonly COMMON_PROGRESSIONS;
    private readonly SONG_DATABASE;
    /**
     * Search for songs based on artist and title
     * Now with intelligent caching for improved performance
     */
    searchSongs(request: SearchSongRequest): Promise<Song[]>;
    /**
     * Create a generic song when no matches are found
     */
    private createGenericSong;
    /**
     * Enrich song data with chords and tabs
     */
    private enrichSongData;
    /**
     * Get a chord progression for a given key
     */
    private getProgressionForKey;
    /**
     * Get a random progression
     */
    private getRandomProgression;
    /**
     * Transpose a chord progression from one key to another
     */
    private transposeProgression;
    /**
     * Fetch chord data for a progression using the Scales-Chords API
     */
    private fetchChordsForProgression;
    /**
     * Fetch chord data from Scales-Chords API
     */
    private fetchChordData;
    /**
     * Get fallback chord data for common chords
     */
    private getFallbackChord;
    /**
     * Get popular songs with caching
     * Returns a curated list of popular songs for suggestions
     */
    getPopularSongs(): Promise<Array<{
        id: string;
        title: string;
        artist: string;
    }>>;
    /**
     * Get song by ID with caching
     */
    getSongById(id: string): Promise<Song | null>;
    /**
     * Invalidate song caches (for when data changes)
     */
    invalidateSongCaches(songId?: string, artist?: string, title?: string): Promise<void>;
    /**
     * Generate basic tabs from chords for baritone ukulele
     */
    private generateBasicTabs;
}
export declare const songSearchService: SongSearchService;
//# sourceMappingURL=songSearchService.d.ts.map