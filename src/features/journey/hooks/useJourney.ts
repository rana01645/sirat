// Journey progress: finished lessons, and when each learned word is due for review.

import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useDatabaseContext } from '@/src/shared/providers/DatabaseProvider';
import { useUserStore } from '@/src/shared/stores/userStore';
import { COIN_REWARDS, useGamificationStore } from '@/src/shared/stores/gamificationStore';
import { useGamificationPersist } from '@/src/features/gamification/hooks/useGamificationSync';
import { localDateInDays, localDateStr } from '@/src/shared/lib/date';
import { WORDS, type JourneyLesson } from '../lib/journey';

// Days until a word returns, by how many reviews in a row were right
const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60, 120];
const MAX_REVIEW_WORDS = 10;

interface ReviewRow {
  word_ref: string;
  stage: number;
}

export interface JourneyProgress {
  completed: ReadonlySet<string>;
  /** Words due today, longest overdue first, limited to one session. */
  due: ReviewRow[];
  learned: readonly string[]; // refs of every word learned
  lastLessonId?: string;
}

export function useJourney() {
  const { db } = useDatabaseContext();
  const syncVersion = useUserStore((s) => s.syncVersion);
  const addCoins = useGamificationStore((s) => s.addCoins);
  const completeDailyGoal = useGamificationStore((s) => s.completeDailyGoal);
  const persistGamification = useGamificationPersist();
  const [progress, setProgress] = useState<JourneyProgress | null>(null);

  const reload = useCallback(async () => {
    const lessons = await db.getAllAsync<{ lesson_id: string }>('SELECT lesson_id FROM completed_lessons ORDER BY completed_at, rowid');
    const due = await db.getAllAsync<ReviewRow>(
      'SELECT word_ref, stage FROM word_reviews WHERE due_date <= ? ORDER BY due_date, stage',
      localDateStr()
    );
    const learned = await db.getAllAsync<{ word_ref: string }>('SELECT word_ref FROM word_reviews');
    setProgress({
      completed: new Set(lessons.map((l) => l.lesson_id)),
      due: due.filter((r) => WORDS[r.word_ref]).slice(0, MAX_REVIEW_WORDS),
      learned: learned.map((r) => r.word_ref).filter((ref) => WORDS[ref]),
      lastLessonId: lessons.at(-1)?.lesson_id,
    });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      reload().catch((err) => console.error('[Journey] load error:', err));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reload, syncVersion])
  );

  /** Coins for a session. Finishing one also counts as today's goal and keeps the streak. */
  const reward = useCallback(async (coins: number, reason: string): Promise<number> => {
    const before = useGamificationStore.getState().ilmCoins;
    if (coins > 0) addCoins(coins, reason);
    completeDailyGoal();
    await persistGamification();
    return useGamificationStore.getState().ilmCoins - before;
  }, [addCoins, completeDailyGoal, persistGamification]);

  /** Save a finished lesson. Returns the coins earned; repeating a lesson earns none itself. */
  const completeLesson = useCallback(async (lesson: JourneyLesson): Promise<number> => {
    let isNew = false;
    await db.withTransactionAsync(async () => {
      const result = await db.runAsync(
        'INSERT OR IGNORE INTO completed_lessons (lesson_id) VALUES (?)', lesson.id
      );
      isNew = result.changes > 0;
      for (const ref of lesson.words) {
        await db.runAsync(
          'INSERT OR IGNORE INTO word_reviews (word_ref, stage, due_date) VALUES (?, 0, ?)',
          ref, localDateInDays(REVIEW_INTERVALS[0])
        );
        for (const wordId of WORDS[ref].wordIds) {
          await db.runAsync('INSERT OR IGNORE INTO learned_words (word_id) VALUES (?)', wordId);
        }
      }
    });
    return reward(isNew ? COIN_REWARDS.LESSON_COMPLETE : 0, 'lesson');
  }, [db, reward]);

  /** Save a review session. A word missed even once starts over from tomorrow. */
  const completeReview = useCallback(async (rows: ReviewRow[], missed: ReadonlySet<string>): Promise<number> => {
    await db.withTransactionAsync(async () => {
      for (const { word_ref, stage } of rows) {
        const next = missed.has(word_ref) ? 0 : Math.min(stage + 1, REVIEW_INTERVALS.length - 1);
        await db.runAsync(
          "UPDATE word_reviews SET stage = ?, due_date = ?, updated_at = datetime('now') WHERE word_ref = ?",
          next, localDateInDays(REVIEW_INTERVALS[next]), word_ref
        );
      }
    });
    return reward(COIN_REWARDS.REVIEW_COMPLETE, 'review');
  }, [db, reward]);

  /** Extra practice earns nothing itself, so that it stays practice, but keeps the streak. */
  const completePractice = useCallback(() => reward(0, 'practice'), [reward]);

  return { progress, completeLesson, completeReview, completePractice };
}
