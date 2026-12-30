// The lantern, the streak and the past week. A missed day is simply left unlit.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Lantern } from '@/src/shared/components/Lantern';
import { bnNumber } from '@/src/shared/lib/bengali';
import { colors, fonts } from '@/src/shared/lib/theme';
import { useWeek } from '../hooks/useWeek';

interface StreakCardProps {
  streak: number;
  nurLevel: number;
  isNew: boolean;
  doneToday: boolean;
}

export function StreakCard({ streak, nurLevel, isNew, doneToday }: StreakCardProps) {
  const week = useWeek();
  const title = streak > 0 ? `টানা ${bnNumber(streak)} দিন` : isNew ? 'প্রথম আলোটি জ্বালান' : 'আবার শুরু করি';
  const body = doneToday
    ? 'মাশাআল্লাহ, আজকের লক্ষ্য পূর্ণ হয়েছে'
    : streak > 0
      ? 'আজ একটি পাঠ শেষ করলে আলো জ্বলে থাকবে'
      : 'আজ একটি ছোট পাঠ দিয়েই শুরু হোক';

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Lantern size={84} level={nurLevel} />
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
      </View>
      <View style={styles.week}>
        {week.map((day) => (
          <View key={day.date} style={styles.day}>
            <Text style={[styles.letter, day.isToday && styles.letterToday]}>{day.letter}</Text>
            <View style={[styles.dot, day.isToday && styles.dotToday, day.done && styles.dotDone]}>
              {day.done && <Ionicons name="checkmark" size={16} color={colors.white} />}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.nur[100], borderRadius: 24, padding: 18, marginBottom: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  title: { fontSize: 22, lineHeight: 34, fontFamily: fonts.bengaliBold, color: colors.nur[800] },
  body: { fontSize: 15, lineHeight: 23, fontFamily: fonts.bengali, color: colors.nur[700] },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  day: { alignItems: 'center', gap: 4 },
  letter: { fontSize: 13, lineHeight: 20, fontFamily: fonts.bengali, color: colors.nur[700] },
  letterToday: { fontFamily: fonts.bengaliBold, color: colors.nur[800] },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nur[200],
  },
  dotToday: { borderWidth: 2, borderColor: colors.nur[500], backgroundColor: colors.white },
  dotDone: { borderWidth: 0, backgroundColor: colors.nur[500] },
});
