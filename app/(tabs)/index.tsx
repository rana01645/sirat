// Home: how the habit is going, and one clear next step. Everything else is below it.

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useGamificationStore } from '@/src/shared/stores/gamificationStore';
import { useDailyBite } from '@/src/features/gamification/hooks/useDailyBite';
import { StreakCard } from '@/src/features/gamification/components/StreakCard';
import { RankBadge } from '@/src/features/gamification/components/RankBadge';
import { JourneyCard } from '@/src/features/journey/components/JourneyCard';
import { bnNumber, surahName } from '@/src/shared/lib/bengali';
import { colors, fonts, STATUS_BAR_OFFSET } from '@/src/shared/lib/theme';

export default function HomeScreen() {
  const router = useRouter();
  const {
    ilmCoins, nurLevel, currentStreak, longestStreak,
    currentRank, nextRank, progressToNextRank, dailyProgress, dailyGoalAyahs,
  } = useGamificationStore();
  const { surah } = useDailyBite();

  const readingStatus = dailyProgress.ayahsRead >= dailyGoalAyahs
    ? `আজ ${bnNumber(dailyProgress.ayahsRead)}টি আয়াত পড়েছেন`
    : `আজ ${bnNumber(dailyProgress.ayahsRead)}/${bnNumber(dailyGoalAyahs)} আয়াত`;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>আসসালামু আলাইকুম</Text>
          <Text style={styles.subtitle}>প্রতিদিন একটু একটু করে কুরআন বুঝি</Text>
        </View>
        <View style={styles.coins} accessibilityLabel={`${bnNumber(ilmCoins)} ইলম কয়েন`}>
          <MaterialCommunityIcons name="star-circle" size={20} color={colors.nur[500]} />
          <Text style={styles.coinsText}>{bnNumber(ilmCoins)}</Text>
        </View>
      </View>

      <StreakCard
        streak={currentStreak}
        nurLevel={nurLevel}
        isNew={longestStreak === 0}
        doneToday={dailyProgress.goalCompleted}
      />
      <JourneyCard />

      <LinkRow
        icon="book-outline"
        title="কুরআন পড়ুন"
        body={surah ? `সূরা ${surahName(surah.id)} · ${readingStatus}` : readingStatus}
        onPress={() => router.push('/reader')}
      />
      <LinkRow
        icon="heart-circle-outline"
        title="আজ আপনার মন কেমন?"
        body="মনের অবস্থার সাথে মেলে এমন আয়াত"
        onPress={() => router.push('/discovery')}
      />

      <RankBadge currentRank={currentRank} nextRank={nextRank} progress={progressToNextRank} />
    </ScrollView>
  );
}

interface LinkRowProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  onPress: () => void;
}

function LinkRow({ icon, title, body, onPress }: LinkRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.linkIcon}>
        <Ionicons name={icon} size={24} color={colors.sakina[700]} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={styles.linkBody}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.midnight[300]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.nur[50] },
  content: { paddingHorizontal: 20, paddingTop: STATUS_BAR_OFFSET, paddingBottom: 24 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  title: { fontSize: 24, lineHeight: 36, fontFamily: fonts.bengaliBold, color: colors.midnight[800] },
  subtitle: { fontSize: 15, lineHeight: 23, fontFamily: fonts.bengali, color: colors.midnight[400] },
  coins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: colors.white,
  },
  coinsText: { fontSize: 16, lineHeight: 24, fontFamily: fonts.bengaliBold, color: colors.nur[700] },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.white,
    marginBottom: 12,
  },
  pressed: { opacity: 0.7 },
  linkIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sakina[50],
  },
  linkTitle: { fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliBold, color: colors.midnight[700] },
  linkBody: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengali, color: colors.midnight[400] },
});
