// Ayahs for a mood, one at a time: what it says to you first, then the ayah itself.

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { EMOTIONS, type Emotion } from '@/src/features/discovery/constants/emotion-verses';
import { useMoodAyahs } from '@/src/features/discovery/hooks/useMoodAyahs';
import { useAudioPlayer } from '@/src/features/reader/hooks/useAudioPlayer';
import { useBookmarks } from '@/src/features/reader/hooks/useBookmarks';
import { useShareAyah } from '@/src/features/share/useShareAyah';
import { FadeInView } from '@/src/shared/components/FadeInView';
import { bnNumber, surahName } from '@/src/shared/lib/bengali';
import { colors, fonts, STATUS_BAR_OFFSET } from '@/src/shared/lib/theme';
import type { Ayah } from '@/src/types/quran';

const NO_AYAHS: Ayah[] = []; // only single ayahs are played here

export function generateStaticParams() {
  return EMOTIONS.map(({ id }) => ({ id }));
}

export default function MoodRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mood = EMOTIONS.find((m) => m.id === id);
  if (!mood) return <Redirect href="/discovery" />;
  return <MoodScreen key={mood.id} mood={mood} />;
}

function MoodScreen({ mood }: { mood: Emotion }) {
  const router = useRouter();
  const { ayahs, failed, markSeen } = useMoodAyahs(mood);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const audio = useAudioPlayer(NO_AYAHS);
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const { label: shareLabel, share } = useShareAyah();
  const current = ayahs?.[index];

  useEffect(() => {
    if (current) markSeen(current.ayah);
  }, [current, markSeen]);

  const showNext = () => {
    if (!ayahs) return;
    audio.stop();
    setIndex((index + 1) % ayahs.length);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const listen = (ayah: Ayah) => {
    if (audio.playbackState === 'loading') return;
    if (audio.playbackState === 'idle') audio.playAyah(ayah);
    else audio.togglePause();
  };

  const openInSurah = (ayah: Ayah) => {
    audio.stop();
    router.navigate({
      pathname: '/reader',
      params: { surahId: String(ayah.surah_id), ayahId: String(ayah.id), at: String(Date.now()) },
    });
  };

  const saved = !!current && isBookmarked(current.ayah.id);
  const playing = audio.playbackState === 'playing';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.dismissTo('/discovery')}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="ফিরে যান"
        >
          <Ionicons name="arrow-back" size={22} color={colors.midnight[600]} />
        </Pressable>
        <View style={styles.mood}>
          <Ionicons name={mood.icon as keyof typeof Ionicons.glyphMap} size={20} color={mood.color} />
          <Text style={styles.moodText}>{mood.labelBn}</Text>
        </View>
        <View style={styles.headerEnd} />
      </View>

      {!current ? (
        <View style={styles.center}>
          {failed
            ? <Text style={styles.translation}>আয়াত লোড করা যায়নি। আবার চেষ্টা করুন।</Text>
            : <ActivityIndicator color={colors.sakina[600]} />}
        </View>
      ) : (
        <>
          <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <FadeInView key={current.ayah.id}>
              <Text style={styles.message}>{current.message}</Text>
              <Text style={styles.reference}>
                সূরা {surahName(current.ayah.surah_id)}, আয়াত {bnNumber(current.ayah.verse_number)} থেকে
              </Text>
              {current.note && <Text style={styles.note}>{current.note}</Text>}

              <View style={styles.card}>
                <Text style={styles.arabic}>{current.ayah.text_uthmani}</Text>
                <View style={styles.divider} />
                <Text style={styles.translation}>{current.ayah.text_bengali}</Text>
              </View>

              <View style={styles.actions}>
                <Action
                  icon={playing ? 'pause' : 'volume-medium-outline'}
                  label={audio.playbackState === 'loading' ? 'আসছে…' : playing ? 'থামান' : 'শুনুন'}
                  onPress={() => listen(current.ayah)}
                />
                <Action
                  icon={saved ? 'heart' : 'heart-outline'}
                  label={saved ? 'প্রিয়তে আছে' : 'প্রিয়'}
                  onPress={() => toggleBookmark(current.ayah.id)}
                />
                <Action icon="book-outline" label="সূরায়" onPress={() => openInSurah(current.ayah)} />
                <Action icon="share-social-outline" label={shareLabel} onPress={() => share(current.ayah)} />
              </View>
            </FadeInView>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={showNext}
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>আরেকটি আয়াত</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

interface ActionProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}

function Action({ icon, label, onPress }: ActionProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={colors.sakina[700]} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', backgroundColor: colors.nur[50] },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: STATUS_BAR_OFFSET,
    paddingBottom: 8,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nur[100],
  },
  mood: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  moodText: { fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliBold, color: colors.midnight[700] },
  headerEnd: { width: 44 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  message: { fontSize: 25, lineHeight: 40, fontFamily: fonts.bengaliBold, color: colors.sakina[800], textAlign: 'center' },
  reference: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: fonts.bengali,
    color: colors.midnight[400],
    textAlign: 'center',
    marginTop: 6,
  },
  note: {
    fontSize: 16,
    lineHeight: 26,
    fontFamily: fonts.bengali,
    color: colors.nur[700],
    textAlign: 'center',
    marginTop: 10,
  },
  card: { marginTop: 20, backgroundColor: colors.white, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 22 },
  arabic: { fontSize: 28, lineHeight: 60, fontFamily: fonts.arabic, color: colors.midnight[800], textAlign: 'center', writingDirection: 'rtl' },
  divider: { height: 1, backgroundColor: colors.nur[100], marginVertical: 16 },
  translation: { fontSize: 17, lineHeight: 30, fontFamily: fonts.bengali, color: colors.midnight[600] },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: colors.sakina[50],
  },
  actionText: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengaliMedium, color: colors.sakina[700], textAlign: 'center' },
  pressed: { opacity: 0.7 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  button: { backgroundColor: colors.sakina[700], borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  buttonText: { fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliBold, color: colors.white },
});
