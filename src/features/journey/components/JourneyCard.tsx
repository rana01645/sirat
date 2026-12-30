// The one thing to do next: today's review if any words are due, otherwise the next lesson.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts } from '@/src/shared/lib/theme';
import { bnNumber } from '@/src/shared/lib/bengali';
import { useJourney } from '../hooks/useJourney';
import { findLesson, nextLesson } from '../lib/journey';

export function JourneyCard() {
  const router = useRouter();
  const { progress } = useJourney();
  if (!progress) return <View style={[styles.card, styles.loading]} />;

  const next = nextLesson(progress.completed, progress.lastLessonId);
  const unit = next && findLesson(next.id)?.unit;
  const hasReview = progress.due.length > 0;

  if (hasReview) {
    return (
      <Card
        label="আজকের ঝালাই"
        title={`${bnNumber(progress.due.length)}টি শব্দ মনে আছে?`}
        body="ভুলে যাওয়ার আগে একবার মনে করে নিন"
        button="ঝালাই করুন"
        onPress={() => router.push('/lesson/review')}
      />
    );
  }

  if (!next || !unit) {
    return (
      <Card
        label="যাত্রা"
        title="সব পাঠ সম্পূর্ণ!"
        body="আলহামদুলিল্লাহ। ঝালাইয়ের সময় হলে এখানে জানাবো।"
        button="যাত্রা দেখুন"
        onPress={() => router.push('/journey')}
      />
    );
  }

  const index = unit.lessons.indexOf(next);
  return (
    <Card
      label={`${next.story ? 'পর্ব' : 'পাঠ'} ${bnNumber(index + 1)} / ${bnNumber(unit.lessons.length)}`}
      title={unit.title}
      body={next.title ?? unit.hook}
      arabic={unit.nameArabic}
      done={index / unit.lessons.length}
      button={progress.completed.size === 0 ? 'শেখা শুরু করুন' : 'শেখা চালিয়ে যান'}
      onPress={() => router.push(`/lesson/${next.id}`)}
    />
  );
}

interface CardProps {
  label: string;
  title: string;
  body: string;
  button: string;
  onPress: () => void;
  arabic?: string;
  done?: number; // 0–1
}

function Card({ label, title, body, button, onPress, arabic, done }: CardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.text}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
        {arabic && <Text style={styles.arabic}>{arabic}</Text>}
      </View>
      {done !== undefined && done > 0 && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${done * 100}%` }]} />
        </View>
      )}
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{button}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.sakina[700], borderRadius: 24, padding: 20, marginBottom: 16 },
  loading: { height: 196, opacity: 0.4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  label: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengaliMedium, color: colors.nur[200] },
  title: { fontSize: 24, lineHeight: 38, fontFamily: fonts.bengaliBold, color: colors.white },
  body: { fontSize: 15, lineHeight: 23, fontFamily: fonts.bengali, color: colors.sakina[100] },
  arabic: { fontSize: 32, lineHeight: 60, fontFamily: fonts.arabicBold, color: colors.nur[200] },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.sakina[800], marginTop: 14, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.nur[300] },
  button: { backgroundColor: colors.nur[200], borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  pressed: { opacity: 0.8 },
  buttonText: { fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliBold, color: colors.sakina[900] },
});
