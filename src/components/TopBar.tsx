import { SettingsPanel } from './SettingsPanel'
import { useSettings } from '../lib/settings'
import { Btn } from './ui'
import { UiIcon } from './PlayroomArt'

interface TopBarProps {
  title: string
  /** Null on the home screen, where Home is not needed. */
  gameId: string | null
  onHome: () => void
  settingsOpen: boolean
  onToggleSettings: () => void
}

/**
 * The same bar on every screen, with Home always in the same place. Knowing
 * where things are is a big part of a child feeling safe to explore.
 */
export function TopBar({ title, gameId, onHome, settingsOpen, onToggleSettings }: TopBarProps) {
  const { sound, night, update } = useSettings()
  return (
    <header className="topbar">
      {gameId !== null && (
        <Btn variant="icon" aria-label="Go home" title="Go home" onClick={onHome}>
          <UiIcon name="home" />
        </Btn>
      )}
      <span className="topbar__title">{title}</span>
      <div className="topbar__actions">
        <Btn
          variant="icon"
          sound="none"
          aria-pressed={sound}
          aria-label={sound ? 'Turn sound off' : 'Turn sound on'}
          title={sound ? 'Sound on' : 'Sound off'}
          onClick={() => update('sound', !sound)}
        >
          <UiIcon name={sound ? 'sound' : 'muted'} />
        </Btn>
        <Btn
          variant="icon"
          sound="none"
          aria-pressed={night}
          aria-label={night ? 'Switch to light mode' : 'Switch to dark mode'}
          title={night ? 'Light mode' : 'Dark mode'}
          onClick={() => update('night', !night)}
        >
          <UiIcon name={night ? 'sun' : 'moon'} />
        </Btn>
        <Btn
          variant="icon"
          aria-label="Settings"
          title="Settings"
          aria-expanded={settingsOpen}
          onClick={onToggleSettings}
        >
          <UiIcon name="settings" />
        </Btn>
      </div>
      {settingsOpen && <SettingsPanel onClose={onToggleSettings} />}
    </header>
  )
}
