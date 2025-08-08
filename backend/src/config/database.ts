import sqlite3 from 'sqlite3';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class Database {
  private db: sqlite3.Database;
  private readonly dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath = dbPath ?? path.join(__dirname, '../../data/amplitude.db');
    this.db = new sqlite3.Database(this.dbPath);
  }

  async initialize(): Promise<void> {
    await this.createTables();
    await this.createIndexes();
  }

  private async createTables(): Promise<void> {
    const run = promisify(this.db.run.bind(this.db));

    // Songs table
    await run(`
      CREATE TABLE IF NOT EXISTS songs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        artist TEXT NOT NULL,
        key TEXT NOT NULL,
        tempo INTEGER NOT NULL,
        time_signature_numerator INTEGER NOT NULL DEFAULT 4,
        time_signature_denominator INTEGER NOT NULL DEFAULT 4,
        difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
        progression_json TEXT NOT NULL,
        tabs_json TEXT NOT NULL,
        chords_json TEXT NOT NULL,
        duration REAL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Chord progressions table
    await run(`
      CREATE TABLE IF NOT EXISTS chord_progressions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        pattern_json TEXT NOT NULL,
        key TEXT NOT NULL,
        common_keys_json TEXT NOT NULL,
        difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
        description TEXT,
        usage_count INTEGER DEFAULT 0,
        last_used DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // User sessions table (for tracking practice)
    await run(`
      CREATE TABLE IF NOT EXISTS practice_sessions (
        id TEXT PRIMARY KEY,
        song_id TEXT,
        progression_id TEXT,
        duration REAL NOT NULL,
        accuracy REAL,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (song_id) REFERENCES songs (id),
        FOREIGN KEY (progression_id) REFERENCES chord_progressions (id)
      )
    `);

    // Audio analysis cache
    await run(`
      CREATE TABLE IF NOT EXISTS audio_analysis_cache (
        id TEXT PRIMARY KEY,
        audio_hash TEXT NOT NULL UNIQUE,
        frequency REAL NOT NULL,
        amplitude REAL NOT NULL,
        confidence REAL NOT NULL,
        analysis_json TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  private async createIndexes(): Promise<void> {
    const run = promisify(this.db.run.bind(this.db));

    await run('CREATE INDEX IF NOT EXISTS idx_songs_artist ON songs (artist)');
    await run('CREATE INDEX IF NOT EXISTS idx_songs_title ON songs (title)');
    await run('CREATE INDEX IF NOT EXISTS idx_songs_difficulty ON songs (difficulty)');
    await run('CREATE INDEX IF NOT EXISTS idx_songs_key ON songs (key)');
    await run('CREATE INDEX IF NOT EXISTS idx_chord_progressions_difficulty ON chord_progressions (difficulty)');
    await run('CREATE INDEX IF NOT EXISTS idx_practice_sessions_song_id ON practice_sessions (song_id)');
    await run('CREATE INDEX IF NOT EXISTS idx_audio_analysis_hash ON audio_analysis_cache (audio_hash)');
  }

  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  // Generic query methods
  async get<T = unknown>(sql: string, params: unknown[] = []): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row as T);
      });
    });
  }

  async all<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows as T[]);
      });
    });
  }

  async run(sql: string, params: unknown[] = []): Promise<{ lastID: number; changes: number }> {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ lastID: this.lastID, changes: this.changes });
      });
    });
  }

  async transaction<T>(callback: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.db.serialize(async () => {
        this.db.run('BEGIN TRANSACTION');
        try {
          const result = await callback();
          this.db.run('COMMIT');
          resolve(result);
        } catch (error) {
          this.db.run('ROLLBACK');
          reject(error);
        }
      });
    });
  }
}

// Singleton instance
let dbInstance: Database | null = null;

export const getDatabase = (): Database => {
  if (!dbInstance) {
    dbInstance = new Database();
  }
  return dbInstance;
};

export const initializeDatabase = async (): Promise<Database> => {
  const db = getDatabase();
  await db.initialize();
  return db;
};
