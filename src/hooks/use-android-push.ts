import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { modelName } from 'expo-device';
import type { NotificationResponse } from 'expo-notifications';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { getAuthTokens } from '@/services/api';
import { notificationService } from '@/services/notifications';

const subscriptionKey = 'hitdad_android_push_token';
const supported = Platform.OS === 'android' && !isRunningInExpoGo();
let stopRegistration: (() => void) | undefined;
let disconnecting: Promise<void> | undefined;

async function revokeDevice() {
  const token = await SecureStore.getItemAsync(subscriptionKey);
  if (!token) return;

  const notifications = await import('expo-notifications');
  notifications.clearLastNotificationResponse();
  void notifications.dismissAllNotificationsAsync().catch(() => undefined);
  await notifications.setAutoServerRegistrationEnabledAsync(false);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const removeFromBackend = getAuthTokens()
      ? notificationService.unregisterSubscription({ channel: 'EXPO', token }, controller.signal)
      : Promise.resolve();
    // Revoke the transport too, even if a registration POST raced logout or auth expired.
    const result = await Promise.allSettled([
      removeFromBackend,
      notifications.unregisterForNotificationsAsync(),
    ]);
    if (result.some((item) => item.status === 'rejected')) {
      Sentry.logger.warn('Android push cleanup incomplete');
    }
    if (result[1].status === 'fulfilled' && !controller.signal.aborted) {
      await SecureStore.deleteItemAsync(subscriptionKey);
    }
  } finally {
    clearTimeout(timeout);
  }
}

// Run before clearing the session so the server can identify the subscription owner.
export async function disconnectAndroidPush() {
  if (!supported) return;
  stopRegistration?.();
  if (!disconnecting) {
    disconnecting = revokeDevice()
      .catch(() => {
        Sentry.logger.warn('Android push unsubscribe failed');
      })
      .finally(() => {
        disconnecting = undefined;
      });
  }
  // Bound logout, but wait for native token deletion before registering a new account.
  await Promise.race([disconnecting, new Promise<void>((resolve) => setTimeout(resolve, 4000))]);
}

export function useAndroidPush(memberId: string | null, ready: boolean) {
  useEffect(() => {
    if (!supported || !ready) return;
    if (!memberId) {
      void disconnectAndroidPush();
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    let registered = false;
    let syncing = false;
    let lastResponseId: string | undefined;
    const listeners: { remove(): void }[] = [];

    function stop() {
      controller.abort();
      listeners.splice(0).forEach((listener) => listener.remove());
      if (stopRegistration === stop) stopRegistration = undefined;
    }
    stopRegistration = stop;

    async function start() {
      const notifications = await import('expo-notifications');
      if (signal.aborted) return;

      function openInbox(response: NotificationResponse | null) {
        if (!response || signal.aborted) return;
        const id = response.notification.request.identifier;
        if (id === lastResponseId) return;
        lastResponseId = id;
        notifications.clearLastNotificationResponse();
        router.navigate('/notifications');
      }

      listeners.push(notifications.addNotificationResponseReceivedListener(openInbox));
      openInbox(notifications.getLastNotificationResponse());

      await notifications.setNotificationChannelAsync('default', {
        name: 'Thông báo HitDad',
        importance: notifications.AndroidImportance.HIGH,
        sound: 'default',
      });
      if (signal.aborted) return;

      async function sync(askPermission: boolean) {
        if (syncing || signal.aborted) return;
        syncing = true;
        try {
          await disconnecting;
          if (signal.aborted) return;
          let permission = await notifications.getPermissionsAsync();
          if (askPermission && !permission.granted && permission.canAskAgain && !signal.aborted) {
            permission = await notifications.requestPermissionsAsync();
          }
          if (signal.aborted) return;
          if (!permission.granted) {
            registered = false;
            await revokeDevice();
            return;
          }
          if (registered) return;

          // Expo keeps this token mapped to the current native FCM token on rotation.
          const { data: token } = await notifications.getExpoPushTokenAsync({
            projectId: Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId,
          });
          if (signal.aborted) {
            if (!stopRegistration) await notifications.setAutoServerRegistrationEnabledAsync(false);
            return;
          }
          // Save before POST so a lost response still leaves enough information for DELETE.
          await SecureStore.setItemAsync(subscriptionKey, token);
          if (signal.aborted) return;
          await notificationService.registerSubscription(
            {
              channel: 'EXPO',
              platform: 'ANDROID_APK',
              deviceName: modelName ?? 'Android',
              appVersion: Constants.expoConfig?.version,
              token,
            },
            signal,
          );
          if (signal.aborted) return;
          registered = true;
          Sentry.logger.info('Android push registered');
        } catch {
          if (!signal.aborted) Sentry.logger.warn('Android push registration failed');
        } finally {
          syncing = false;
        }
      }

      listeners.push(
        AppState.addEventListener('change', (state) => {
          if (state === 'active') void sync(false);
        }),
      );
      await sync(true);
    }

    void start().catch(() => Sentry.logger.warn('Android push initialization failed'));
    return stop;
  }, [memberId, ready]);
}
