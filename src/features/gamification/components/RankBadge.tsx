// src/features/gamification/components/RankBadge.tsx
// Displays current rank with progress bar to next rank.

import React, { useState } from 'react';
import { View, Text, StyleSheet, type LayoutChangeEvent } from 'react-native';
import { bnNumber } from '@/src/shared/lib/bengali';
import { colors, fonts } from '@/src/shared/lib/theme';
import type { Rank } from '@/src/features/gamification/constants/ranks';

interface RankBadgeProps {
  currentRank: Rank;
  nextRank: Rank | null;
  progress: number; // 0-1
}

export function RankBadge({ currentRank, nextRank, progress }: RankBadgeProps) {
  const [barWidth, setBarWidth] = useState(0);

  return (
    <View style={styles.container}>
      {/* Rank title row */}
      <View style={styles.titleRow}>
        <Text style={styles.rankArabic}>{currentRank.titleArabic}</Text>
        <Text style={styles.rankBengali}>{currentRank.titleBengali}</Text>
      </View>

      {/* Progress to next rank */}
      {nextRank && (
        <View style={styles.progressSection}>
          <View
            style={styles.progressBar}
            onLayout={(e: LayoutChangeEvent) => setBarWidth(e.nativeEvent.layout.width)}
          >
            <View style={[styles.progressFill, { width: barWidth * progress }]} />
          </View>
          <Text style={styles.progressLabel}>
            পরবর্তী: {nextRank.titleBengali} ({bnNumber(nextRank.minCoins)} কয়েন)
          </Text>
        </View>
      )}

      {!nextRank && (
        <Text style={styles.maxRankLabel}>সর্বোচ্চ পদমর্যাদা অর্জিত!</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: colors.midnight[200],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  rankArabic: {
    fontSize: 22,
    fontFamily: fonts.arabic,
    color: colors.sakina[700],
  },
  rankBengali: {
    fontSize: 16,
    fontFamily: fonts.bengaliBold,
    color: colors.midnight[700],
  },
  progressSection: {
    gap: 6,
  },
  progressBar: {
    height: 8,
    backgroundColor: colors.nur[100],
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.sakina[500],
    borderRadius: 4,
  },
  progressLabel: {
    fontSize: 14,
    fontFamily: fonts.bengali,
    color: colors.midnight[400],
  },
  maxRankLabel: {
    fontSize: 14,
    fontFamily: fonts.bengaliBold,
    color: colors.sakina[600],
    textAlign: 'center',
  },
});
