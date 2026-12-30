// Sharing an ayah as a picture, or a text with a link.
// On the web without a share menu (most computers), the picture is downloaded and texts are copied.

import { Platform, Share } from 'react-native';
import { bnNumber, surahName } from '@/src/shared/lib/bengali';
import { colors, fonts } from '@/src/shared/lib/theme';
import type { Ayah } from '@/src/types/quran';

export type ShareResult = 'shared' | 'saved' | 'copied' | 'cancelled';

const reference = (ayah: Ayah) => `সূরা ${surahName(ayah.surah_id)}, আয়াত ${bnNumber(ayah.verse_number)}`;

const WIDTH = 1080;
const MIN_HEIGHT = 1080;
const MARGIN = 90;
const PADDING = 80;

interface Block {
  lines: string[];
  font: string;
  lineHeight: number;
  color: string;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, font: string, maxWidth: number): string[] {
  ctx.font = font;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return line ? [...lines, line] : lines;
}

async function drawAyah(ayah: Ayah): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');

  // Long ayahs get smaller text, and a taller picture
  const long = ayah.text_uthmani.length > 300;
  const arabicFont = `${long ? 48 : 64}px "${fonts.arabic}"`;
  const bengaliFont = `${long ? 34 : 40}px "${fonts.bengali}"`;
  const referenceFont = `36px "${fonts.bengaliBold}"`;
  await Promise.all([
    document.fonts.load(arabicFont, 'ا'),
    ...[bengaliFont, referenceFont].map((font) => document.fonts.load(font, 'ক')),
  ]);

  const textWidth = WIDTH - 2 * (MARGIN + PADDING);
  const block = (text: string, font: string, lineHeight: number, color: string): Block => ({
    lines: wrap(ctx, text, font, textWidth), font, lineHeight, color,
  });
  const blocks = [
    block(ayah.text_uthmani, arabicFont, long ? 104 : 138, colors.midnight[800]),
    block(ayah.text_bengali, bengaliFont, long ? 56 : 66, colors.midnight[600]),
    block(reference(ayah), referenceFont, 56, colors.sakina[700]),
  ];
  const gap = 44;
  const textHeight = blocks.reduce((sum, b) => sum + b.lines.length * b.lineHeight, 0) + gap * (blocks.length - 1);
  const footer = 110;
  canvas.width = WIDTH;
  canvas.height = Math.max(MIN_HEIGHT, textHeight + 2 * (MARGIN + PADDING) + footer - MARGIN);

  ctx.fillStyle = colors.sakina[700];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cardHeight = canvas.height - MARGIN - footer;
  ctx.fillStyle = colors.nur[50];
  ctx.beginPath();
  ctx.roundRect(MARGIN, MARGIN, WIDTH - 2 * MARGIN, cardHeight, 48);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = MARGIN + (cardHeight - textHeight) / 2;
  for (const { lines, font, lineHeight, color } of blocks) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.direction = font === arabicFont ? 'rtl' : 'ltr';
    for (const line of lines) {
      ctx.fillText(line, WIDTH / 2, y + lineHeight / 2);
      y += lineHeight;
    }
    y += gap;
  }
  ctx.font = referenceFont;
  ctx.fillStyle = colors.nur[200];
  ctx.fillText('সিরাত · sirat.bd', WIDTH / 2, canvas.height - footer / 2);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png');
  });
}

async function openShareMenu(data: ShareData): Promise<ShareResult> {
  try {
    await navigator.share(data);
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    throw err;
  }
}

export async function shareAyah(ayah: Ayah): Promise<ShareResult> {
  if (Platform.OS !== 'web') {
    return shareText(`${ayah.text_uthmani}\n\n${ayah.text_bengali}\n\n${reference(ayah)}`, 'https://sirat.bd');
  }
  const name = `sirat-${ayah.surah_id}-${ayah.verse_number}.png`;
  const file = new File([await drawAyah(ayah)], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) return openShareMenu({ files: [file] });

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}

export async function shareText(text: string, url: string): Promise<ShareResult> {
  if (Platform.OS !== 'web') {
    const { action } = await Share.share({ message: `${text}\n${url}` });
    return action === Share.dismissedAction ? 'cancelled' : 'shared';
  }
  if (typeof navigator.share === 'function') return openShareMenu({ text, url });
  await navigator.clipboard.writeText(`${text}\n${url}`);
  return 'copied';
}
