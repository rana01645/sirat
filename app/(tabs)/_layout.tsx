import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { useGamificationHydration } from '@/src/features/gamification/hooks/useGamificationSync';
import { colors, fonts } from '@/src/shared/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: 'index', title: 'হোম', icon: 'home-outline', activeIcon: 'home' },
  { name: 'journey', title: 'যাত্রা', icon: 'footsteps-outline', activeIcon: 'footsteps' },
  { name: 'reader', title: 'কুরআন', icon: 'book-outline', activeIcon: 'book' },
  { name: 'vocabulary', title: 'শব্দ', icon: 'language-outline', activeIcon: 'language' },
  { name: 'profile', title: 'প্রোফাইল', icon: 'person-outline', activeIcon: 'person' },
];

export default function TabLayout() {
  useGamificationHydration();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.sakina[700],
        tabBarInactiveTintColor: colors.midnight[400],
        tabBarLabelStyle: { fontSize: 13, lineHeight: 20, fontFamily: fonts.bengaliMedium },
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          height: 64,
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: colors.nur[200],
          backgroundColor: colors.white,
        },
        // Keeps lines readable on tablets and computers
        sceneStyle: { width: '100%', maxWidth: 720, alignSelf: 'center', backgroundColor: colors.nur[50] },
      }}>
      {TABS.map(({ name, title, icon, activeIcon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? activeIcon : icon} size={24} color={color} />,
          }}
        />
      ))}
      {/* Opened from the home screen */}
      <Tabs.Screen name="discovery" options={{ title: 'মন ও আয়াত', href: null }} />
    </Tabs>
  );
}
