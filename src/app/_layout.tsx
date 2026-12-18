import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
} from '@expo-google-fonts/be-vietnam-pro';
import * as Sentry from '@sentry/react-native';
import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, StyleSheet, useColorScheme, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { useAndroidPush } from '@/hooks/use-android-push';

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
const sentryEnvironment = process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ?? (__DEV__ ? 'development' : 'production');

if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: sentryEnvironment,
    tracesSampleRate: sentryEnvironment === 'production' ? 0.1 : 1,
    enableAutoPerformanceTracing: false,
    tracePropagationTargets: [],
    enableLogs: true,
    logsOrigin: 'js',
    enableAutoConsoleLogs: false,
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    beforeSend: (event) => ({ ...event, request: undefined, user: undefined }),
  });
}

SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

function RootNavigator() {
  const colorScheme = useColorScheme();
  const reduceMotion = useReducedMotion();
  const { user, isAuthenticated, isClubMember, isAdmin, isHydrating } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
  });

  const fontsReady = fontsLoaded || Boolean(fontError) || Platform.OS === 'web';
  const ready = fontsReady && !isHydrating;
  useAndroidPush(isClubMember && user ? user.id : null, ready);

  useEffect(() => {
    if (ready && Platform.OS !== 'web') {
      SplashScreen.setOptions({ duration: reduceMotion ? 0 : 250, fade: !reduceMotion });
      SplashScreen.hide();
    }
  }, [ready, reduceMotion]);

  if (!ready) {
    if (Platform.OS !== 'web') {
      return null;
    }
    return (
      <View style={styles.webLoading}>
        <Image
          source={require('@/assets/images/hitdad-crest.png')}
          style={styles.webLogo}
          accessibilityLabel="Đang tải HitDad"
          contentFit="contain"
        />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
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

function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  webLoading: {
    flex: 1,
    backgroundColor: '#0B1F3A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  webLogo: {
    width: 144,
    height: 144,
  },
});
