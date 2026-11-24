import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useSettings } from '../lib/settings'
import type { Settings } from '../lib/settings'
import { useProgress } from '../lib/progress'
import { getSpeechSupport, onSpeechSupport, stopSpeaking } from '../lib/speech'
import { Btn } from './ui'

interface ToggleRowProps {
  name: string
  help: string
  setting: keyof Settings
  on: boolean
  onLabel?: string
  offLabel?: string
}

function ToggleRow({ name, help, setting, on, onLabel = 'On', offLabel = 'Off' }: ToggleRowProps) {
  const { update } = useSettings()
  return (
    <div className="setting-row">
      <div className="setting-row__text">
        <div className="setting-row__name">{name}</div>
        <div className="setting-row__help">{help}</div>
      </div>
      <button
        type="button"
        className="toggle"
        aria-pressed={on}
        aria-label={`${name}: ${on ? onLabel : offLabel}`}
        onClick={() => update(setting, !on)}
      >
        {on ? onLabel : offLabel}
      </button>
    </div>
  )
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings()
  const { total, reset: resetStars } = useProgress()
  const panelRef = useRef<HTMLDivElement>(null)
  const speechSupport = useSyncExternalStore(onSpeechSupport, getSpeechSupport)

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('.toggle')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal__panel" ref={panelRef}>
        <h2 className="modal__title">Settings</h2>
        <p className="modal__hint">For grown-ups. Choices are saved on this device.</p>

        <ToggleRow
          name="Sound effects"
          help="Soft, gentle tones. Off means completely silent."
          setting="sound"
          on={settings.sound}
        />
        <ToggleRow
          name="Vibration"
          help="A short, soft buzz when an answer lands. Turn off if buzzing feels bad."
          setting="haptics"
          on={settings.haptics}
        />
        <ToggleRow
          name="Read out loud"
          help="Words and instructions are spoken, so reading is never a barrier."
          setting="voice"
          on={settings.voice}
        />
        {speechSupport === 'missing' && (
          <p className="setting-note">
            No speech voice was found on this device, so words cannot be read out. In Android
            settings, open System → Languages → Text-to-speech and pick a voice.
          </p>
        )}
        <ToggleRow
          name="Animations"
          help="Off removes all movement, including the star celebration."
          setting="motion"
          on={settings.motion}
        />
        <ToggleRow name="Bigger text" help="Larger words everywhere." setting="bigText" on={settings.bigText} />
        <ToggleRow
          name="Bright colors"
          help="Off is the calm, muted palette. Turn on for a more vivid look."
          setting="theme"
          on={settings.theme === 'bright'}
          onLabel="Bright"
          offLabel="Calm"
        />

        <div className="setting-row">
          <div className="setting-row__text">
            <div className="setting-row__name">Stars so far</div>
            <div className="setting-row__help">
              {total} star{total === 1 ? '' : 's'} earned. Stars are never taken away.
            </div>
          </div>
          <Btn
            onClick={() => {
              resetStars()
              stopSpeaking()
            }}
          >
            Start over
          </Btn>
        </div>

        <div className="toolbar" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
          <Btn variant="primary" onClick={onClose}>
            Done
          </Btn>
        </div>
      </div>
    </div>
  )
}
