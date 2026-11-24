import { Capacitor } from '@capacitor/core'

/**
 * The web app stays the source of truth. Anything device-specific is reached
 * through a small helper that falls back to the browser equivalent, so
 * `npm run dev` behaves the same as the APK apart from the features a browser
 * does not have.
 */

/** True inside the packaged Android app, false in a browser. */
export const isNative = Capacitor.isNativePlatform()
