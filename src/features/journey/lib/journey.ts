// The learning journey's content: short surahs, the words of prayer, and stories, all split
// into small lessons. Built by scripts/build-journey.js.

import data from '../data/journey.json';

export interface JourneyWord {
  ar: string;
  bn: string; // empty for words that only appear in a story's ayah
  refs: string[]; // surah:verse:position of each recitation to play; none if there isn't one
  wordIds: number[]; // ids in the `words` table
}

export interface JourneyLesson {
  id: string;
  title?: string;
  ayahs: string[]; // keys of AYAHS
  words: string[]; // refs of the words it introduces
  story?: string[]; // narration and ayah keys, in the order they are told
  ending?: string;
}

export interface JourneyUnit {
  id: string;
  title: string;
  hook: string;
  nameArabic: string;
  lessons: JourneyLesson[];
}

export interface JourneyTrack {
  id: string;
  title: string;
  hook: string;
  sequential: boolean; // false: every unit can be started right away
  units: JourneyUnit[];
}

/** An ayah ("surah:verse") or a part of the prayer ("salah:name", with a label). */
export interface Passage {
  bn: string;
  words: string[];
  label?: string;
}

export const TRACKS: JourneyTrack[] = data.tracks;
export const AYAHS: Record<string, Passage> = data.ayahs;
export const WORDS: Record<string, JourneyWord> = data.words;

export const isQuran = (ayah: string) => !AYAHS[ayah].label;

export const trackLessons = (track: JourneyTrack) => track.units.flatMap((unit) => unit.lessons);

/** Every word some lesson teaches. */
export const TAUGHT_WORDS = [...new Set(TRACKS.flatMap(trackLessons).flatMap((l) => l.words))];

interface FoundLesson {
  track: JourneyTrack;
  unit: JourneyUnit;
  lesson: JourneyLesson;
}

const FOUND = new Map<string, FoundLesson>();
for (const track of TRACKS) {
  for (const unit of track.units) {
    for (const lesson of unit.lessons) FOUND.set(lesson.id, { track, unit, lesson });
  }
}

export const LESSON_IDS = [...FOUND.keys()];

export const findLesson = (id: string): FoundLesson | null => FOUND.get(id) ?? null;

/** Lessons that open one after another. */
const chainsOf = (track: JourneyTrack) =>
  track.sequential ? [trackLessons(track)] : track.units.map((unit) => unit.lessons);

const firstOpen = (chain: JourneyLesson[], completed: ReadonlySet<string>) =>
  chain.find((l) => !completed.has(l.id));

/** The lessons of a track that can be started but aren't done. */
export function openLessons(track: JourneyTrack, completed: ReadonlySet<string>): ReadonlySet<string> {
  return new Set(chainsOf(track).flatMap((chain) => firstOpen(chain, completed)?.id ?? []));
}

/**
 * What to suggest next: the rest of what the learner did last, then of the same track, then
 * anything left. Null once everything is done.
 */
export function nextLesson(completed: ReadonlySet<string>, lastId?: string): JourneyLesson | null {
  const last = lastId ? findLesson(lastId) : null;
  const chains = TRACKS.flatMap(chainsOf);
  const ordered = last
    ? [
        ...chainsOf(last.track).filter((chain) => chain.includes(last.lesson)),
        ...chainsOf(last.track),
        ...chains,
      ]
    : chains;
  for (const chain of ordered) {
    const lesson = firstOpen(chain, completed);
    if (lesson) return lesson;
  }
  return null;
}
