import { isNative } from './platform'

/**
 * Vibration. For a small child a buzz tells them "that one counted" faster than
 * a sound does, and some children find vibration far more comfortable than sound
 * - which is why it has its own switch rather than riding along with audio.
 *
 * Everything is short and soft. No long rumbles, no repeating patterns.
 */

let hapticsEnabled = true

export function setHapticsEnabled(value: boolean): void {
  hapticsEnabled = value
}

type HapticsPlugin = typeof import('@capacitor/haptics').Haptics

let plugin: HapticsPlugin | null = null
let failed = false

async function getPlugin(): Promise<HapticsPlugin | null> {
  if (!isNative || failed) return null
  if (plugin) return plugin
  try {
    const module = await import('@capacitor/haptics')
    plugin = module.Haptics
    return plugin
  } catch {
    // Some devices have no vibration motor; play stays exactly the same.
    failed = true
    return null
  }
}

/** Browser fallback - Android browsers support this, desktop ones ignore it. */
function webVibrate(pattern: number | number[]): void {
  if (isNative) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Ignored.
  }
}

async function run(native: (haptics: HapticsPlugin) => Promise<unknown>, webPattern: number | number[]): Promise<void> {
  if (!hapticsEnabled) return
  if (isNative) {
    const haptics = await getPlugin()
    if (!haptics) return
    try {
      await native(haptics)
    } catch {
      failed = true
    }
    return
  }
  webVibrate(webPattern)
}

/**
 * One impact. The style is named as text so the plugin's enum stays lazily
 * loaded and never lands in the browser bundle.
 */
async function impact(style: 'Light' | 'Medium', webPattern: number | number[]): Promise<void> {
  await run(async (haptics) => {
    const { ImpactStyle } = await import('@capacitor/haptics')
    await haptics.impact({ style: ImpactStyle[style] })
  }, webPattern)
}

export const buzz = {
  /** Correct answer: one clear buzz, deliberately not the system "success"
   * notification, which on some phones is a long double-buzz. */
  correct(): Promise<void> {
    return impact('Medium', [18, 40, 18])
  },
  /** Wrong answer: a single soft tap that is not punishing. */
  tryAgain(): Promise<void> {
    return impact('Light', 24)
  },
  /** A shape filled with color, or an item counted: the lightest thing available. */
  tick(): Promise<void> {
    return run(
      async (haptics) => {
        await haptics.selectionChanged()
      },
      10,
    )
  },
}
