// The learning journey's content: short surahs split into small word lessons.
// Built by scripts/build-journey.js.

import data from '../data/journey.json';

export interface JourneyWord {
  ar: string;
  bn: string;
  refs: string[]; // surah:verse:position — more than one for a phrase
  wordIds: number[]; // ids in the `words` table
}

export interface JourneyLesson {
  id: string;
  ayahs: string[]; // surah:verse
  words: string[]; // refs of the words it introduces
}

export interface JourneyUnit {
  surahId: number;
  name: string;
  nameArabic: string;
  hook: string;
  lessons: JourneyLesson[];
}

export const UNITS: JourneyUnit[] = data.units;
export const AYAHS: Record<string, { bn: string; words: string[] }> = data.ayahs;
export const WORDS: Record<string, JourneyWord> = data.words;

export const LESSONS = UNITS.flatMap((unit) => unit.lessons);

export function findLesson(id: string): { unit: JourneyUnit; lesson: JourneyLesson } | null {
  for (const unit of UNITS) {
    const lesson = unit.lessons.find((l) => l.id === id);
    if (lesson) return { unit, lesson };
  }
  return null;
}

/** The first lesson not done yet, or null once the journey is complete. */
export function nextLesson(completed: ReadonlySet<string>): JourneyLesson | null {
  return LESSONS.find((l) => !completed.has(l.id)) ?? null;
}
