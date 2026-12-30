// src/shared/components/SplashSeeder.tsx
// Peaceful loading screen shown while SQLite database is initializing.
// Dumb UI component — no business logic.

import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Lantern } from '@/src/shared/components/Lantern';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { FADE_CONFIG, NUR_PULSE_CONFIG } from '@/src/shared/lib/animations';
import { colors, fonts } from '@/src/shared/lib/theme';

export function SplashSeeder() {
  const opacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const glowScale = useSharedValue(0.95);

  useEffect(() => {
    // Gentle fade-in of the whole screen
    opacity.value = withTiming(1, FADE_CONFIG);

    // Text fades in slightly after
    const timeout = setTimeout(() => {
      textOpacity.value = withTiming(1, { duration: 800 });
    }, 400);

    // Soft breathing pulse on the glow
    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.08, { ...NUR_PULSE_CONFIG, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { ...NUR_PULSE_CONFIG, easing: Easing.inOut(Easing.ease) })
      ),
      -1, // infinite
      true
    );

    return () => clearTimeout(timeout);
  }, [opacity, textOpacity, glowScale]);

  const containerAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  const glowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
  }));

  return (
    <Animated.View style={[containerAnimStyle, styles.container]}>
      {/* Soft glowing circle — Nur metaphor */}
      <Animated.View style={[glowAnimStyle, styles.glowWrapper]}>
        <Lantern size={140} level={5} />
      </Animated.View>

      {/* Bengali primary text */}
      <Animated.View style={[textAnimStyle, styles.textContainer]}>
        <Text style={styles.titleText}>
          আপনার যাত্রা প্রস্তুত করা হচ্ছে...
        </Text>
        <Text style={styles.subtitleText}>
          প্রথমবার একটু সময় লাগতে পারে
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nur[50],
    paddingHorizontal: 32,
  },
  glowWrapper: {
    marginBottom: 32,
  },
  textContainer: {
    alignItems: 'center',
  },
  titleText: {
    fontSize: 20,
    fontFamily: fonts.bengaliBold,
    lineHeight: 32,
    color: colors.midnight[600],
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitleText: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: fonts.bengali,
    color: colors.midnight[400],
    textAlign: 'center',
  },
});
