// Turns a lesson or a set of due words into the steps the learner goes through.

import { AYAHS, WORDS, type JourneyLesson } from './journey';

export type Step =
  | { kind: 'teach'; ref: string }
  | { kind: 'ask'; ref: string; show: 'ar' | 'bn'; options: string[] } // options are refs
  | { kind: 'ayah'; ayah: string };

export type AskStep = Extract<Step, { kind: 'ask' }>;

const OPTION_COUNT = 4;

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const arabicLetters = (text: string) =>
  text.replace(/[\u064B-\u065F\u06D6-\u06ED\u0640]/g, '').replace(/[ٱأإآ]/g, 'ا');

// Meanings that could each pass as an answer for the other
const NEAR_MEANINGS = [
  ['না', 'নয়', 'নেই', 'নি'],
  ['হতে', 'থেকে'],
  ['তিনি', 'সে', 'সে-ই'],
  ['যা', 'যে', 'যার', 'যারা', 'যাদের', 'যিনি', 'যাদেরকে'],
  ['অনিষ্ট', 'অমঙ্গল'],
  ['অধিপতি', 'অধিপতির', 'রব', 'রবের'],
];

function meaningKeys(text: string): string[] {
  return text
    .replace(/[()]/g, ' ')
    .split(/[\s/]+/)
    .filter((w) => w && w !== 'এবং' && w !== 'ও')
    .map((w) => {
      const group = NEAR_MEANINGS.findIndex((g) => g.includes(w));
      return group >= 0 ? `#${group}` : w.slice(0, 3); // share a stem → too close
    });
}

/** Could `b` be mistaken for a right answer when `a` is asked? */
export function tooSimilar(a: string, b: string): boolean {
  if (arabicLetters(WORDS[a].ar) === arabicLetters(WORDS[b].ar)) return true;
  const keys = new Set(meaningKeys(WORDS[a].bn));
  return meaningKeys(WORDS[b].bn).some((k) => keys.has(k));
}

function ask(ref: string, show: 'ar' | 'bn', nearby: readonly string[]): AskStep {
  // Prefer wrong options from the same lesson: telling those apart is the exercise
  const candidates = [...shuffle(nearby), ...shuffle(Object.keys(WORDS))];
  const options = [ref];
  for (const candidate of candidates) {
    if (options.length === OPTION_COUNT) break;
    if (options.every((o) => !tooSimilar(o, candidate))) options.push(candidate);
  }
  return { kind: 'ask', ref, show, options: shuffle(options) };
}

export function lessonSteps(lesson: JourneyLesson): Step[] {
  const steps: Step[] = [];
  for (let i = 0; i < lesson.words.length; i += 2) {
    const pair = lesson.words.slice(i, i + 2);
    steps.push(...pair.map((ref): Step => ({ kind: 'teach', ref })));
    steps.push(...shuffle(pair).map((ref) => ask(ref, 'ar', lesson.words)));
  }
  steps.push(...shuffle(lesson.words).map((ref) => ask(ref, 'bn', lesson.words)));
  steps.push(...lesson.ayahs.map((ayah): Step => ({ kind: 'ayah', ayah })));
  return steps;
}

export function reviewSteps(refs: readonly string[]): Step[] {
  return shuffle(refs).map((ref, i) => ask(ref, i % 2 === 0 ? 'ar' : 'bn', refs));
}

/** The ayah a word is taught from. */
export function ayahOf(ref: string): string {
  const [surah, verse] = ref.split(':');
  const key = `${surah}:${verse}`;
  if (!AYAHS[key]) throw new Error(`No ayah for ${ref}`);
  return key;
}
