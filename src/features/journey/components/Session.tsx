// Walks the learner through a list of steps: new words, questions and whole ayahs.
// A wrong answer is never punished; the question simply comes back a little later.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FadeInView } from '@/src/shared/components/FadeInView';
import { colors, fonts, STATUS_BAR_OFFSET } from '@/src/shared/lib/theme';
import { bnNumber } from '@/src/shared/lib/bengali';
import { AYAHS, WORDS } from '../lib/journey';
import { ayahOf, type AskStep, type Step } from '../lib/questions';
import { usePlayWords } from '../hooks/usePlayWords';
import { AyahWords } from './AyahWords';

const RETRY_AFTER_STEPS = 3;
const DOUBLE_TAP_MS = 400;

interface SessionProps {
  steps: Step[];
  onClose: () => void;
  onFinish: (missed: ReadonlySet<string>) => void;
}

export function Session({ steps: initialSteps, onClose, onFinish }: SessionProps) {
  const [steps, setSteps] = useState(initialSteps);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<ReadonlySet<string>>(new Set());
  const finished = useRef(false);
  const shownAt = useRef(Date.now());
  const play = usePlayWords();
  const step = steps[index];

  useEffect(() => {
    if (step.kind === 'teach') play(WORDS[step.ref].refs);
  }, [step, play]);

  const pick = useCallback((option: string) => {
    if (picked || step.kind !== 'ask') return;
    setPicked(option);
    play(WORDS[step.ref].refs);
    if (option === step.ref) return;

    setMissed((prev) => new Set(prev).add(step.ref));
    setSteps((prev) => {
      const firstAyah = prev.findIndex((s) => s.kind === 'ayah');
      const end = firstAyah === -1 ? prev.length : firstAyah;
      const at = Math.min(index + 1 + RETRY_AFTER_STEPS, end);
      return [...prev.slice(0, at), step, ...prev.slice(at)];
    });
  }, [picked, step, play, index]);

  const next = useCallback(() => {
    if (Date.now() - shownAt.current < DOUBLE_TAP_MS) return; // would skip a card unseen
    if (index + 1 < steps.length) {
      setPicked(null);
      setIndex(index + 1);
      shownAt.current = Date.now();
    } else if (!finished.current) {
      finished.current = true; // a double tap must not count twice
      onFinish(missed);
    }
  }, [index, steps.length, onFinish, missed]);

  const waiting = step.kind === 'ask' && !picked;
  const isRight = step.kind === 'ask' && picked === step.ref;

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="বন্ধ করুন">
          <Ionicons name="close" size={26} color={colors.midnight[400]} />
        </Pressable>
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${((index + (picked ? 1 : 0)) / steps.length) * 100}%` }]} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <FadeInView key={index} slideUp>
          {step.kind === 'teach' && <Teach wordRef={step.ref} play={play} />}
          {step.kind === 'ask' && <Ask step={step} picked={picked} onPick={pick} />}
          {step.kind === 'ayah' && <WholeAyah ayah={step.ayah} play={play} />}
        </FadeInView>
      </ScrollView>

      <View style={[styles.footer, picked !== null && (isRight ? styles.footerRight : styles.footerWrong)]}>
        <View style={styles.footerInner}>
          {step.kind === 'ask' && picked && (
            <View style={styles.feedback} accessibilityLiveRegion="polite">
              <Ionicons
                name={isRight ? 'checkmark-circle' : 'bulb'}
                size={28}
                color={isRight ? colors.sakina[600] : colors.nur[600]}
              />
              <View style={styles.flex}>
                <Text style={[styles.feedbackTitle, !isRight && styles.feedbackTitleWrong]}>
                  {isRight ? 'মাশাআল্লাহ, ঠিক হয়েছে!' : 'সঠিক উত্তরটি দেখে নিন'}
                </Text>
                {!isRight && <Text style={styles.feedbackBody}>প্রশ্নটি একটু পরে আবার আসবে</Text>}
              </View>
            </View>
          )}
          <Pressable
            style={({ pressed }) => [
              styles.nextBtn,
              waiting && styles.nextBtnWaiting,
              picked !== null && !isRight && styles.nextBtnWrong,
              pressed && styles.pressed,
            ]}
            onPress={next}
            disabled={waiting}
            accessibilityRole="button"
          >
            <Text style={[styles.nextText, waiting && styles.nextTextWaiting]}>
              {waiting ? 'উত্তর বেছে নিন' : 'পরবর্তী'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

type Play = (refs: readonly string[]) => void;

function Teach({ wordRef, play }: { wordRef: string; play: Play }) {
  const word = WORDS[wordRef];
  return (
    <View>
      <Text style={styles.label}>নতুন শব্দ</Text>
      <View style={styles.card}>
        <Text style={styles.bigArabic}>{word.ar}</Text>
        <Text style={styles.bigMeaning}>{word.bn}</Text>
        <ListenButton onPress={() => play(word.refs)} />
      </View>
      <Text style={styles.hint}>আয়াতে শব্দটি যেখানে আছে</Text>
      <AyahWords ayah={ayahOf(wordRef)} highlight={wordRef} />
    </View>
  );
}

function Ask({ step, picked, onPick }: { step: AskStep; picked: string | null; onPick: (ref: string) => void }) {
  const fromArabic = step.show === 'ar';
  return (
    <View>
      <Text style={styles.label}>{fromArabic ? 'শব্দটির অর্থ কী?' : 'কোন শব্দটির অর্থ এটি?'}</Text>
      <View style={styles.card}>
        <Text style={fromArabic ? styles.bigArabic : styles.bigMeaning}>
          {fromArabic ? WORDS[step.ref].ar : WORDS[step.ref].bn}
        </Text>
      </View>
      <View style={styles.options}>
        {step.options.map((option) => {
          const isRight = picked !== null && option === step.ref;
          const isWrongPick = option === picked && option !== step.ref;
          return (
            <Pressable
              key={option}
              style={({ pressed }) => [
                styles.option,
                pressed && styles.optionPressed,
                isRight && styles.optionRight,
                isWrongPick && styles.optionWrong,
                picked !== null && !isRight && !isWrongPick && styles.optionFaded,
              ]}
              onPress={() => onPick(option)}
              disabled={picked !== null}
              accessibilityRole="button"
            >
              <Text style={fromArabic ? styles.optionBengali : styles.optionArabic}>
                {fromArabic ? WORDS[option].bn : WORDS[option].ar}
              </Text>
              {isRight && <Ionicons name="checkmark-circle" size={22} color={colors.sakina[600]} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function WholeAyah({ ayah, play }: { ayah: string; play: Play }) {
  const { words, bn } = AYAHS[ayah];
  return (
    <View>
      <Text style={styles.label}>এবার পুরো আয়াত — {bnNumber(Number(ayah.split(':')[1]))}</Text>
      <View style={styles.card}>
        <AyahWords ayah={ayah} showMeanings onWordPress={(ref) => play(WORDS[ref].refs)} />
        <ListenButton onPress={() => play(words.flatMap((ref) => WORDS[ref].refs))} />
      </View>
      <Text style={styles.translation}>{bn}</Text>
    </View>
  );
}

function ListenButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.listen} onPress={onPress} accessibilityRole="button">
      <Ionicons name="volume-medium-outline" size={20} color={colors.sakina[700]} />
      <Text style={styles.listenText}>শুনুন</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.nur[50] },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: STATUS_BAR_OFFSET,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.nur[200], overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 5, backgroundColor: colors.sakina[500] },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  label: {
    fontSize: 18,
    lineHeight: 28,
    fontFamily: fonts.bengaliBold,
    color: colors.midnight[700],
    marginBottom: 12,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  bigArabic: {
    fontSize: 48,
    lineHeight: 92,
    fontFamily: fonts.arabicBold,
    color: colors.midnight[800],
    textAlign: 'center',
  },
  bigMeaning: {
    fontSize: 24,
    lineHeight: 36,
    fontFamily: fonts.bengaliBold,
    color: colors.sakina[700],
    textAlign: 'center',
  },
  hint: {
    fontSize: 14,
    fontFamily: fonts.bengali,
    color: colors.midnight[400],
    textAlign: 'center',
    marginBottom: 8,
  },
  translation: {
    fontSize: 17,
    lineHeight: 28,
    fontFamily: fonts.bengali,
    color: colors.midnight[600],
    textAlign: 'center',
  },
  listen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.sakina[100],
  },
  listenText: { fontSize: 15, fontFamily: fonts.bengaliMedium, color: colors.sakina[700] },
  options: { gap: 10 },
  option: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.nur[200],
    backgroundColor: colors.white,
  },
  optionPressed: { backgroundColor: colors.nur[100] },
  optionFaded: { opacity: 0.5 },
  optionRight: { borderColor: colors.sakina[500], backgroundColor: colors.sakina[100] },
  optionWrong: { borderColor: colors.nur[400], backgroundColor: colors.nur[100] },
  optionBengali: { flex: 1, fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliMedium, color: colors.midnight[700] },
  optionArabic: { flex: 1, fontSize: 26, lineHeight: 48, fontFamily: fonts.arabic, color: colors.midnight[800], textAlign: 'left' },
  footer: { padding: 20, paddingTop: 14 },
  footerRight: { backgroundColor: colors.sakina[100] },
  footerWrong: { backgroundColor: colors.nur[200] },
  footerInner: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  feedbackTitle: { fontSize: 18, lineHeight: 28, fontFamily: fonts.bengaliBold, color: colors.sakina[800] },
  feedbackTitleWrong: { color: colors.nur[800] },
  feedbackBody: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengali, color: colors.nur[700] },
  nextBtn: { backgroundColor: colors.sakina[600], borderRadius: 16, paddingVertical: 15, alignItems: 'center' },
  nextBtnWaiting: { backgroundColor: colors.nur[200] },
  nextBtnWrong: { backgroundColor: colors.nur[700] },
  nextTextWaiting: { color: colors.nur[700] },
  nextText: { fontSize: 17, fontFamily: fonts.bengaliBold, color: colors.white },
});
