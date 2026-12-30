// Turns a lesson or a set of due words into the steps the learner goes through.

import { wordKey } from '@/src/shared/lib/arabic';
import { AYAHS, TAUGHT_WORDS, WORDS, isQuran, type JourneyLesson } from './journey';

export type Step =
  | { kind: 'teach'; ref: string }
  | { kind: 'ask'; ref: string; show: Prompt; options: string[] } // options are refs
  | { kind: 'ayah'; ayah: string } // word by word, with meanings
  | { kind: 'tell'; text: string }
  | { kind: 'verse'; ayah: string }; // the whole of it with its translation, before its words

/** What a question gives: the Arabic, the meaning, the word's sound, or its whole ayah's. */
export type Prompt = 'ar' | 'bn' | 'sound' | 'recitation';

export type AskStep = Extract<Step, { kind: 'ask' }>;

const OPTION_COUNT = 4;
const LISTEN_WORDS = 6;
const LISTEN_AYAHS = 3;
const LISTEN_AYAH_MAX_WORDS = 12;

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

function ask(ref: string, show: Prompt, nearby: readonly string[]): AskStep {
  // Prefer wrong options from the same lesson: telling those apart is the exercise
  const candidates = [...shuffle(nearby), ...shuffle(TAUGHT_WORDS)];
  const heard = new Set(show === 'recitation' ? AYAHS[ayahOf(ref)].words.map((w) => wordKey(WORDS[w].ar)) : []);
  const options = [ref];
  for (const candidate of candidates) {
    if (options.length === OPTION_COUNT) break;
    if (heard.has(wordKey(WORDS[candidate].ar))) continue; // also in the ayah, so also right
    if (options.every((o) => !tooSimilar(o, candidate))) options.push(candidate);
  }
  return { kind: 'ask', ref, show, options: shuffle(options) };
}

function storySteps({ story, words }: JourneyLesson & { story: string[] }): Step[] {
  const steps: Step[] = [];
  for (const item of story) {
    if (!AYAHS[item]) {
      steps.push({ kind: 'tell', text: item });
      continue;
    }
    steps.push({ kind: 'verse', ayah: item });
    steps.push(...words.filter((ref) => ayahOf(ref) === item).map((ref): Step => ({ kind: 'teach', ref })));
  }
  return [...steps, ...shuffle(words).map((ref, i) => ask(ref, i % 2 === 0 ? 'ar' : 'bn', words))];
}

export function lessonSteps(lesson: JourneyLesson): Step[] {
  if (lesson.story) return storySteps({ ...lesson, story: lesson.story });
  const steps: Step[] = [];
  for (const ayah of lesson.ayahs) {
    // The whole first, so the learner knows what the words belong to
    steps.push({ kind: 'verse', ayah });
    const words = lesson.words.filter((ref) => ayahOf(ref) === ayah);
    for (let i = 0; i < words.length; i += 2) {
      const pair = words.slice(i, i + 2);
      steps.push(...pair.map((ref): Step => ({ kind: 'teach', ref })));
      steps.push(...shuffle(pair).map((ref) => ask(ref, 'ar', lesson.words)));
    }
  }
  steps.push(...shuffle(lesson.words).map((ref) => ask(ref, 'bn', lesson.words)));
  steps.push(...lesson.ayahs.map((ayah): Step => ({ kind: 'ayah', ayah })));
  return steps;
}

export function reviewSteps(refs: readonly string[]): Step[] {
  return shuffle(refs).map((ref, i) => {
    const show = (['ar', 'bn', 'sound'] as const)[i % 3];
    return ask(ref, show === 'sound' && !canHear(ref) ? 'ar' : show, refs);
  });
}

/** Is there a recitation of this word? */
export const canHear = (ref: string) => WORDS[ref].refs.length > 0;

/** Learned words to recognise by ear: first on their own, then inside a recited ayah. */
export function listeningSteps(learned: readonly string[]): Step[] {
  const refs = shuffle(learned.filter(canHear));
  const inAyahs = refs.filter((ref) => {
    const ayah = ayahOf(ref);
    return isQuran(ayah) && AYAHS[ayah].words.length <= LISTEN_AYAH_MAX_WORDS;
  });
  return [
    ...refs.slice(0, LISTEN_WORDS).map((ref) => ask(ref, 'sound', learned)),
    ...shuffle(inAyahs).slice(0, LISTEN_AYAHS).map((ref) => ask(ref, 'recitation', learned)),
  ];
}

/** The ayah a word is taught from. */
export function ayahOf(ref: string): string {
  const key = ref.slice(0, ref.lastIndexOf(':'));
  if (!AYAHS[key]) throw new Error(`No ayah for ${ref}`);
  return key;
}
