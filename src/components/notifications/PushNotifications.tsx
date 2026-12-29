// Port of live-repo shared/Information/PushNotification.tsx and the FCM part of
// JumboAuthProvider: once the user is signed in, send the device's push token to the backend
// (POST /update-authTokenMetadata, as web does), and show a message that arrives while the app is
// open as "title: body" in a snackbar for 5 seconds. Does nothing where push is unavailable
// (Expo Go, builds without Firebase; see src/lib/notifications/pushNotifications.ts).

import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authApi } from '../../api/auth/services';
import { useAuth } from '../../auth/AuthProvider';
import {
  getPushToken,
  onForegroundPush,
  onPushTokenRefresh,
  pushAvailable,
} from '../../lib/notifications/pushNotifications';

export default function PushNotifications() {
  const { status, authUser } = useAuth();
  const userId = authUser?.user?.id;
  const signedIn = status === 'signedIn' && userId !== undefined;
  const [message, setMessage] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  // ---------- token: web sends it after each sign-in ----------
  useEffect(() => {
    if (!signedIn || !pushAvailable()) return;
    let active = true;
    // Web ignores a failed upload; push stays optional.
    const send = (token: string) =>
      authApi.updateAuthTokenMetadata({ fcm_token: token }).catch(() => undefined);

    void getPushToken().then((token) => {
      if (active && token) void send(token);
    });
    const unsubscribe = onPushTokenRefresh((token) => {
      if (active) void send(token);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [signedIn, userId]);

  // ---------- messages while the app is open ----------
  useEffect(() => {
    if (!signedIn) return;
    return onForegroundPush((push) => {
      // Web: `${payload?.notification?.title}: ${payload?.notification?.body}`.
      setMessage(`${push?.notification?.title}: ${push?.notification?.body}`);
    });
  }, [signedIn]);

  return (
    // Web anchors it top right; mobile shows it at the top, below the status bar.
    <Snackbar
      visible={message !== null}
      onDismiss={() => setMessage(null)}
      duration={5000}
      wrapperStyle={[styles.top, { top: insets.top }]}
    >
      {message}
    </Snackbar>
  );
}

const styles = StyleSheet.create({
  top: { bottom: undefined },
});
