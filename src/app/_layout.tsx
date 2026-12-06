import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
} from '@expo-google-fonts/be-vietnam-pro';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ActivityIndicator, Platform, StyleSheet, useColorScheme, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

function RootNavigator() {
  const colorScheme = useColorScheme();
  const colors = useTheme();
  const reduceMotion = useReducedMotion();
  const { isAuthenticated, isClubMember, isAdmin, isHydrating } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
  });

  const fontsReady = fontsLoaded || Boolean(fontError) || Platform.OS === 'web';

  if (!fontsReady || isHydrating) {
    if (Platform.OS !== 'web') {
      return null;
    }
    return (
      <View style={[styles.webLoading, { backgroundColor: colors.canvas }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack
        screenOptions={{ headerShown: false, animation: reduceMotion ? 'fade' : 'default' }}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="matches/[id]" />
        <Stack.Protected guard={!isAuthenticated} redirectTo="/">
          <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={isClubMember} redirectTo="/">
          <Stack.Screen name="notifications" />
          <Stack.Screen name="matches/payment" />
        </Stack.Protected>
        <Stack.Protected guard={isAdmin} redirectTo="/">
          <Stack.Screen name="matches/create" options={{ presentation: 'fullScreenModal' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  webLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
