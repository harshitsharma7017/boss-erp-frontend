import type { CapacitorConfig } from '@capacitor/cli';

// The Android and iOS apps (docs/native-apps-plan.md). Built by `npm run build:native`, which bundles
// the web app with VITE_NATIVE=1 into dist-native. The app id cannot change after the first store release.
const config: CapacitorConfig = {
  appId: 'com.bossfitness.app',
  appName: 'BOSS Fitness',
  webDir: 'dist-native',
  android: { allowMixedContent: false },
  plugins: {
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
};

export default config;
