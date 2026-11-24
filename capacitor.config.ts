import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor wraps the Vite build in a native Android shell.
 *
 * `webDir` must stay `dist`, and vite.config.ts must keep `base: './'` - the app
 * is loaded from the device's file system, not from a web server, so absolute
 * asset paths would 404.
 *
 * Change `appId` before publishing anything: it is the permanent identity of the
 * app on the Play Store.
 */
const config: CapacitorConfig = {
  appId: 'com.playroom.charlie',
  appName: "Charlie's Playroom",
  webDir: 'dist',
  backgroundColor: '#f1ece1',
  android: {
    backgroundColor: '#f1ece1',
    // Flip to true to inspect the app with chrome://inspect on a device.
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      launchAutoHide: true,
      backgroundColor: '#f1ece1',
      // No spinner: a spinner that lingers is confusing and looks like an error.
      showSpinner: false,
      androidScaleType: 'CenterInside',
      fadeOut: true,
    },
  },
}

export default config
