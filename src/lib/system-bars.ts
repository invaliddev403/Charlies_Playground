import { isNative } from './platform'

/**
 * The band behind the clock and the gesture pill.
 *
 * Android draws those bands, so CSS cannot reach them, and on a current Android the usual
 * `StatusBar.setBackgroundColor` call is ignored: from Android 15 the color belongs to the window,
 * and an app targeting 16 cannot set it at all. So the app has one small plugin of its own,
 * `RoomBars` (android/app/src/main/java/com/playroom/charlie/RoomBarsPlugin.java), which paints
 * the window behind both bars and chooses light or dark icons to match.
 */
interface RoomBarsPlugin {
  /** `color` is a plain `#rrggbb`; `lightIcons` asks for dark icons on a light band. */
  setStyle(options: { color: string; lightIcons: boolean }): Promise<void>
}

/**
 * Registered by name rather than shipped as an npm package: it exists only for this app, and a
 * browser has nothing to do, so the whole module is inert unless the app is running natively.
 *
 * The proxy is kept in a plain variable and never returned from an async function. A plugin proxy
 * answers *any* property with a callable, `then` included, so awaiting the object itself - which
 * returning it from an async function does - sends Android a call to a method called "then" and
 * fails with `"RoomBars.then()" is not implemented on android`.
 */
let plugin: RoomBarsPlugin | undefined

async function loadPlugin(): Promise<void> {
  if (plugin) return
  const { registerPlugin } = await import('@capacitor/core')
  plugin = registerPlugin<RoomBarsPlugin>('RoomBars')
}

/**
 * Turns the system bands down with the rest of the playroom. Silently does nothing if the plugin
 * is not in the build: the page is the playroom, and a band that stayed cream is a blemish rather
 * than a broken game.
 */
export async function setSystemBands(options: { color: string; lightIcons: boolean }): Promise<void> {
  if (!isNative) return
  try {
    await loadPlugin()
    await plugin?.setStyle(options)
  } catch {
    // No plugin in this build of the app: leave the theme's own bands alone.
  }
}
