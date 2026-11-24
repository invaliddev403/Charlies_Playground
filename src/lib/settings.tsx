import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { setSoundEnabled } from './audio'
import { setHapticsEnabled } from './haptics'
import { setVoiceEnabled } from './speech'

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
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'calm',
  sound: true,
  haptics: true,
  voice: true,
  motion: true,
  bigText: false,
}

const STORAGE_KEY = 'charlies-playroom.settings.v1'

function readSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<Settings>
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

interface SettingsContextValue extends Settings {
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(readSettings)

  // Keep the DOM in sync so plain CSS can do the heavy lifting.
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    root.dataset.motion = settings.motion ? 'on' : 'off'
    root.dataset.bigtext = settings.bigText ? 'on' : 'off'
  }, [settings.theme, settings.motion, settings.bigText])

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
