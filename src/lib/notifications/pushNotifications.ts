// Push notifications through Firebase Cloud Messaging, the service the web app and the backend
// use (live-repo app/helpers/init-firebase.ts and JumboAuthProvider's getFCMToken). Mobile uses
// React Native Firebase so Android and iOS both get an FCM token (user decision, 2026-12-29).
//
// Firebase is native code: Expo Go does not have it, and a build made without the Firebase files
// (see app.config.ts) has no default Firebase app. Every function here then does nothing, so the
// rest of the app runs as before.

import Constants, { ExecutionEnvironment } from 'expo-constants';
import { PermissionsAndroid, Platform } from 'react-native';
import type { Messaging } from '@react-native-firebase/messaging';

type MessagingModule = typeof import('@react-native-firebase/messaging');

export type PushMessage = Parameters<Parameters<MessagingModule['onMessage']>[1]>[0];

let cached: { module: MessagingModule; messaging: Messaging } | null | undefined;

// The messaging module and instance, or null when Firebase is not in this build.
function firebaseMessaging() {
  if (cached !== undefined) return cached;
  cached = null;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return cached;
  try {
    // Required lazily: importing it where the native module is missing throws.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('@react-native-firebase/messaging') as MessagingModule;
    const { getApp } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    getApp(); // Throws when the build has no Firebase configuration.
    cached = { module, messaging: module.getMessaging() };
  } catch {
    cached = null;
  }
  return cached;
}

/** True when this build can receive push notifications. */
export const pushAvailable = () => firebaseMessaging() !== null;

// Web: Notification.requestPermission(). Android 13+ asks for POST_NOTIFICATIONS; iOS asks
// through Firebase (Android before 13 needs no permission).
async function requestPermission(): Promise<boolean> {
  const firebase = firebaseMessaging();
  if (!firebase) return false;
  if (Platform.OS === 'android') {
    if (Number(Platform.Version) < 33) return true;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  const status = await firebase.module.requestPermission(firebase.messaging);
  return (
    status === firebase.module.AuthorizationStatus.AUTHORIZED ||
    status === firebase.module.AuthorizationStatus.PROVISIONAL
  );
}

/**
 * Web getFCMToken: asks for permission, then returns the device's FCM token (null when push is
 * unavailable or the user declined).
 */
export async function getPushToken(): Promise<string | null> {
  const firebase = firebaseMessaging();
  if (!firebase) return null;
  try {
    if (!(await requestPermission())) return null;
    return (await firebase.module.getToken(firebase.messaging)) || null;
  } catch {
    // Web logs the error and carries on; push is optional.
    return null;
  }
}

/** Mobile: FCM can replace a token at any time; the new one must reach the backend too. */
export function onPushTokenRefresh(listener: (token: string) => void) {
  const firebase = firebaseMessaging();
  if (!firebase) return () => {};
  return firebase.module.onTokenRefresh(firebase.messaging, listener);
}

/** Web onMessageListener: messages that arrive while the app is open. */
export function onForegroundPush(listener: (message: PushMessage) => void) {
  const firebase = firebaseMessaging();
  if (!firebase) return () => {};
  return firebase.module.onMessage(firebase.messaging, listener);
}

/**
 * Messages that arrive while the app is in the background or closed. The system shows their
 * notification itself (web's service worker does the same), so there is nothing to do; React
 * Native Firebase only needs a handler registered at startup (index.ts).
 */
export function registerBackgroundPushHandler() {
  const firebase = firebaseMessaging();
  if (!firebase) return;
  firebase.module.setBackgroundMessageHandler(firebase.messaging, async () => {});
}
