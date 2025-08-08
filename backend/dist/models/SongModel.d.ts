import { Database } from '../config/database.js';
import { Song } from '../types/index.js';
export declare class SongModel {
    private readonly db;
    constructor(db?: Database);
    create(songData: Omit<Song, 'id' | 'createdAt' | 'updatedAt'>): Promise<Song>;
    findById(id: string): Promise<Song>;
    findByArtistAndTitle(artist: string, title: string): Promise<Song | null>;
    findAll(options?: {
        limit?: number;
        offset?: number;
        difficulty?: Song['difficulty'];
        key?: string;
        artist?: string;
        search?: string;
    }): Promise<{
        songs: Song[];
        total: number;
    }>;
    update(id: string, updates: Partial<Omit<Song, 'id' | 'createdAt'>>): Promise<Song>;
    delete(id: string): Promise<void>;
    findByProgression(progressionPattern: string[]): Promise<Song[]>;
    getPopularSongs(limit?: number): Promise<Song[]>;
    getSongsByDifficulty(difficulty: Song['difficulty']): Promise<Song[]>;
    private mapDatabaseSongToSong;
    private camelToSnake;
}
//# sourceMappingURL=SongModel.d.ts.map