import { Database, getDatabase } from '../config/database.js';
import { Song, DatabaseSong, TabLine, Chord } from '../types/index.js';
import { NotFoundError, ValidationError } from '../types/index.js';
import { randomUUID } from 'crypto';

export class SongModel {
  private readonly db: Database;

  constructor(db?: Database) {
    this.db = db ?? getDatabase();
  }

  async create(songData: Omit<Song, 'id' | 'createdAt' | 'updatedAt'>): Promise<Song> {
    const song: Song = {
      ...songData,
      id: randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const dbSong: Omit<DatabaseSong, 'id' | 'createdAt' | 'updatedAt'> = {
      title: song.title,
      artist: song.artist,
      key: song.key,
      tempo: song.tempo,
      difficulty: song.difficulty,
      tabsJson: JSON.stringify(song.tabs),
      chordsJson: JSON.stringify(song.chords),
      progressionJson: JSON.stringify(song.progression),
      tagsJson: JSON.stringify(song.tags),
      timeSignatureNumerator: song.timeSignature[0],
      timeSignatureDenominator: song.timeSignature[1],
      ...(song.duration !== undefined && { duration: song.duration }),
    };

    await this.db.run(
      `INSERT INTO songs (
        id, title, artist, key, tempo, 
        time_signature_numerator, time_signature_denominator,
        difficulty, progression_json, tabs_json, chords_json,
        duration, tags_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        song.id,
        song.title,
        song.artist,
        song.key,
        song.tempo,
        dbSong.timeSignatureNumerator,
        dbSong.timeSignatureDenominator,
        song.difficulty,
        dbSong.progressionJson,
        dbSong.tabsJson,
        dbSong.chordsJson,
        song.duration,
        dbSong.tagsJson,
        song.createdAt.toISOString(),
        song.updatedAt.toISOString(),
      ]
    );

    return song;
  }

  async findById(id: string): Promise<Song> {
    const row = await this.db.get<DatabaseSong>(
      'SELECT * FROM songs WHERE id = ?',
      [id]
    );

    if (!row) {
      throw new NotFoundError('Song');
    }

    return this.mapDatabaseSongToSong(row);
  }

  async findByArtistAndTitle(artist: string, title: string): Promise<Song | null> {
    const row = await this.db.get<DatabaseSong>(
      'SELECT * FROM songs WHERE LOWER(artist) = LOWER(?) AND LOWER(title) = LOWER(?)',
      [artist, title]
    );

    return row ? this.mapDatabaseSongToSong(row) : null;
  }

  async findAll(options: {
    limit?: number;
    offset?: number;
    difficulty?: Song['difficulty'];
    key?: string;
    artist?: string;
    search?: string;
  } = {}): Promise<{ songs: Song[]; total: number }> {
    const { limit = 50, offset = 0, difficulty, key, artist, search } = options;

    let whereClause = '';
    const params: unknown[] = [];

    const conditions: string[] = [];

    if (difficulty) {
      conditions.push('difficulty = ?');
      params.push(difficulty);
    }

    if (key) {
      conditions.push('key = ?');
      params.push(key);
    }

    if (artist) {
      conditions.push('LOWER(artist) LIKE LOWER(?)');
      params.push(`%${artist}%`);
    }

    if (search) {
      conditions.push('(LOWER(title) LIKE LOWER(?) OR LOWER(artist) LIKE LOWER(?))');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (conditions.length > 0) {
      whereClause = `WHERE ${conditions.join(' AND ')}`;
    }

    // Get total count
    const countResult = await this.db.get<{ count: number }>(
      `SELECT COUNT(*) as count FROM songs ${whereClause}`,
      params
    );

    const total = countResult?.count ?? 0;

    // Get songs with pagination
    const rows = await this.db.all<DatabaseSong>(
      `SELECT * FROM songs ${whereClause} 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const songs = rows.map(row => this.mapDatabaseSongToSong(row));

    return { songs, total };
  }

  async update(id: string, updates: Partial<Omit<Song, 'id' | 'createdAt'>>): Promise<Song> {
    const existingSong = await this.findById(id);
    
    const updatedSong: Song = {
      ...existingSong,
      ...updates,
      updatedAt: new Date(),
    };

    const dbUpdates: Partial<DatabaseSong> = {
      ...Object.fromEntries(
        Object.entries(updates).filter(([, value]) => value !== undefined)
      ),
      updatedAt: updatedSong.updatedAt.toISOString(),
    };

    if (updates.tabs) {
      dbUpdates.tabsJson = JSON.stringify(updates.tabs);
    }

    if (updates.chords) {
      dbUpdates.chordsJson = JSON.stringify(updates.chords);
    }

    if (updates.progression) {
      dbUpdates.progressionJson = JSON.stringify(updates.progression);
    }

    if (updates.tags) {
      dbUpdates.tagsJson = JSON.stringify(updates.tags);
    }

    if (updates.timeSignature) {
      dbUpdates.timeSignatureNumerator = updates.timeSignature[0];
      dbUpdates.timeSignatureDenominator = updates.timeSignature[1];
    }

    const setClause = Object.keys(dbUpdates)
      .filter(key => key !== 'id')
      .map(key => `${this.camelToSnake(key)} = ?`)
      .join(', ');

    const values = Object.entries(dbUpdates)
      .filter(([key]) => key !== 'id')
      .map(([, value]) => value);

    await this.db.run(
      `UPDATE songs SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    return updatedSong;
  }

  async delete(id: string): Promise<void> {
    const result = await this.db.run('DELETE FROM songs WHERE id = ?', [id]);
    
    if (result.changes === 0) {
      throw new NotFoundError('Song');
    }
  }

  async findByProgression(progressionPattern: string[]): Promise<Song[]> {
    const rows = await this.db.all<DatabaseSong>(
      `SELECT * FROM songs 
       WHERE progression_json = ?
       ORDER BY created_at DESC`,
      [JSON.stringify(progressionPattern)]
    );

    return rows.map(row => this.mapDatabaseSongToSong(row));
  }

  async getPopularSongs(limit: number = 10): Promise<Song[]> {
    // For now, return most recent. In future, could track play counts
    const rows = await this.db.all<DatabaseSong>(
      `SELECT * FROM songs 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [limit]
    );

    return rows.map(row => this.mapDatabaseSongToSong(row));
  }

  async getSongsByDifficulty(difficulty: Song['difficulty']): Promise<Song[]> {
    const rows = await this.db.all<DatabaseSong>(
      'SELECT * FROM songs WHERE difficulty = ? ORDER BY title',
      [difficulty]
    );

    return rows.map(row => this.mapDatabaseSongToSong(row));
  }

  private mapDatabaseSongToSong(dbSong: DatabaseSong): Song {
    try {
      return {
        id: dbSong.id,
        title: dbSong.title,
        artist: dbSong.artist,
        key: dbSong.key,
        tempo: dbSong.tempo,
        timeSignature: [dbSong.timeSignatureNumerator, dbSong.timeSignatureDenominator] as [number, number],
        difficulty: dbSong.difficulty,
        progression: JSON.parse(dbSong.progressionJson) as string[],
        tabs: JSON.parse(dbSong.tabsJson) as TabLine[],
        chords: JSON.parse(dbSong.chordsJson) as Chord[],
        duration: dbSong.duration,
        tags: JSON.parse(dbSong.tagsJson) as string[],
        createdAt: new Date(dbSong.createdAt),
        updatedAt: new Date(dbSong.updatedAt),
      };
    } catch (error) {
      throw new ValidationError(
        `Failed to parse song data for ID ${dbSong.id}`,
        error
      );
    }
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}
