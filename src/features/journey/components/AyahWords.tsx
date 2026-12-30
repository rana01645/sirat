// An ayah laid out word by word, with one word highlighted or every meaning shown.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/src/shared/lib/theme';
import { AYAHS, WORDS } from '../lib/journey';

interface AyahWordsProps {
  ayah: string;
  highlight?: string;
  showMeanings?: boolean;
  onWordPress?: (ref: string) => void;
}

export function AyahWords({ ayah, highlight, showMeanings = false, onWordPress }: AyahWordsProps) {
  return (
    <View style={styles.row}>
      {AYAHS[ayah].words.map((ref) => (
        <Pressable
          key={ref}
          style={[styles.word, ref === highlight && styles.highlighted]}
          onPress={onWordPress && (() => onWordPress(ref))}
          disabled={!onWordPress}
        >
          <Text style={[styles.arabic, showMeanings && styles.arabicLarge]}>{WORDS[ref].ar}</Text>
          {showMeanings && <Text style={styles.meaning}>{WORDS[ref].bn}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  word: {
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    maxWidth: '100%',
  },
  highlighted: {
    backgroundColor: colors.nur[200],
  },
  arabic: {
    fontSize: 24,
    lineHeight: 46,
    fontFamily: fonts.arabic,
    color: colors.midnight[600],
    writingDirection: 'rtl',
  },
  arabicLarge: {
    fontSize: 30,
    lineHeight: 56,
    color: colors.midnight[800],
  },
  meaning: {
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 130,
    textAlign: 'center',
    fontFamily: fonts.bengaliMedium,
    color: colors.sakina[700],
  },
});
