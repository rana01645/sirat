import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { useLoadCustomFonts } from '@/src/shared/hooks/useLoadCustomFonts';
import { DatabaseProvider } from '@/src/shared/providers/DatabaseProvider';
import { colors } from '@/src/shared/lib/theme';

const THEME = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.nur[50] } };

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [systemLoaded, systemError] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });
  const { loaded: customLoaded, error: customError } = useLoadCustomFonts();

  const loaded = systemLoaded && customLoaded;
  const error = systemError ?? customError;

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  return (
    <DatabaseProvider>
      <ThemeProvider value={THEME}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="lesson/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="mood/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="family" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        </Stack>
      </ThemeProvider>
    </DatabaseProvider>
  );
}
