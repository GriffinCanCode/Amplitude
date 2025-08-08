/**
 * Practice Session Cache Service
 * Manages caching of practice sessions, progress data, and learning analytics
 * Supports offline practice tracking and sync when online
 */

import type { PracticeSession, PracticeFeedback, PracticeMetrics } from '@/stores/practice';
import { cacheManager } from './cache-manager';
import { logger } from '@/services/logger';

export interface CachedPracticeSession extends PracticeSession {
  localId: string;
  synced: boolean;
  offline: boolean;
  lastModified: number;
}

export interface PracticeProgress {
  songId: string;
  totalSessions: number;
  totalTime: number;
  averageAccuracy: number;
  bestAccuracy: number;
  recentSessions: string[]; // session IDs
  milestones: PracticeMilestone[];
  lastPracticed: number;
}

export interface PracticeMilestone {
  id: string;
  type: 'accuracy' | 'consistency' | 'speed' | 'completion';
  value: number;
  achieved: boolean;
  timestamp: number;
}

export interface PracticeAnalytics {
  totalPracticeTime: number;
  sessionsCount: number;
  averageSessionLength: number;
  favoriteGenres: string[];
  weakAreas: Array<{
    type: 'fret' | 'string' | 'timing' | 'technique';
    identifier: string;
    errorRate: number;
  }>;
  progressTrend: Array<{
    date: string;
    accuracy: number;
    sessionTime: number;
  }>;
}

export interface OfflinePracticeQueue {
  sessions: CachedPracticeSession[];
  feedback: Array<PracticeFeedback & { sessionId: string }>;
  metrics: Array<PracticeMetrics & { sessionId: string }>;
  pendingSync: boolean;
}

export class PracticeCacheService {
  private syncQueue: Set<string> = new Set();
  private syncInProgress = false;

  /**
   * Cache practice session data
   */
  async cachePracticeSession(session: PracticeSession, offline = false): Promise<string> {
    const localId = this.generateLocalId();
    const cachedSession: CachedPracticeSession = {
      ...session,
      localId,
      synced: !offline,
      offline,
      lastModified: Date.now()
    };

    await cacheManager.set('PRACTICE_SESSIONS', localId, cachedSession, {
      dependencies: ['practice', `song:${session.songId}`],
      metadata: {
        type: 'practice_session',
        songId: session.songId,
        offline,
        synced: !offline
      }
    });

    // Update practice progress
    await this.updatePracticeProgress(session.songId, cachedSession);

    // Add to sync queue if offline
    if (offline) {
      this.syncQueue.add(localId);
      await this.saveOfflineQueue();
    }

    return localId;
  }

  /**
   * Get practice session by ID
   */
  async getPracticeSession(sessionId: string): Promise<CachedPracticeSession | null> {
    return cacheManager.get<CachedPracticeSession>('PRACTICE_SESSIONS', sessionId);
  }

  /**
   * Get all practice sessions for a song
   */
  async getSongPracticeSessions(songId: string): Promise<CachedPracticeSession[]> {
    const keys = await cacheManager.keys('PRACTICE_SESSIONS');
    const sessions: CachedPracticeSession[] = [];

    for (const key of keys) {
      const session = await cacheManager.get<CachedPracticeSession>('PRACTICE_SESSIONS', key);
      if (session && session.songId === songId) {
        sessions.push(session);
      }
    }

    // Sort by start time (most recent first)
    return sessions.sort((a, b) => 
      new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    );
  }

  /**
   * Cache practice progress for a song
   */
  async cachePracticeProgress(songId: string, progress: PracticeProgress): Promise<void> {
    await cacheManager.set('PRACTICE_SESSIONS', `progress:${songId}`, progress, {
      dependencies: ['practice', `song:${songId}`],
      metadata: {
        type: 'practice_progress',
        songId
      }
    });
  }

