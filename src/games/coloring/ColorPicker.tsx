import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Btn } from '../../components/ui'
import { hexToHsv, hsvToHex, normalizeHex } from './color'
import type { HsvColor } from './color'

interface ColorPickerProps {
  initialColor: string
  onChoose: (hex: string) => void
  onClose: () => void
}

export function ColorPicker({ initialColor, onChoose, onClose }: ColorPickerProps) {
  const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(initialColor))
  const [hexInput, setHexInput] = useState(() => hsvToHex(hexToHsv(initialColor)))
  const boardRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)
  const hex = hsvToHex(hsv)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    boardRef.current?.focus()
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  const update = (next: HsvColor) => {
    const bounded = {
      h: Math.min(360, Math.max(0, next.h)),
      s: Math.min(100, Math.max(0, next.s)),
      v: Math.min(100, Math.max(0, next.v)),
    }
    setHsv(bounded)
    setHexInput(hsvToHex(bounded))
  }

  const updateFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    update({
      ...hsv,
      s: ((event.clientX - rect.left) / rect.width) * 100,
      v: (1 - (event.clientY - rect.top) / rect.height) * 100,
    })
  }

  const onBoardKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const amount = event.shiftKey ? 10 : 2
    if (event.key === 'ArrowLeft') update({ ...hsv, s: hsv.s - amount })
    else if (event.key === 'ArrowRight') update({ ...hsv, s: hsv.s + amount })
    else if (event.key === 'ArrowUp') update({ ...hsv, v: hsv.v + amount })
    else if (event.key === 'ArrowDown') update({ ...hsv, v: hsv.v - amount })
    else return
    event.preventDefault()
  }

  return (
    <div
      className="modal color-picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby="color-picker-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal__panel color-picker__panel">
        <h2 className="modal__title" id="color-picker-title">Make your own color</h2>
        <p className="modal__hint">Drag on the square, then choose a hue. Arrow keys work too.</p>

        <div
          ref={boardRef}
          className="color-picker__board"
          style={{ backgroundColor: hsvToHex({ h: hsv.h, s: 100, v: 100 }) }}
          tabIndex={0}
          role="group"
          aria-label={`Color saturation ${Math.round(hsv.s)} percent, brightness ${Math.round(hsv.v)} percent`}
          onKeyDown={onBoardKey}
          onPointerDown={(event) => {
            event.preventDefault()
            draggingRef.current = true
            if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId)
            updateFromPointer(event)
          }}
          onPointerMove={(event) => {
            if (draggingRef.current) updateFromPointer(event)
          }}
          onPointerUp={() => {
            draggingRef.current = false
          }}
          onPointerCancel={() => {
            draggingRef.current = false
          }}
        >
          <span className="color-picker__saturation" />
          <span className="color-picker__brightness" />
          <span
            className="color-picker__knob"
            style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%`, backgroundColor: hex }}
          />
        </div>

        <label className="color-picker__hue">
          <span>Hue</span>
          <input
            type="range"
            min="0"
            max="360"
            step="1"
            value={Math.round(hsv.h)}
            onChange={(event) => update({ ...hsv, h: Number(event.target.value) })}
          />
        </label>

        <div className="color-picker__value">
          <span className="color-picker__preview" style={{ backgroundColor: hex }} aria-hidden="true" />
          <label>
            <span>Color code</span>
            <input
              type="text"
              value={hexInput}
              maxLength={7}
              spellCheck={false}
              aria-label="Hex color code"
              onChange={(event) => {
                const value = event.target.value
                setHexInput(value)
                const normalized = normalizeHex(value)
                if (normalized) setHsv(hexToHsv(normalized))
              }}
              onBlur={() => setHexInput(hex)}
            />
          </label>
        </div>

        <div className="toolbar toolbar--done">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={() => onChoose(hex)}>Use this color</Btn>
        </div>
      </div>
    </div>
  )
}
