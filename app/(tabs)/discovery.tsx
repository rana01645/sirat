// Pick how you feel; /mood/[id] then shows ayahs for it.

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { EMOTIONS } from '@/src/features/discovery/constants/emotion-verses';
import { colors, fonts, STATUS_BAR_OFFSET } from '@/src/shared/lib/theme';

export default function DiscoveryScreen() {
  const router = useRouter();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Pressable
        onPress={() => router.navigate('/')}
        style={styles.back}
        accessibilityRole="button"
        accessibilityLabel="হোমে ফিরে যান"
      >
        <Ionicons name="arrow-back" size={22} color={colors.midnight[600]} />
      </Pressable>
      <Text style={styles.title}>আজ আপনার মন কেমন?</Text>
      <Text style={styles.subtitle}>যেটা কাছাকাছি মনে হয় বেছে নিন। কুরআন থেকে কিছু কথা শুনি।</Text>

      <View style={styles.grid}>
        {EMOTIONS.map((mood) => (
          <Pressable
            key={mood.id}
            onPress={() => router.push(`/mood/${mood.id}`)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={mood.labelBn}
          >
            <View style={[styles.icon, { backgroundColor: mood.color + '26' }]}>
              <Ionicons name={mood.icon as keyof typeof Ionicons.glyphMap} size={26} color={mood.color} />
            </View>
            <Text style={styles.label}>{mood.labelBn}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.nur[50] },
  content: { paddingHorizontal: 20, paddingTop: STATUS_BAR_OFFSET, paddingBottom: 24 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nur[100],
    marginBottom: 12,
  },
  title: { fontSize: 26, lineHeight: 40, fontFamily: fonts.bengaliBold, color: colors.midnight[800] },
  subtitle: { fontSize: 16, lineHeight: 26, fontFamily: fonts.bengali, color: colors.midnight[400], marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: 4,
    borderRadius: 20,
    backgroundColor: colors.white,
  },
  pressed: { opacity: 0.7 },
  icon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, lineHeight: 24, fontFamily: fonts.bengaliBold, color: colors.midnight[700], textAlign: 'center' },
});
