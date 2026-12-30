#!/usr/bin/env node
/**
 * Builds the learning journey (src/features/journey/data/journey.json).
 *
 * Word meanings come from the word-by-word source database, because there they are
 * specific to each verse. Our own `words` table keeps one meaning per spelling, which is
 * wrong for many verses (e.g. أَحَدٌ in 112:1 means "the One", not "anyone").
 *
 * Three tracks: short surahs (split into lessons here), and the prayer texts and stories
 * written by hand in journey-content.js.
 *
 * Usage: node scripts/build-journey.js
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { PRAYER, PRAYER_UNITS, STORIES } = require('./journey-content');

const ROOT = path.join(__dirname, '..');
const SOURCE_DB = path.join(ROOT, '..', 'quran-wbw-android', 'app', 'src', 'main', 'assets', 'databases', 'wordbyword.db');
const QURAN_DB = path.join(ROOT, 'assets', 'data', 'quran.db');
const OUT = path.join(ROOT, 'src', 'features', 'journey', 'data', 'journey.json');
const NEW_WORDS_PER_LESSON = 4; // a lesson ends at the first ayah that reaches this
const MAX_NEW_WORDS = 7; // unless the next ayah would push it past this

const UNITS = [
  { surahId: 1, name: 'আল-ফাতিহা', hook: 'নামাযের প্রতি রাকাতে যা বলেন' },
  { surahId: 112, name: 'আল-ইখলাস', hook: 'চার আয়াতে আল্লাহর পরিচয়' },
  { surahId: 113, name: 'আল-ফালাক', hook: 'সব অনিষ্ট থেকে আশ্রয় চাওয়া' },
  { surahId: 114, name: 'আন-নাস', hook: 'কুমন্ত্রণা থেকে আশ্রয় চাওয়া' },
  { surahId: 108, name: 'আল-কাউসার', hook: 'কুরআনের সবচেয়ে ছোট সূরা' },
  { surahId: 103, name: 'আল-আসর', hook: 'ক্ষতি থেকে বাঁচার পথ' },
  { surahId: 110, name: 'আন-নাসর', hook: 'বিজয়ের পর প্রশংসা ও ক্ষমা চাওয়া' },
  { surahId: 106, name: 'কুরাইশ', hook: 'রিযিক ও নিরাপত্তার শুকরিয়া' },
];

// Corrections to the source meanings (spelling, clarity, consistency with the app's
// translation). To be reviewed by someone qualified before release.
const CORRECTIONS = {
  '1:1:2': 'আল্লাহর',
  '1:2:3': 'রব',
  '1:3:1': 'পরম করুণাময়',
  '1:3:2': 'অসীম দয়ালু',
  '1:5:1': 'শুধু আপনারই',
  '1:5:3': 'এবং শুধু আপনারই',
  '1:7:1': 'পথ',
  '1:7:2': 'যাদের',
  '1:7:5': 'নয়',
  '1:7:7': 'যাদের উপর',
  '103:1:1': 'কালের শপথ',
  '103:3:1': 'ছাড়া',
  '103:3:5': 'সৎকর্ম',
  '106:1:1': 'অভ্যস্ত হওয়ার কারণে',
  '106:2:1': 'তাদের অভ্যস্ত হওয়া',
  '108:3:3': 'সে-ই',
  '110:3:1': 'তখন তুমি পবিত্রতা ঘোষণা করো',
  '110:3:5': 'নিশ্চয়ই তিনি',
  '110:3:7': 'তওবা কবুলকারী',
  '112:4:4': 'সমতুল্য',
  '113:1:3': 'রবের নিকট',
  '113:4:3': 'ফুঁকদানকারিণীদের',
  '114:2:1': 'অধিপতির',
  '114:3:1': 'ইলাহের',
  '114:4:4': 'আত্মগোপনকারী',
};

// Taught as one unit. A verb on its own next to its separate "not" would teach the
// opposite of what the ayah says.
const PHRASES = {
  '112:3:1': { join: ['112:3:2'], bn: 'তিনি কাউকে জন্ম দেননি' },
  '112:3:3': { join: ['112:3:4'], bn: 'এবং তাঁকেও জন্ম দেয়া হয়নি' },
  '112:4:1': { join: ['112:4:2'], bn: 'এবং নেই' },
};

const query = (db, sql) =>
  JSON.parse(execFileSync('sqlite3', ['-json', db, sql], { maxBuffer: 1 << 26 }).toString() || '[]');

const clean = (text) => text.replace(/["“”]/g, '').replace(/।/g, '').replace(/\s+/g, ' ').trim();

// Same word with a different ending counts as already taught. Keeps the dagger alif (ٰ),
// which tells مَٰلِك (master) from مَلِك (king).
// "The path" and "path" also count as the same word (but الله keeps its ال).
const base = (arabic) =>
  arabic
    .replace(/[\u064B-\u065F\u06D6-\u06ED\u0640]/g, '')
    .replace(/ٱ|أ|إ|آ/g, 'ا')
    .replace(/^ال(?!ل)/, '');

const ids = UNITS.map((u) => u.surahId).join(',');
const forms = new Map(query(QURAN_DB, 'SELECT id, arabic FROM words').map((w) => [w.arabic, w]));
const surahs = new Map(query(QURAN_DB, `SELECT id, name_arabic FROM surahs WHERE id IN (${ids})`).map((s) => [s.id, s]));

const words = {};
for (const r of query(SOURCE_DB, `SELECT * FROM bywords WHERE surah_id IN (${ids}) ORDER BY surah_id, verse_id, words_id`)) {
  const ref = `${r.surah_id}:${r.verse_id}:${r.words_id}`;
  const form = forms.get(r.words_ar);
  if (!form) throw new Error(`${ref} ${r.words_ar} is not in quran.db`);
  words[ref] = { ar: r.words_ar, bn: CORRECTIONS[ref] ?? clean(r.translate_bn), refs: [ref], wordIds: [form.id] };
}
for (const [ref, { join, bn }] of Object.entries(PHRASES)) {
  for (const other of join) {
    words[ref].ar += ` ${words[other].ar}`;
    words[ref].refs.push(other);
    words[ref].wordIds.push(...words[other].wordIds);
    delete words[other];
  }
  words[ref].bn = bn;
}
for (const ref of Object.keys(CORRECTIONS)) if (!words[ref]) throw new Error(`Unknown correction ${ref}`);

const ayahs = {};
for (const a of query(QURAN_DB, `SELECT surah_id, verse_number, text_bengali FROM ayahs WHERE surah_id IN (${ids})`)) {
  const key = `${a.surah_id}:${a.verse_number}`;
  ayahs[key] = { bn: a.text_bengali, words: Object.keys(words).filter((ref) => ref.startsWith(`${key}:`)) };
}

const taught = new Set();
const units = UNITS.map((unit) => {
  const lessons = [];
  let current = { ayahs: [], words: [] };
  const verses = Object.keys(ayahs).filter((k) => k.startsWith(`${unit.surahId}:`));
  verses.sort((a, b) => a.split(':')[1] - b.split(':')[1]);
  for (const key of verses) {
    const newWords = ayahs[key].words.filter((ref) => {
      const word = base(words[ref].ar);
      return !taught.has(word) && taught.add(word);
    });
    if (current.words.length >= 3 && current.words.length + newWords.length > MAX_NEW_WORDS) {
      lessons.push(current);
      current = { ayahs: [], words: [] };
    }
    current.ayahs.push(key);
    current.words.push(...newWords);
    if (current.words.length >= NEW_WORDS_PER_LESSON) {
      lessons.push(current);
      current = { ayahs: [], words: [] };
    }
  }
  if (current.ayahs.length > 0) {
    // Too little left for a lesson of its own
    if (current.words.length < 3 && lessons.length > 0) {
      const last = lessons[lessons.length - 1];
      last.ayahs.push(...current.ayahs);
      last.words.push(...current.words);
    } else lessons.push(current);
  }
  return {
    id: String(unit.surahId),
    title: `সূরা ${unit.name}`,
    hook: unit.hook,
    nameArabic: surahs.get(unit.surahId).name_arabic,
    lessons: lessons.map((lesson, i) => ({ id: `${unit.surahId}-${i + 1}`, ...lesson })),
  };
});

// ── What we say in prayer ──

// Everyday spelling → the spelling in the Quran, close enough to find the same word there
const loose = (arabic) =>
  arabic
    .replace(/آ/g, 'ءَ')
    .replace(/[\u0640\u0653\u0670\u06D6-\u06ED\u0652اٱ]/g, '')
    .replace(/[إأ]/g, 'ء')
    .replace(/ى/g, 'ي')
    .replace(/([\u064B-\u0650])\u0651/g, '\u0651$1') // the marks come in either order
    .replace(/^(.)\u0651/, '$1');
// Written differently in the Quran, pronounced the same
const SAME_SOUND = { 'وَرَحْمَةُ': 'وَرَحْمَتُ' };
const byLoose = new Map();
for (const form of query(QURAN_DB, 'SELECT id, arabic FROM words ORDER BY frequency DESC')) {
  if (!byLoose.has(loose(form.arabic))) byLoose.set(loose(form.arabic), form);
}
const firstPlace = (wordId) => {
  const [place] = query(QURAN_DB, `SELECT a.surah_id s, a.verse_number v, wo.position p FROM word_occurrences wo
    JOIN ayahs a ON a.id = wo.ayah_id WHERE wo.word_id = ${wordId} ORDER BY wo.ayah_id LIMIT 1`);
  return `${place.s}:${place.v}:${place.p}`;
};

const taughtInPrayer = new Map(); // passage → refs to teach
for (const [name, { label, bn, words: list }] of Object.entries(PRAYER)) {
  const key = `salah:${name}`;
  const refs = list.map(([marked, meaning], i) => {
    const ref = `${key}:${i + 1}`;
    const ar = marked.replace('*', '');
    const found = ar.split(' ').map((part) => byLoose.get(loose(SAME_SOUND[part] ?? part)));
    // Recitation is borrowed from the Quran, so only when every part of it is there
    const recited = found.every(Boolean) ? found.map((form) => firstPlace(form.id)) : [];
    words[ref] = { ar, bn: meaning, refs: recited, wordIds: found.filter(Boolean).map((form) => form.id) };
    console.log(ref, ar, '→', found.map((form) => form?.arabic ?? '—').join(' '));
    return ref;
  });
  ayahs[key] = { bn, label, words: refs };
  taughtInPrayer.set(key, refs.filter((_, i) => !list[i][0].startsWith('*')));
}
const prayerUnits = PRAYER_UNITS.map((unit) => ({
  ...unit,
  lessons: unit.lessons.map((names, i) => {
    const keys = names.map((name) => `salah:${name}`);
    return { id: `${unit.id}-${i + 1}`, ayahs: keys, words: keys.flatMap((key) => taughtInPrayer.get(key)) };
  }),
}));

// ── Stories ──

const addStoryAyah = (key) => {
  const [surah, verse] = key.split(':');
  const [ayah] = query(QURAN_DB, `SELECT text_bengali FROM ayahs WHERE surah_id = ${surah} AND verse_number = ${verse}`);
  const rows = query(SOURCE_DB, `SELECT * FROM bywords WHERE surah_id = ${surah} AND verse_id = ${verse} ORDER BY words_id`);
  const refs = rows.map((r) => {
    const ref = `${key}:${r.words_id}`;
    // Only the words that are taught get a (checked) meaning, below
    words[ref] = { ar: r.words_ar, bn: '', refs: [ref], wordIds: [forms.get(r.words_ar).id] };
    return ref;
  });
  ayahs[key] = { bn: ayah.text_bengali, words: refs };
};
const storyUnits = STORIES.map(({ parts, ...unit }) => ({
  ...unit,
  lessons: parts.map(({ words: list, ...part }, i) => {
    const keys = part.steps.filter((step) => /^\d+:\d+$/.test(step));
    for (const key of keys) if (!ayahs[key]) addStoryAyah(key);
    for (const [ref, meaning] of list) {
      if (!keys.includes(ref.slice(0, ref.lastIndexOf(':')))) throw new Error(`${ref} is not in this part`);
      if (!words[ref]) throw new Error(`Unknown word ${ref}`);
      words[ref].bn = meaning;
      console.log(ref, words[ref].ar, meaning);
    }
    return { id: `${unit.id}-${i + 1}`, title: part.title, ayahs: keys, words: list.map(([ref]) => ref), story: part.steps, ending: part.ending };
  }),
}));

const tracks = [
  { id: 'surah', title: 'ছোট সূরা', hook: 'নামাযে যে সূরাগুলো পড়েন, শব্দে শব্দে', sequential: true, units },
  { id: 'salah', title: 'নামাযে যা বলি', hook: 'তাকবীর থেকে সালাম পর্যন্ত প্রতিটি কথার অর্থ', sequential: true, units: prayerUnits },
  { id: 'story', title: 'নবীদের গল্প', hook: 'কুরআনের আয়াতে আয়াতে, পর্বে পর্বে', sequential: false, units: storyUnits },
];

fs.writeFileSync(OUT, JSON.stringify({ tracks, ayahs, words }, null, 1) + '\n');
for (const { units: all } of tracks) {
  for (const u of all) console.log(u.title, u.lessons.map((l) => `${l.id}[${l.ayahs.length} ayahs, ${l.words.length} words]`).join(' '));
}
