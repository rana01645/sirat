// The app's lantern (fanous). Its light grows with `level`, from 1 to 10.

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@/src/shared/lib/theme';

interface LanternProps {
  size?: number;
  level?: number;
}

export function Lantern({ size = 88, level = 1 }: LanternProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const strength = Math.min(Math.max(level, 1), 10) / 10;

  useEffect(() => {
    const step = (toValue: number) =>
      Animated.timing(pulse, { toValue, duration: 2200, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const glow = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35 + strength * 0.4, 0.55 + strength * 0.45] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.04] }) }],
  };

  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants" aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, glow]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="lantern-glow" cx="50" cy="56" r="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFC861" stopOpacity="0.9" />
              <Stop offset="0.5" stopColor="#FFDD9B" stopOpacity="0.45" />
              <Stop offset="1" stopColor="#FFE4BD" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="56" r="50" fill="url(#lantern-glow)" />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* ring, dome, glass, base */}
        <Circle cx="50" cy="12" r="5" fill="none" stroke={colors.nur[600]} strokeWidth="3" />
        <Path d="M34 36 C34 26 46 26 50 17 C54 26 66 26 66 36 Z" fill={colors.nur[600]} />
        <Rect x="31" y="35" width="38" height="5" rx="2.5" fill={colors.nur[700]} />
        <Path d="M34 40 H66 L71 58 L64 78 H36 L29 58 Z" fill="#FFE9BE" stroke={colors.nur[600]} strokeWidth="3" strokeLinejoin="round" />
        <Path d="M43 41 L40 58 L44 77 M57 41 L60 58 L56 77" fill="none" stroke={colors.nur[400]} strokeWidth="1.6" />
        <Path d="M50 47 C56 55 57 59 57 63 A7 7 0 0 1 43 63 C43 59 45 55 50 47 Z" fill="#F0982F" />
        <Path d="M50 56 C53 60 53.5 62 53.5 64 A3.5 3.5 0 0 1 46.5 64 C46.5 62 47 60 50 56 Z" fill="#FFF3C4" />
        <Rect x="33" y="77" width="34" height="5" rx="2.5" fill={colors.nur[700]} />
        <Rect x="38" y="82" width="24" height="6" rx="2" fill={colors.nur[600]} />
      </Svg>
    </View>
  );
}
