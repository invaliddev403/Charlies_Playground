import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { setSoundEnabled } from './audio'
import { setHapticsEnabled } from './haptics'
import { setVoiceEnabled } from './speech'
import { setSystemBands } from './system-bars'

export type Theme = 'calm' | 'bright'

export interface Settings {
  /** `calm` uses a muted, low-arousal palette. `bright` is more saturated and playful. */
  theme: Theme
  /** Soft, gentle sound effects. */
  sound: boolean
  /** Short, soft vibration when an answer lands. Some children hate this. */
  haptics: boolean
  /** Read words and instructions out loud. */
  voice: boolean
  /** Animations. Turning this off removes all movement. */
  motion: boolean
  /** Bigger text everywhere. */
  bigText: boolean
  /** The same playroom with the lamp turned down. */
  night: boolean
}

/**
 * A device that is already in dark mode is a grown-up who has asked for a dim
 * phone, so the very first playroom agrees with it. Once the switch in Settings
 * has been touched the choice is theirs and the device is not consulted again: a
 * playroom that changes by itself at sunset is a surprise nobody asked for.
 */
function devicePrefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'calm',
  sound: true,
  haptics: true,
  voice: true,
  motion: true,
  bigText: false,
  night: false,
}

const STORAGE_KEY = 'charlies-playroom.settings.v1'

function readSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS, night: devicePrefersDark() }
    const parsed = JSON.parse(raw) as Partial<Settings>
    const settings: Settings = { ...DEFAULT_SETTINGS, ...parsed }
    // `theme` is the one setting that is not on/off, which once meant a switch
    // could write `true` into it and the palette went nowhere. Anything that is
    // not a palette name becomes calm, so an old value cannot leave the app
    // looking like nothing at all.
    if (settings.theme !== 'calm' && settings.theme !== 'bright') settings.theme = 'calm'
    return settings
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * Reads a color back out of the stylesheet. The browser's address bar and
 * Android's status bar both want a plain hex, and writing the hex here as well
 * would be a second place to remember when the palette changes.
 */
export function paletteColor(name: string, fallback = '#f1ece1'): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : fallback
}

interface SettingsContextValue extends Settings {
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(readSettings)

  /**
   * Keeps the DOM in sync so plain CSS can do the heavy lifting, and takes the two
   * bars Android paints itself along with it.
   *
   * Both of the last two lines read the stylesheet *after* `data-*` has been
   * written, so the palette is decided in one place - `src/styles/global.css` - and
   * read back rather than repeated here. And it has to happen here rather than in a
   * component lower down: a child's effect runs before this one, so a child would
   * read the room as it was a moment ago and chase the lights by one change, forever.
   */
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    root.dataset.motion = settings.motion ? 'on' : 'off'
    root.dataset.bigtext = settings.bigText ? 'on' : 'off'
    root.dataset.night = settings.night ? 'on' : 'off'

    const paper = paletteColor('--paper', settings.night ? '#1a1f21' : '#f1ece1')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper)
    void setSystemBands({ color: paper, lightIcons: !settings.night })
  }, [settings.theme, settings.motion, settings.bigText, settings.night])

  useEffect(() => setSoundEnabled(settings.sound), [settings.sound])
  useEffect(() => setHapticsEnabled(settings.haptics), [settings.haptics])
  useEffect(() => setVoiceEnabled(settings.voice), [settings.voice])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Private browsing: the playroom still works, it just will not remember.
    }
  }, [settings])

  const update = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }, [])

  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), [])

  const value = useMemo<SettingsContextValue>(
    () => ({ ...settings, update, reset }),
    [settings, update, reset],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>')
  return ctx
}
