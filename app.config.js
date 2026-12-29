// Dynamic Expo config on top of app.json. It adds push notifications (React Native Firebase,
// the same FCM the web app and the backend use) only when the organization's Firebase files are
// present, so Expo Go and builds without Firebase keep working.
//
// Firebase files (from the company's Firebase project, the one web's NEXT_PUBLIC_FIREBASE_* keys
// point to):
// - Android: google-services.json, or the path in GOOGLE_SERVICES_JSON (an EAS file variable);
// - iOS: GoogleService-Info.plist, or the path in GOOGLE_SERVICES_PLIST.
// They need a development or store build (`eas build`); Expo Go has no Firebase native code.
/* global __dirname */
const fs = require('fs');
const path = require('path');

const fileIfPresent = (envPath, fallback) => {
  const file = envPath || fallback;
  return fs.existsSync(path.resolve(__dirname, file)) ? file : undefined;
};

module.exports = ({ config }) => {
  // EAS release builds (preview / production) must reach the backend over HTTPS; the app checks
  // this again at start (src/config/env.ts). Fails the build early instead of shipping it.
  const profile = process.env.EAS_BUILD_PROFILE;
  const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (profile && profile !== 'development' && !/^https:\/\//i.test(apiBaseUrl || '')) {
    throw new Error(`EXPO_PUBLIC_API_BASE_URL must be an https:// URL for the ${profile} build.`);
  }

  const androidFile = fileIfPresent(process.env.GOOGLE_SERVICES_JSON, './google-services.json');
  const iosFile = fileIfPresent(process.env.GOOGLE_SERVICES_PLIST, './GoogleService-Info.plist');
  const withFirebase = Boolean(androidFile || iosFile);

  return {
    ...config,
    android: {
      ...config.android,
      ...(androidFile ? { googleServicesFile: androidFile } : {}),
    },
    ios: {
      ...config.ios,
      ...(iosFile ? { googleServicesFile: iosFile } : {}),
    },
    plugins: [
      ...(config.plugins ?? []),
      ...(withFirebase
        ? [
            '@react-native-firebase/app',
            '@react-native-firebase/messaging',
            // React Native Firebase needs static frameworks on iOS.
            ['expo-build-properties', { ios: { useFrameworks: 'static' } }],
          ]
        : []),
    ],
  };
};