  /**
   * Get practice progress for a song
   */
  async getPracticeProgress(songId: string): Promise<PracticeProgress | null> {
    return cacheManager.get<PracticeProgress>('PRACTICE_SESSIONS', `progress:${songId}`);
  }

  /**
   * Cache practice analytics
   */
  async cachePracticeAnalytics(analytics: PracticeAnalytics): Promise<void> {
    await cacheManager.set('PRACTICE_SESSIONS', 'analytics', analytics, {
      dependencies: ['practice', 'analytics'],
      metadata: {
        type: 'practice_analytics',
        generatedAt: Date.now()
      }
    });
  }

  /**
   * Get cached practice analytics
   */
  async getPracticeAnalytics(): Promise<PracticeAnalytics | null> {
    return cacheManager.get<PracticeAnalytics>('PRACTICE_SESSIONS', 'analytics');
  }

  /**
   * Cache practice feedback
   */
  async cachePracticeFeedback(
    sessionId: string, 
    feedback: PracticeFeedback[]
  ): Promise<void> {
    await cacheManager.set('PRACTICE_SESSIONS', `feedback:${sessionId}`, feedback, {
      dependencies: ['practice', `session:${sessionId}`],
      metadata: {
        type: 'practice_feedback',
        sessionId,
        count: feedback.length
      }
    });
  }

  /**
   * Get practice feedback for session
   */
  async getPracticeFeedback(sessionId: string): Promise<PracticeFeedback[]> {
    const feedback = await cacheManager.get<PracticeFeedback[]>(
      'PRACTICE_SESSIONS', 
      `feedback:${sessionId}`
    );
    return feedback || [];
  }

  /**
   * Get recent practice sessions across all songs
   */
  async getRecentPracticeSessions(limit = 10): Promise<CachedPracticeSession[]> {
    const keys = await cacheManager.keys('PRACTICE_SESSIONS');
    const sessions: CachedPracticeSession[] = [];

    for (const key of keys) {
      // Skip non-session keys
      if (key.includes('progress:') || key.includes('feedback:') || key === 'analytics') {
        continue;
      }

      const session = await cacheManager.get<CachedPracticeSession>('PRACTICE_SESSIONS', key);
      if (session) {
        sessions.push(session);
      }
    }

    // Sort by start time and limit
    return sessions
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
      .slice(0, limit);
  }

  /**
   * Get practice statistics
   */
  async getPracticeStatistics(): Promise<{
    totalSessions: number;
    totalTime: number;
    averageAccuracy: number;
    songsPlayed: number;
    offlineSessions: number;
    unsyncedSessions: number;
  }> {
    const keys = await cacheManager.keys('PRACTICE_SESSIONS');
    let totalSessions = 0;
    let totalTime = 0;
    let totalAccuracy = 0;
    let offlineSessions = 0;
    let unsyncedSessions = 0;
    const uniqueSongs = new Set<string>();

    for (const key of keys) {
      // Skip non-session keys
      if (key.includes('progress:') || key.includes('feedback:') || key === 'analytics') {
        continue;
      }

      const session = await cacheManager.get<CachedPracticeSession>('PRACTICE_SESSIONS', key);
      if (session) {
        totalSessions++;
        totalTime += session.endTime 
          ? new Date(session.endTime).getTime() - new Date(session.startTime).getTime()
          : 0;
        totalAccuracy += session.accuracy;
        uniqueSongs.add(session.songId);

        if (session.offline) offlineSessions++;
        if (!session.synced) unsyncedSessions++;
      }
    }

    return {
      totalSessions,
      totalTime,
      averageAccuracy: totalSessions > 0 ? totalAccuracy / totalSessions : 0,
      songsPlayed: uniqueSongs.size,
      offlineSessions,
      unsyncedSessions
    };
  }

