// An ayah's Arabic with the words the learner knows in green.

import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { wordKey } from '@/src/shared/lib/arabic';
import { colors } from '@/src/shared/lib/theme';
import type { KnownWords } from '../lib/known-words';

interface KnownTextProps<T extends { arabic: string }> {
  words: readonly T[];
  known: KnownWords;
  style: StyleProp<TextStyle>;
  wordStyle?: StyleProp<TextStyle>;
  onWordPress?: (word: T) => void;
}

export function KnownText<T extends { arabic: string }>({ words, known, style, wordStyle, onWordPress }: KnownTextProps<T>) {
  return (
    <Text style={style}>
      {words.map((word, i) => (
        <React.Fragment key={i}>
          <Text
            onPress={onWordPress && (() => onWordPress(word))}
            style={[wordStyle, known.has(wordKey(word.arabic)) && styles.known]}
          >
            {word.arabic}
          </Text>
          {i < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  known: { color: colors.sakina[500], textDecorationColor: colors.sakina[300] },
});
