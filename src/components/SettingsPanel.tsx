import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useSettings } from '../lib/settings'
import type { Settings } from '../lib/settings'
import { useProgress } from '../lib/progress'
import { getSpeechSupport, onSpeechSupport, stopSpeaking } from '../lib/speech'
import { Btn } from './ui'

/**
 * Only the settings that really are on/off. Derived rather than written out, so
 * adding a switch to `Settings` puts it in this list by itself - and so nothing
 * that is *not* a boolean can be handed to `ToggleRow`, which used to be able to
 * write `true` into `theme` and leave the playroom with no palette at all.
 */
type SwitchSetting = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

interface ToggleRowProps {
  name: string
  help: string
  setting: SwitchSetting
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

/**
 * A choice between two named things, shown as two labelled buttons rather than a
 * switch. A switch could only ever answer yes or no, which is how the palette
 * setting once got the boolean `true` written into it and the playroom quietly
 * stopped having colors at all; it also makes "Calm" the absence of something
 * instead of the thing it is.
 */
function ChoiceRow<T extends keyof Settings>({
  name,
  help,
  setting,
  value,
  options,
}: {
  name: string
  help: string
  setting: T
  value: Settings[T]
  options: Array<{ value: Settings[T]; label: string }>
}) {
  const { update } = useSettings()
  return (
    <div className="setting-row">
      <div className="setting-row__text">
        <div className="setting-row__name">{name}</div>
        <div className="setting-row__help">{help}</div>
      </div>
      <div className="setting-row__choices" role="group" aria-label={name}>
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            className="toggle"
            aria-pressed={option.value === value}
            onClick={() => update(setting, option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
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
        <ChoiceRow
          name="Colors"
          help="Calm is the muted, low-arousal palette. Bright is more vivid."
          setting="theme"
          value={settings.theme}
          options={[
            { value: 'calm', label: 'Calm' },
            { value: 'bright', label: 'Bright' },
          ]}
        />
        <ToggleRow
          name="Night mode"
          help="Dims the whole playroom for bedtime. Objects keep their colors, and the coloring page stays paper."
          setting="night"
          on={settings.night}
          onLabel="Dim"
          offLabel="Normal"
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

        <div className="toolbar toolbar--done">
          <Btn variant="primary" onClick={onClose}>
            Done
          </Btn>
        </div>
      </div>
    </div>
  )
}
