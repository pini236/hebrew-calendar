import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // The store identifier. It cannot be changed after the first upload to Google Play / App Store.
  appId: 'com.luachyehudi.app',
  appName: 'לוח עברי לועזי',
  webDir: 'dist-native',
  backgroundColor: '#17409B',
  android: {
    backgroundColor: '#17409B',
  },
  ios: {
    backgroundColor: '#17409B',
    contentInset: 'never',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_luachi',
      iconColor: '#17409B',
    },
  },
};

export default config;
