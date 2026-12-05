import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.madrasah.sisfomts',
  appName: 'Sistem Informasi Madrasah',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
