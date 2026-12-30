// Where in the Quran the learner can already recognise words.
// A word counts as known in every ending it takes (see wordKey).

import type { AppDatabase } from '@/src/shared/lib/database';
import { wordKey } from '@/src/shared/lib/arabic';
import { EMOTIONS } from '@/src/features/discovery/constants/emotion-verses';
import type { Ayah } from '@/src/types/quran';

export type KnownWords = ReadonlySet<string>; // wordKeys

export async function loadKnownWords(db: AppDatabase): Promise<KnownWords> {
  const rows = await db.getAllAsync<{ arabic: string }>(
    'SELECT w.arabic FROM learned_words lw JOIN words w ON w.id = lw.word_id'
  );
  return new Set(rows.map((r) => wordKey(r.arabic)));
}

export const countKnown = (words: readonly { arabic: string }[], known: KnownWords) =>
  words.filter((w) => known.has(wordKey(w.arabic))).length;

export interface WordReach {
  /** How often the new words come up in the whole Quran. */
  count: number;
  /** An ayah in which the learner knows as many words as possible, one of them new. */
  example: { ayah: Ayah; words: { arabic: string }[]; known: KnownWords } | null;
}

const EXAMPLE_MAX_WORDS = 16;

// Ayahs that make sense on their own. Any ayah at all could be a fragment, or about punishment.
const EXAMPLE_AYAHS = [
  ...EMOTIONS.flatMap((mood) => mood.verses.map((v) => v.verseKey)),
  '2:163', '3:2', '6:162', '7:180', '10:10', '16:128', '17:80', '19:65', '20:8', '20:98', '20:130', '21:33', '23:118',
  '27:26', '27:30', '30:17', '30:26', '31:26', '34:1', '37:100', '37:180', '37:181', '37:182', '39:14', '40:65', '41:2',
  '45:36', '52:28', '55:1', '55:78', '56:96', '57:1', '57:3', '59:22', '59:24', '62:4', '64:1', '64:13', '67:1', '73:9',
  '83:6', '87:1', '96:3',
];

/** What learning these words opens up. `skipAyahs` are ones the learner was already taught. */
export async function findWordReach(
  db: AppDatabase, newWordIds: readonly number[], skipAyahs: ReadonlySet<string>
): Promise<WordReach> {
  const known = await loadKnownWords(db);
  const all = await db.getAllAsync<{ id: number; arabic: string; frequency: number }>(
    'SELECT id, arabic, frequency FROM words'
  );
  const newIds = new Set(newWordIds);
  const newKeys = new Set(all.filter((w) => newIds.has(w.id)).map((w) => wordKey(w.arabic)));

  let count = 0;
  const knownIds: number[] = [];
  const newFormIds: number[] = [];
  for (const word of all) {
    const key = wordKey(word.arabic);
    if (known.has(key)) knownIds.push(word.id);
    if (newKeys.has(key)) {
      newFormIds.push(word.id);
      count += word.frequency;
    }
  }
  if (newFormIds.length === 0) return { count: 0, example: null };

  const examples = EXAMPLE_AYAHS.filter((key) => !skipAyahs.has(key)).map((key) => `(${key.replace(':', ',')})`);
  const best = await db.getFirstAsync<{ ayah_id: number }>(
    `SELECT ayah_id,
       COUNT(*) AS total,
       SUM(word_id IN (${knownIds.join(',')})) AS known,
       SUM(word_id IN (${newFormIds.join(',')})) AS new
     FROM word_occurrences
     WHERE ayah_id IN (SELECT id FROM ayahs WHERE (surah_id, verse_number) IN (VALUES ${examples.join(',')}))
     GROUP BY ayah_id
     HAVING new > 0 AND known >= 2 AND total <= ${EXAMPLE_MAX_WORDS}
     ORDER BY 1.0 * known / total DESC, total DESC LIMIT 1`
  );
  if (!best) return { count, example: null };

  const ayah = await db.getFirstAsync<Ayah>(
    'SELECT id, surah_id, verse_number, text_uthmani, text_bengali FROM ayahs WHERE id = ?', best.ayah_id
  );
  const words = await db.getAllAsync<{ arabic: string }>(
    `SELECT w.arabic FROM word_occurrences o JOIN words w ON w.id = o.word_id
     WHERE o.ayah_id = ? ORDER BY o.position`, best.ayah_id
  );
  return { count, example: ayah ? { ayah, words, known } : null };
}
