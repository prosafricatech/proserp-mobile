import { registerRootComponent } from 'expo';

import App from './App';
import { registerBackgroundPushHandler } from './src/lib/notifications/pushNotifications';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
// Firebase needs its background message handler before the app renders (no-op without Firebase).
registerBackgroundPushHandler();

registerRootComponent(App);
