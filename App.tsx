import { NavigationContainer } from '@react-navigation/native';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { LogBox, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Portal } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthProvider';
import PushNotifications from './src/components/notifications/PushNotifications';
import OfflineSync from './src/components/offline/OfflineSync';
import { startConnectivityTracking } from './src/lib/offline/connectivity';
import { queryPersistOptions } from './src/lib/offline/queryPersistence';
import './src/offlineKinds';
import RootNavigator from './src/navigation/RootNavigator';
import { AppThemeProvider, useAppTheme } from './src/theme/ThemeProvider';
import { navigationRef } from './src/navigation/navigationRef';

// react-native-drawer-layout (behind @react-navigation/drawer) passes a dependency array to
// Reanimated's useAnimatedStyle; on native Reanimated ignores it and warns. Harmless and not
// ours to fix (it's library code), so silence exactly that message and nothing else.
LogBox.ignoreLogs(['[Reanimated] Dependencies should only be used on the web']);

// Queries pause while the device is offline and resume when it is back (Hatua 12).
startConnectivityTracking();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
    // Saves run at once, online or not, so a form without network shows "Cannot reach the
    // server" as before instead of waiting silently. Records that may wait for the network go
    // through the outbox (src/lib/offline/outbox), never through paused mutations.
    mutations: { networkMode: 'always' },
  },
});

const ThemedNavigation = () => {
  const { navigationTheme, isDark } = useAppTheme();
  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      {/* Paper's default Portal.Host lives in PaperProvider, above AuthProvider and the
          NavigationContainer, so modal content lost those contexts (useAuth() threw inside
          dialogs). Portals now mount here, inside both. */}
      <Portal.Host>
        <RootNavigator />
        <OfflineSync />
        <PushNotifications />
      </Portal.Host>
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </NavigationContainer>
  );
};

export default function App() {
  // NoirPro is the web app's font (live-repo @assets/fonts/noir-pro), converted from woff to ttf.
  const [fontsLoaded] = useFonts({
    // Paper's icon font; preloaded so icons never flash as empty boxes.
    ...MaterialCommunityIcons.font,
    'NoirPro-Regular': require('./assets/fonts/NoirPro-Regular.ttf'),
    'NoirPro-Medium': require('./assets/fonts/NoirPro-Medium.ttf'),
    'NoirPro-SemiBold': require('./assets/fonts/NoirPro-SemiBold.ttf'),
    'NoirPro-Bold': require('./assets/fonts/NoirPro-Bold.ttf'),
  });

  if (!fontsLoaded) return null;

  return (
    // The drawer's swipe gestures need react-native-gesture-handler's root view.
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        {/* Tracks the keyboard frame by frame so forms can keep the focused field visible. */}
        <KeyboardProvider>
          {/* Restores the reference data saved for offline forms before queries start. */}
          <PersistQueryClientProvider client={queryClient} persistOptions={queryPersistOptions}>
            <AppThemeProvider>
              <AuthProvider>
                <ThemedNavigation />
              </AuthProvider>
            </AppThemeProvider>
          </PersistQueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
