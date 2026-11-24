import { useEffect } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { sfx } from '../lib/audio'
import { speak } from '../lib/speech'

type BtnVariant = 'default' | 'primary' | 'icon' | 'ghost'

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant
  /** `none` is for buttons whose own action already makes a sound. */
  sound?: 'tap' | 'none'
}

export function Btn({ variant = 'default', sound = 'tap', onClick, children, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={['btn', variant !== 'default' ? `btn--${variant}` : ''].filter(Boolean).join(' ')}
      onClick={(event) => {
        if (sound === 'tap') sfx.tap()
        onClick?.(event)
      }}
    >
      {children}
    </button>
  )
}

/** Speaks whenever the text changes - instructions and words the child sees. */
export function useSpokenText(text: string): void {
  useEffect(() => {
    speak(text)
  }, [text])
}

interface InstructionProps {
  text: string
  /** Optional extra sentence read aloud, e.g. the answer options. */
  say?: string
}

export function Instruction({ text, say }: InstructionProps) {
  useSpokenText(say ? `${text}. ${say}` : text)
  return (
    <div className="instruction__row">
      <h2 className="instruction">{text}</h2>
      <Btn variant="icon" sound="none" aria-label="Hear it again" title="Hear it again" onClick={() => speak(say ? `${text}. ${say}` : text)}>
        🔁
      </Btn>
    </div>
  )
}

export type ChoiceState = 'idle' | 'right' | 'nope' | 'hint'

interface ChoiceProps {
  state: ChoiceState
  label: string
  /** Screen-reader label, defaults to `label`. */
  ariaLabel?: string
  onClick: () => void
  disabled?: boolean
  children?: ReactNode
  className?: string
}

export function Choice({ state, label, ariaLabel, onClick, disabled, children, className }: ChoiceProps) {
  const stateClass = state === 'idle' ? '' : `choice--${state === 'right' ? 'chosen-right' : state}`
  return (
    <button
      type="button"
      className={['choice', stateClass, className].filter(Boolean).join(' ')}
      aria-label={ariaLabel ?? label}
      aria-pressed={state === 'right'}
      disabled={disabled}
      onClick={onClick}
    >
      {children ?? <span className="choice__label">{label}</span>}
    </button>
  )
}

export function Feedback({ kind, text }: { kind: 'right' | 'try' | 'idle'; text: string }) {
  return (
    <p className={['feedback', kind !== 'idle' ? `feedback--${kind}` : ''].filter(Boolean).join(' ')} role="status">
      {text || '\u00a0'}
    </p>
  )
}

interface LevelOption<T extends string> {
  id: T
  label: string
}

interface LevelPickerProps<T extends string> {
  options: LevelOption<T>[]
  value: T
  onChange: (id: T) => void
  legend: string
}

/** Levels are named, not numbered: "easy / middle / tricky" reads as play, not school. */
export function LevelPicker<T extends string>({ options, value, onChange, legend }: LevelPickerProps<T>) {
  return (
    <div className="toolbar">
      <span className="sr-only">{legend}</span>
      <div className="level-picker" role="group" aria-label={legend}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="level-picker__btn"
            aria-pressed={option.id === value}
            onClick={() => {
              sfx.tap()
              onChange(option.id)
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
