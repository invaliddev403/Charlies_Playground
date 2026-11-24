import { useEffect, useRef } from 'react'
import { isNative } from '../lib/platform'
import { stopSpeaking } from '../lib/speech'

interface NativeBehaviorProps {
  /** True while the game menu is on screen. */
  isHome: boolean
  onHome: () => void
}

/**
 * Device behaviour a browser does not have, added only inside the app:
 *
 * - **Screen stays awake.** Nothing should dim and go to sleep in the middle of a
 *   round, because recovering from a locked phone is a whole other task.
 * - **Back leaves a game for the menu.** From the menu it minimises instead of
 *   quitting, which is what a child expects from a game.
 * - **Speech stops in the background.** No sentence finishing out loud after the
 *   app is put away.
 * - **Status bar matches the calm palette** so the top of the screen is not a hard
 *   black band.
 */
export function NativeBehavior({ isHome, onHome }: NativeBehaviorProps) {
  // Read through a ref so the listeners are registered once but always see the
  // current screen.
  const latest = useRef({ isHome, onHome })
  latest.current = { isHome, onHome }

  useEffect(() => {
    if (!isNative) return

    let stopped = false
    const handles: { remove: () => Promise<void> }[] = []

    void (async () => {
      const [keepAwakeModule, appModule, barModule] = await Promise.all([
        import('@capacitor-community/keep-awake'),
        import('@capacitor/app'),
        import('@capacitor/status-bar'),
      ])
      const { KeepAwake } = keepAwakeModule
      const { App } = appModule
      const { StatusBar, Style } = barModule

      if (stopped) {
        void KeepAwake.allowSleep().catch(() => undefined)
        return
      }

      void KeepAwake.keepAwake().catch(() => undefined)
      // Dark icons: the playroom background is light in both themes.
      void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined)
      void StatusBar.setBackgroundColor({ color: '#f1ece1' }).catch(() => undefined)

      handles.push(await App.addListener('backButton', () => {
        stopSpeaking()
        if (latest.current.isHome) void App.minimizeApp().catch(() => undefined)
        else latest.current.onHome()
      }))
      handles.push(await App.addListener('pause', stopSpeaking))

      if (stopped) for (const handle of handles) void handle.remove()
    })()

    return () => {
      stopped = true
      for (const handle of handles) void handle.remove()
      void import('@capacitor-community/keep-awake')
        .then(({ KeepAwake }) => KeepAwake.allowSleep())
        .catch(() => undefined)
    }
  }, [])

  return null
}
