/**
 * Very small WebAudio helper.
 *
 * Everything here is a soft sine wave with a slow attack and a gentle release.
 * No white noise, no harsh bells, nothing that starts loudly - sudden or sharp
 * sounds are the thing that ends a play session for a sensory-sensitive child.
 */

let soundEnabled = true
let ctx: AudioContext | null = null

export function setSoundEnabled(value: boolean): void {
  soundEnabled = value
  if (!value) stopAll()
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      ctx = new Ctor()
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

interface ToneOptions {
  freq: number
  /** Seconds from now when the tone starts. */
  at?: number
  /** Seconds the tone lasts. */
  dur?: number
  /** 0..1 - keep it quiet. */
  gain?: number
  type?: OscillatorType
}

function tone({ freq, at = 0, dur = 0.25, gain = 0.09, type = 'sine' }: ToneOptions): void {
  const audio = getCtx()
  if (!audio) return
  const t0 = audio.currentTime + at
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  // Quiet in, quiet out: no clicks.
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.03)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(amp).connect(audio.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

const active: OscillatorNode[] = []

function stopAll(): void {
  while (active.length) active.pop()?.stop()
}

/** A friendly 3-note motif used for a correct answer. C - E - G. */
function rising(freqs: number[], step = 0.1, dur = 0.35, gain = 0.08): void {
  freqs.forEach((freq, i) => tone({ freq, at: i * step, dur, gain }))
}

export const sfx = {
  /** Tapping anything at all. */
  tap(): void {
    if (!soundEnabled) return
    tone({ freq: 523.25, dur: 0.12, gain: 0.05 })
  },
  /** Counting objects one by one. */
  count(index: number): void {
    if (!soundEnabled) return
    // Walks up a pentatonic scale so counting feels like it is going somewhere.
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
    tone({ freq: scale[Math.min(index, scale.length - 1)], dur: 0.2, gain: 0.07 })
  },
  /** Filling in a color. */
  pop(): void {
    if (!soundEnabled) return
    tone({ freq: 392.0, dur: 0.14, gain: 0.06 })
    tone({ freq: 587.33, at: 0.04, dur: 0.16, gain: 0.04 })
  },
  /** Correct answer. */
  correct(): void {
    if (!soundEnabled) return
    rising([523.25, 659.25, 783.99], 0.09, 0.32, 0.07)
  },
  /** Wrong answer - low and soft, never a buzzer. */
  tryAgain(): void {
    if (!soundEnabled) return
    tone({ freq: 392.0, dur: 0.16, gain: 0.05 })
    tone({ freq: 349.23, at: 0.09, dur: 0.2, gain: 0.04 })
  },
  /** Round finished. */
  win(): void {
    if (!soundEnabled) return
    rising([392.0, 523.25, 659.25, 783.99], 0.12, 0.45, 0.06)
  },
}
