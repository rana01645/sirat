// The hand-picked ayahs of a mood, with their text.

import { useCallback, useEffect, useState } from 'react';
import { useDatabaseContext } from '@/src/shared/providers/DatabaseProvider';
import type { Ayah } from '@/src/types/quran';
import type { Emotion } from '../constants/emotion-verses';

export interface MoodAyah {
  ayah: Ayah;
  message: string;
  note?: string;
}

/**
 * `ayahs` is null while loading. Ayahs not seen yet come first, then those seen longest ago,
 * so nothing repeats until the person has seen all of them.
 */
export function useMoodAyahs(mood: Emotion) {
  const { db } = useDatabaseContext();
  const [ayahs, setAyahs] = useState<MoodAyah[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const seen = await db.getAllAsync<{ verse_key: string; seen_at: number }>(
          'SELECT verse_key, seen_at FROM mood_ayahs_seen'
        );
        const seenAt = new Map(seen.map((r) => [r.verse_key, r.seen_at]));
        const verses = [...mood.verses].sort(
          (a, b) => (seenAt.get(a.verseKey) ?? 0) - (seenAt.get(b.verseKey) ?? 0)
        );
        const found: MoodAyah[] = [];
        for (const { verseKey, message, note } of verses) {
          const [surahId, verseNumber] = verseKey.split(':').map(Number);
          const ayah = await db.getFirstAsync<Ayah>(
            `SELECT id, surah_id, verse_number, text_uthmani, text_bengali
             FROM ayahs WHERE surah_id = ? AND verse_number = ?`,
            [surahId, verseNumber]
          );
          if (ayah) found.push({ ayah, message, note });
        }
        if (cancelled) return;
        if (found.length === 0) setFailed(true);
        else setAyahs(found);
      } catch (err) {
        console.error('[Mood] Failed to load ayahs:', err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [db, mood]);

  const markSeen = useCallback((ayah: Ayah) => {
    db.runAsync(
      'INSERT OR REPLACE INTO mood_ayahs_seen (verse_key, seen_at) VALUES (?, ?)',
      [`${ayah.surah_id}:${ayah.verse_number}`, Date.now()]
    ).catch((err) => console.error('[Mood] Failed to remember ayah:', err));
  }, [db]);

  return { ayahs, failed, markSeen };
}
