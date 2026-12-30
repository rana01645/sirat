// The learning journey: short surahs known from prayer, learned word by word.
// Only one surah is open at a time, so the next step is always easy to see.

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useJourney } from '@/src/features/journey/hooks/useJourney';
import {
  LESSONS, UNITS, WORDS, findLesson, nextLesson, type JourneyLesson, type JourneyUnit,
} from '@/src/features/journey/lib/journey';
import { bnNumber } from '@/src/shared/lib/bengali';
import { colors, fonts, STATUS_BAR_OFFSET } from '@/src/shared/lib/theme';

type LessonState = 'done' | 'next' | 'locked';

export default function JourneyScreen() {
  const router = useRouter();
  const { progress } = useJourney();
  // undefined: the learner hasn't chosen, so the current surah is open
  const [chosenId, setChosenId] = useState<number | null | undefined>(undefined);

  if (!progress) return <View style={styles.screen} />;

  const { completed, due, learnedCount } = progress;
  const nextId = nextLesson(completed)?.id;
  const currentId = nextId ? findLesson(nextId)!.unit.surahId : null;
  const openId = chosenId === undefined ? currentId : chosenId;
  const doneCount = LESSONS.filter((l) => completed.has(l.id)).length;
  const stateOf = (lesson: JourneyLesson): LessonState =>
    completed.has(lesson.id) ? 'done' : lesson.id === nextId ? 'next' : 'locked';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>যাত্রা</Text>
      <Text style={styles.subtitle}>নামাজে যা পড়েন, তার অর্থ শিখুন</Text>

      <View style={styles.overall}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(doneCount / LESSONS.length) * 100}%` }]} />
        </View>
        <Text style={styles.overallText}>
          {bnNumber(doneCount)}/{bnNumber(LESSONS.length)} পাঠ · {bnNumber(learnedCount)}টি শব্দ
        </Text>
      </View>

      {due.length > 0 && (
        <Pressable
          style={({ pressed }) => [styles.review, pressed && styles.pressed]}
          onPress={() => router.push('/lesson/review')}
          accessibilityRole="button"
        >
          <Ionicons name="refresh-circle" size={40} color={colors.nur[600]} />
          <View style={styles.flex}>
            <Text style={styles.reviewTitle}>আজকের ঝালাই</Text>
            <Text style={styles.reviewBody}>{bnNumber(due.length)}টি শব্দ ভুলে যাওয়ার আগে মনে করে নিন</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.nur[600]} />
        </Pressable>
      )}

      {UNITS.map((unit) => (
        <Unit
          key={unit.surahId}
          unit={unit}
          isOpen={unit.surahId === openId}
          isCurrent={unit.surahId === currentId}
          stateOf={stateOf}
          onToggle={() => setChosenId(unit.surahId === openId ? null : unit.surahId)}
          onLesson={(id) => router.push(`/lesson/${id}`)}
        />
      ))}
    </ScrollView>
  );
}

interface UnitProps {
  unit: JourneyUnit;
  isOpen: boolean;
  isCurrent: boolean;
  stateOf: (lesson: JourneyLesson) => LessonState;
  onToggle: () => void;
  onLesson: (id: string) => void;
}

function Unit({ unit, isOpen, isCurrent, stateOf, onToggle, onLesson }: UnitProps) {
  const done = unit.lessons.filter((l) => stateOf(l) === 'done').length;
  const isComplete = done === unit.lessons.length;

  return (
    <View style={[styles.unit, isCurrent && styles.unitCurrent]}>
      <Pressable
        style={styles.unitHeader}
        onPress={onToggle}
        accessibilityRole="button"
        aria-expanded={isOpen}
      >
        <View style={styles.flex}>
          <Text style={styles.unitName}>সূরা {unit.name}</Text>
          <Text style={[styles.unitHook, isComplete && styles.unitComplete]}>
            {isComplete ? 'আলহামদুলিল্লাহ, সম্পূর্ণ' : unit.hook}
          </Text>
        </View>
        <Text style={styles.unitArabic}>{unit.nameArabic}</Text>
        {isComplete ? (
          <Ionicons name="checkmark-circle" size={24} color={colors.sakina[500]} />
        ) : (
          <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.midnight[300]} />
        )}
      </Pressable>

      {isOpen && (
        <View style={styles.path}>
          {unit.lessons.map((lesson, i) => {
            const state = stateOf(lesson);
            return (
              <Pressable
                key={lesson.id}
                style={({ pressed }) => [styles.lesson, pressed && styles.pressed]}
                onPress={() => onLesson(lesson.id)}
                disabled={state === 'locked'}
                accessibilityRole="button"
                accessibilityLabel={`সূরা ${unit.name}, পাঠ ${bnNumber(i + 1)}`}
              >
                {i < unit.lessons.length - 1 && (
                  <View style={[styles.line, state === 'done' && styles.lineDone]} />
                )}
                <View style={[styles.node, state === 'done' && styles.nodeDone, state === 'next' && styles.nodeNext]}>
                  {state === 'done' && <Ionicons name="checkmark" size={24} color={colors.white} />}
                  {state === 'next' && <Ionicons name="play" size={22} color={colors.white} />}
                  {state === 'locked' && <Text style={styles.nodeNumber}>{bnNumber(i + 1)}</Text>}
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.lessonTitle, state === 'locked' && styles.muted]}>
                    পাঠ {bnNumber(i + 1)} · {bnNumber(lesson.words.length)}টি শব্দ
                  </Text>
                  <Text style={[styles.lessonWords, state === 'locked' && styles.muted]} numberOfLines={1}>
                    {lesson.words.slice(0, 3).map((ref) => WORDS[ref].ar).join('  ')}
                  </Text>
                </View>
                {state === 'next' && <Text style={styles.start}>শুরু</Text>}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const NODE = 48;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.nur[50] },
  content: { paddingHorizontal: 20, paddingTop: STATUS_BAR_OFFSET, paddingBottom: 32 },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  title: { fontSize: 24, lineHeight: 36, fontFamily: fonts.bengaliBold, color: colors.midnight[800] },
  subtitle: { fontSize: 15, lineHeight: 23, fontFamily: fonts.bengali, color: colors.midnight[400] },
  overall: { marginTop: 14, marginBottom: 18, gap: 6 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.nur[200], overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: colors.sakina[500] },
  overallText: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengaliMedium, color: colors.midnight[400] },
  review: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.nur[200],
    marginBottom: 14,
  },
  reviewTitle: { fontSize: 18, lineHeight: 28, fontFamily: fonts.bengaliBold, color: colors.nur[800] },
  reviewBody: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengali, color: colors.nur[700] },
  unit: { backgroundColor: colors.white, borderRadius: 22, marginBottom: 12, borderWidth: 2, borderColor: colors.white },
  unitCurrent: { borderColor: colors.sakina[300] },
  unitHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  unitName: { fontSize: 18, lineHeight: 28, fontFamily: fonts.bengaliBold, color: colors.midnight[700] },
  unitHook: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengali, color: colors.midnight[400] },
  unitComplete: { fontFamily: fonts.bengaliMedium, color: colors.sakina[600] },
  unitArabic: { fontSize: 22, lineHeight: 42, fontFamily: fonts.arabicBold, color: colors.nur[600] },
  path: { paddingHorizontal: 16, paddingBottom: 10 },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80 },
  line: {
    position: 'absolute',
    left: NODE / 2 - 2,
    top: '50%',
    height: '100%',
    width: 4,
    backgroundColor: colors.nur[200],
  },
  lineDone: { backgroundColor: colors.sakina[300] },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nur[200],
  },
  nodeDone: { backgroundColor: colors.sakina[500] },
  nodeNext: { backgroundColor: colors.sakina[700], borderWidth: 3, borderColor: colors.nur[300] },
  nodeNumber: { fontSize: 18, lineHeight: 28, fontFamily: fonts.bengaliBold, color: colors.nur[700] },
  lessonTitle: { fontSize: 15, lineHeight: 23, fontFamily: fonts.bengaliBold, color: colors.midnight[700] },
  lessonWords: { fontSize: 20, lineHeight: 38, fontFamily: fonts.arabic, color: colors.midnight[600], textAlign: 'left' },
  muted: { color: colors.midnight[400] },
  start: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: fonts.bengaliBold,
    color: colors.white,
    backgroundColor: colors.sakina[700],
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
});
