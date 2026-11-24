import { SettingsPanel } from './SettingsPanel'
import { useSettings } from '../lib/settings'
import { Btn } from './ui'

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
  const { sound, update } = useSettings()
  return (
    <header className="topbar">
      {gameId !== null && (
        <Btn variant="icon" aria-label="Go home" title="Go home" onClick={onHome}>
          🏠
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
          {sound ? '🔊' : '🔇'}
        </Btn>
        <Btn
          variant="icon"
          aria-label="Settings"
          title="Settings"
          aria-expanded={settingsOpen}
          onClick={onToggleSettings}
        >
          ⚙️
        </Btn>
      </div>
      {settingsOpen && <SettingsPanel onClose={onToggleSettings} />}
    </header>
  )
}
