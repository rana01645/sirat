// Telling whether two Arabic spellings are the same word.

const SHADDA = '\u0651';
const VOWELS = '\u064B-\u0650\u0652'; // tanwin, short vowels, sukun

/**
 * The spelling without what changes from sentence to sentence: the last vowel, "the", and
 * recitation marks. Inner vowels stay, so مَن (who) and مِن (from) remain different words.
 */
export function wordKey(arabic: string): string {
  return arabic
    .replace(/[\u0640\u0653\u06D6-\u06ED]/g, '') // stretching and recitation marks
    .replace(new RegExp(`([${VOWELS}])${SHADDA}`, 'g'), `${SHADDA}$1`)
    .replace(/^[ٱا](?!لل)ل(\u0652?)(?=[^\u064B-\u0652])/, '') // "the", but not in الله or الذي
    .replace(new RegExp(`^(.)${SHADDA}`), '$1') // doubled only because of the word before
    .replace(/\u064Bا$/, '')
    .replace(new RegExp(`[${VOWELS}]+$`), '');
}