  /**
   * Mark session as synced
   */
  async markSessionSynced(sessionId: string): Promise<void> {
    const session = await this.getPracticeSession(sessionId);
    if (session) {
      session.synced = true;
      session.lastModified = Date.now();
      
      await cacheManager.set('PRACTICE_SESSIONS', sessionId, session, {
        dependencies: ['practice', `song:${session.songId}`],
        metadata: {
          type: 'practice_session',
          songId: session.songId,
          offline: session.offline,
          synced: true
        }
      });

      this.syncQueue.delete(sessionId);
      await this.saveOfflineQueue();
    }
  }

  /**
   * Get offline practice queue
   */
  async getOfflineQueue(): Promise<OfflinePracticeQueue> {
    const queue = await cacheManager.get<OfflinePracticeQueue>('PRACTICE_SESSIONS', 'offline_queue');
    
    if (!queue) {
      return {
        sessions: [],
        feedback: [],
        metrics: [],
        pendingSync: false
      };
    }

    return queue;
  }

  /**
   * Sync offline practice data
   */
  async syncOfflineData(): Promise<{ 
    synced: number; 
    failed: number; 
    errors: string[] 
  }> {
    if (this.syncInProgress) {
      return { synced: 0, failed: 0, errors: ['Sync already in progress'] };
    }

    this.syncInProgress = true;
    const results = { synced: 0, failed: 0, errors: [] as string[] };

    try {
      const queue = await this.getOfflineQueue();
      
      // Sync sessions
      for (const session of queue.sessions) {
        try {
          // Here you would call your API to sync the session
          // await apiService.syncPracticeSession(session);
          
          await this.markSessionSynced(session.localId);
          results.synced++;
        } catch (error) {
          results.failed++;
          const errorMessage = `Failed to sync session ${session.localId}: ${error}`;
          results.errors.push(errorMessage);
          logger.error('Failed to sync practice session', {
            service: 'practice-cache',
            sessionId: session.localId,
            songId: session.songId,
            errorType: (error as Error).name,
          }, error as Error);
        }
      }

      // Update queue
      if (results.synced > 0) {
        await this.saveOfflineQueue();
      }
    } catch (error) {
      const errorMessage = `Sync process failed: ${error}`;
      results.errors.push(errorMessage);
      logger.error('Practice sync process failed', {
        service: 'practice-cache',
        errorType: (error as Error).name,
      }, error as Error);
    } finally {
      this.syncInProgress = false;
    }

    return results;
  }

  /**
   * Clear practice cache
   */
  async clearPracticeCache(options?: {
    olderThan?: number; // milliseconds
    songId?: string;
    syncedOnly?: boolean;
  }): Promise<void> {
    const keys = await cacheManager.keys('PRACTICE_SESSIONS');
    const keysToDelete: string[] = [];

    for (const key of keys) {
      const session = await cacheManager.get<CachedPracticeSession>('PRACTICE_SESSIONS', key);
      
      if (!session) {
        keysToDelete.push(key);
        continue;
      }

      // Filter by song ID
      if (options?.songId && session.songId !== options.songId) {
        continue;
      }

      // Filter by sync status
      if (options?.syncedOnly && !session.synced) {
        continue;
      }

      // Filter by age
      if (options?.olderThan) {
        const age = Date.now() - session.lastModified;
        if (age < options.olderThan) {
          continue;
        }
      }

      keysToDelete.push(key);
    }

    // Delete selected keys
    await Promise.allSettled(
      keysToDelete.map(key => cacheManager.delete('PRACTICE_SESSIONS', key))
    );
  }

  /**
   * Export practice data for backup
   */
  async exportPracticeData(): Promise<{
    sessions: CachedPracticeSession[];
    progress: Record<string, PracticeProgress>;
    analytics: PracticeAnalytics | null;
    exportedAt: number;
  }> {
    const keys = await cacheManager.keys('PRACTICE_SESSIONS');
    const sessions: CachedPracticeSession[] = [];
    const progress: Record<string, PracticeProgress> = {};
    let analytics: PracticeAnalytics | null = null;

    for (const key of keys) {
      if (key.startsWith('progress:')) {
        const songId = key.replace('progress:', '');
        const progressData = await cacheManager.get<PracticeProgress>('PRACTICE_SESSIONS', key);
        if (progressData) {
          progress[songId] = progressData;
        }
      } else if (key === 'analytics') {
        analytics = await cacheManager.get<PracticeAnalytics>('PRACTICE_SESSIONS', key);
      } else if (!key.includes('feedback:') && !key.includes('offline_queue')) {
        const session = await cacheManager.get<CachedPracticeSession>('PRACTICE_SESSIONS', key);
        if (session) {
          sessions.push(session);
        }
      }
    }

    return {
      sessions,
      progress,
      analytics,
      exportedAt: Date.now()
    };
  }

