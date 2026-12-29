import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

// React Query's onlineManager follows the browser's online events, which React Native does not
// have, so until now it always said "online". NetInfo tells it about the device connection:
// - queries pause while offline and resume on their own when the connection returns;
// - the outbox sends saved records as soon as it is back (see outbox/runner.ts).
//
// Only `isConnected` is used. `isInternetReachable` pings a Google URL, and a network that
// blocks it would pause every query in the app; a Wi-Fi without internet instead fails requests
// the way it always has.
let listening = false;

/** Call once at start-up (App.tsx). */
export function startConnectivityTracking() {
  if (listening) return;
  listening = true;
  onlineManager.setEventListener((setOnline) =>
    // `isConnected` is null while NetInfo does not know yet: treat that as online.
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false))
  );
}

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const isOnline = () => onlineManager.isOnline();

/** True while the device has a network connection. */
export function useIsOnline() {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}
