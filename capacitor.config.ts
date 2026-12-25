import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.emeraldplayer.music',
  appName: 'Emerald Player',
  webDir: 'dist',
  backgroundColor: '#020504',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#020504',
    allowMixedContent: false,
  },
};

export default config;
