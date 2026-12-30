// One learning session: a lesson of the journey, or /lesson/review for words due today.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useGamificationHydration } from '@/src/features/gamification/hooks/useGamificationSync';
import { Session } from '@/src/features/journey/components/Session';
import { useJourney } from '@/src/features/journey/hooks/useJourney';
import { LESSONS, WORDS, findLesson, nextLesson } from '@/src/features/journey/lib/journey';
import { lessonSteps, reviewSteps, type Step } from '@/src/features/journey/lib/questions';
import { useGamificationStore } from '@/src/shared/stores/gamificationStore';
import { FadeInView } from '@/src/shared/components/FadeInView';
import { Lantern } from '@/src/shared/components/Lantern';
import { bnNumber } from '@/src/shared/lib/bengali';
import { colors, fonts } from '@/src/shared/lib/theme';

const REVIEW = 'review';
const DOUBLE_TAP_MS = 600;

export function generateStaticParams() {
  return [...LESSONS.map(({ id }) => ({ id })), { id: REVIEW }];
}

export default function LessonRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // This page can be opened directly, without the tabs that normally load the coins
  useGamificationHydration();
  return <LessonScreen key={id} id={id} />;
}

interface Result {
  title: string;
  body: string;
  coins: number;
  nextId: string | null;
  words: string[]; // refs of what was learned or reviewed
}

function LessonScreen({ id }: { id: string }) {
  const router = useRouter();
  const { progress, completeLesson, completeReview } = useJourney();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [canLeave, setCanLeave] = useState(false);
  const due = useRef(progress?.due ?? []);
  const found = findLesson(id);

  // Fix the steps once, so that saving progress doesn't change them mid-session
  useEffect(() => {
    if (steps || !progress) return;
    due.current = progress.due;
    setSteps(found ? lessonSteps(found.lesson) : reviewSteps(progress.due.map((r) => r.word_ref)));
  }, [steps, progress, found]);

  // A double tap on the last card would otherwise also press a button on the result
  useEffect(() => {
    if (!result) return;
    const timeout = setTimeout(() => setCanLeave(true), DOUBLE_TAP_MS);
    return () => clearTimeout(timeout);
  }, [result]);

  const goToJourney = useCallback(() => router.replace('/journey'), [router]);

  const finish = useCallback(async (missed: ReadonlySet<string>) => {
    if (!progress) return;
    if (!found) {
      const coins = await completeReview(due.current, missed);
      const right = due.current.length - missed.size;
      setResult({
        title: 'ঝালাই শেষ!',
        body: `${bnNumber(due.current.length)}টির মধ্যে ${bnNumber(right)}টি শব্দ প্রথমবারেই মনে করতে পেরেছেন।`,
        coins,
        nextId: nextLesson(progress.completed)?.id ?? null,
        words: due.current.map((r) => r.word_ref),
      });
      return;
    }

    const { unit, lesson } = found;
    const coins = await completeLesson(lesson);
    const completed = new Set(progress.completed).add(lesson.id);
    const surahDone = unit.lessons.every((l) => completed.has(l.id));
    setResult({
      title: surahDone ? `সূরা ${unit.name} সম্পূর্ণ!` : 'পাঠ সম্পূর্ণ!',
      body: surahDone
        ? 'আলহামদুলিল্লাহ! এই সূরার প্রতিটি শব্দের অর্থ আপনি শিখেছেন। পরের নামাজে সূরাটি পড়ার সময় অর্থগুলো মনে করুন।'
        : `${bnNumber(lesson.words.length)}টি নতুন শব্দ শিখলেন। আগামীকাল একবার ঝালাই করলে মনে গেঁথে যাবে।`,
      coins,
      nextId: nextLesson(completed)?.id ?? null,
      words: surahDone ? [] : lesson.words,
    });
  }, [progress, found, completeLesson, completeReview]);

  if (result) {
    const { title, body, coins, nextId, words } = result;
    const { currentStreak, nurLevel } = useGamificationStore.getState();
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.center}>
          <FadeInView slideUp style={styles.result}>
            <Lantern size={150} level={Math.max(nurLevel, 6)} />
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.body}>{body}</Text>
            <View style={styles.chips}>
              {coins > 0 && <Text style={styles.chip}>+{bnNumber(coins)} ইলম কয়েন</Text>}
              {currentStreak > 0 && <Text style={styles.chip}>টানা {bnNumber(currentStreak)} দিন</Text>}
            </View>
            {words.length > 0 && (
              <View style={styles.words}>
                {words.map((ref) => (
                  <View key={ref} style={styles.wordRow}>
                    <Text style={styles.wordBengali}>{WORDS[ref].bn}</Text>
                    <Text style={styles.wordArabic}>{WORDS[ref].ar}</Text>
                  </View>
                ))}
              </View>
            )}
          </FadeInView>
        </ScrollView>
        <View style={styles.footer} pointerEvents={canLeave ? 'auto' : 'none'}>
          {nextId && (
            <Pressable style={styles.primaryBtn} onPress={() => router.replace(`/lesson/${nextId}`)} accessibilityRole="button">
              <Text style={styles.primaryText}>পরের পাঠ</Text>
            </Pressable>
          )}
          <Pressable style={styles.secondaryBtn} onPress={goToJourney} accessibilityRole="button">
            <Text style={styles.secondaryText}>যাত্রায় ফিরে যান</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!steps) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={colors.sakina[500]} />
      </View>
    );
  }

  if (steps.length === 0) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.title}>আজ ঝালাই করার কিছু নেই</Text>
        <Pressable style={styles.secondaryBtn} onPress={goToJourney} accessibilityRole="button">
          <Text style={styles.secondaryText}>যাত্রায় ফিরে যান</Text>
        </Pressable>
      </View>
    );
  }

  return <Session steps={steps} onClose={goToJourney} onFinish={finish} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.nur[50] },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: {
    fontSize: 26,
    lineHeight: 40,
    fontFamily: fonts.bengaliBold,
    color: colors.midnight[800],
    textAlign: 'center',
    marginTop: 16,
  },
  body: {
    fontSize: 17,
    lineHeight: 28,
    fontFamily: fonts.bengali,
    color: colors.midnight[500],
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 400,
  },
  result: { alignItems: 'center', width: '100%', maxWidth: 400 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 18 },
  chip: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fonts.bengaliBold,
    color: colors.nur[800],
    backgroundColor: colors.nur[200],
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 18,
    overflow: 'hidden',
  },
  words: { alignSelf: 'stretch', backgroundColor: colors.white, borderRadius: 20, paddingHorizontal: 18, marginTop: 20 },
  wordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48 },
  wordBengali: { flex: 1, fontSize: 16, lineHeight: 24, fontFamily: fonts.bengaliMedium, color: colors.sakina[700] },
  wordArabic: { fontSize: 22, lineHeight: 44, fontFamily: fonts.arabic, color: colors.midnight[800] },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8 },
  primaryBtn: {
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: colors.sakina[600],
  },
  primaryText: { fontSize: 17, fontFamily: fonts.bengaliBold, color: colors.white },
  secondaryBtn: { padding: 14, alignItems: 'center' },
  secondaryText: { fontSize: 16, fontFamily: fonts.bengaliMedium, color: colors.sakina[700] },
});