  // Private methods

  private generateLocalId(): string {
    return `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async updatePracticeProgress(songId: string, session: CachedPracticeSession): Promise<void> {
    let progress = await this.getPracticeProgress(songId);
    
    if (!progress) {
      progress = {
        songId,
        totalSessions: 0,
        totalTime: 0,
        averageAccuracy: 0,
        bestAccuracy: 0,
        recentSessions: [],
        milestones: [],
        lastPracticed: 0
      };
    }

    // Update statistics
    progress.totalSessions++;
    progress.lastPracticed = Date.now();
    
    if (session.endTime) {
      const sessionTime = new Date(session.endTime).getTime() - new Date(session.startTime).getTime();
      progress.totalTime += sessionTime;
    }

    // Update accuracy
    const totalAccuracy = (progress.averageAccuracy * (progress.totalSessions - 1)) + session.accuracy;
    progress.averageAccuracy = totalAccuracy / progress.totalSessions;
    progress.bestAccuracy = Math.max(progress.bestAccuracy, session.accuracy);

    // Add to recent sessions (keep last 10)
    progress.recentSessions.unshift(session.localId);
    progress.recentSessions = progress.recentSessions.slice(0, 10);

    // Check for new milestones
    this.checkMilestones(progress, session);

    await this.cachePracticeProgress(songId, progress);
  }

  private checkMilestones(progress: PracticeProgress, session: CachedPracticeSession): void {
    const milestoneChecks = [
      { type: 'accuracy' as const, thresholds: [70, 80, 90, 95] },
      { type: 'completion' as const, thresholds: [1, 5, 10, 25, 50] }
    ];

    for (const check of milestoneChecks) {
      for (const threshold of check.thresholds) {
        const milestoneId = `${check.type}_${threshold}`;
        
        // Check if milestone already achieved
        if (progress.milestones.some(m => m.id === milestoneId && m.achieved)) {
          continue;
        }

        let achieved = false;
        
        if (check.type === 'accuracy') {
          achieved = session.accuracy >= threshold;
        } else if (check.type === 'completion') {
          achieved = progress.totalSessions >= threshold;
        }

        if (achieved) {
          const existingMilestone = progress.milestones.find(m => m.id === milestoneId);
          if (existingMilestone) {
            existingMilestone.achieved = true;
            existingMilestone.timestamp = Date.now();
          } else {
            progress.milestones.push({
              id: milestoneId,
              type: check.type,
              value: threshold,
              achieved: true,
              timestamp: Date.now()
            });
          }
        }
      }
    }
  }

  private async saveOfflineQueue(): Promise<void> {
    const sessions: CachedPracticeSession[] = [];
    
    for (const sessionId of this.syncQueue) {
      const session = await this.getPracticeSession(sessionId);
      if (session) {
        sessions.push(session);
      }
    }

    const queue: OfflinePracticeQueue = {
      sessions,
      feedback: [], // Could be expanded to include feedback
      metrics: [], // Could be expanded to include metrics
      pendingSync: sessions.length > 0
    };

    await cacheManager.set('PRACTICE_SESSIONS', 'offline_queue', queue, {
      dependencies: ['practice', 'offline'],
      metadata: {
        type: 'offline_queue',
        sessionCount: sessions.length
      }
    });
  }
}

// Singleton instance
export const practiceCache = new PracticeCacheService();
