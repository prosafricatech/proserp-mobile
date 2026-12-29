import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './RootNavigator';

// Lets code rendered through a react-native-paper Portal (PaperProvider sits outside the
// NavigationContainer, so portal content has no navigation context) still navigate.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
