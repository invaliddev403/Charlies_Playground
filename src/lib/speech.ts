import { isNative } from './platform'

/**
 * Speech output. Many 6 and 7 year olds are still decoding text, and a child who
 * does not have to read the instruction can focus entirely on the question.
 *
 * Android's WebView has no `window.speechSynthesis`, so inside the app the words
 * go to the device's own text-to-speech engine instead. Both paths speak slowly
 * and clearly, and both are replaced by silence when voice is switched off.
 */

const RATE = 0.82
/** Native engines run a touch faster per unit, so 0.8 lands about the same. */
const NATIVE_RATE = 0.8
const LANG = 'en-US'

let voiceEnabled = true

export type SpeechSupport = 'unknown' | 'ready' | 'missing'

let support: SpeechSupport = 'unknown'
const listeners = new Set<(value: SpeechSupport) => void>()

export function getSpeechSupport(): SpeechSupport {
  return support
}

export function onSpeechSupport(listener: (value: SpeechSupport) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setSupport(value: SpeechSupport): void {
  if (support === value) return
  support = value
  for (const listener of listeners) listener(value)
}

type TtsModule = typeof import('@capacitor-community/text-to-speech')
type TtsPlugin = TtsModule['TextToSpeech']

let loaded: { plugin: TtsPlugin; QueueStrategy: TtsModule['QueueStrategy'] } | null = null

async function getNativeTts(): Promise<typeof loaded> {
  if (loaded) return loaded
  try {
    const module = await import('@capacitor-community/text-to-speech')
    loaded = { plugin: module.TextToSpeech, QueueStrategy: module.QueueStrategy }
    return loaded
  } catch {
    setSupport('missing')
    return null
  }
}

// --- web (browser) --------------------------------------------------------

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

let cachedVoice: SpeechSynthesisVoice | null = null
let voicesReady = false

function pickVoice(): SpeechSynthesisVoice | null {
  const s = synth()
  if (!s) return null
  if (cachedVoice) return cachedVoice
  const voices = s.getVoices()
  if (!voices.length) return null
  voicesReady = true
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'))
  cachedVoice =
    english.find((voice) => /google us english/i.test(voice.name)) ??
    english.find((voice) => /samantha|zira|aria|jenny/i.test(voice.name)) ??
    english[0] ??
    voices[0]
  return cachedVoice
}

if (synth()) {
  const s = window.speechSynthesis
  s.onvoiceschanged = () => {
    if (!voicesReady) pickVoice()
  }
  pickVoice()
}

// --- public API -----------------------------------------------------------

export function setVoiceEnabled(value: boolean): void {
  voiceEnabled = value
  if (!value) stopSpeaking()
}

/** Speaks clearly, replacing anything already being said. */
export function speak(text: string): void {
  if (!voiceEnabled || !text.trim()) return

  if (isNative) {
    void getNativeTts().then((tts) => {
      // Re-check: voice may have been switched off while the plugin loaded.
      if (!tts || !voiceEnabled) return
      const say = (lang?: string) =>
        tts.plugin.speak({
          text,
          // Left out to accept whatever language the device's own voice already speaks.
          ...(lang ? { lang } : {}),
          rate: NATIVE_RATE,
          pitch: 1,
          volume: 1,
          // Flush: a new sentence cuts the old one off, exactly like the web path.
          queueStrategy: tts.QueueStrategy.Flush,
          category: 'announcement',
        })

      say(LANG)
        .then(() => setSupport('ready'))
        // Android answers "This language is not supported." in the moment or two before
        // its speech engine has finished waking up, which is exactly when a game first
        // wants to talk. Saying nothing is the wrong answer for a child who cannot read
        // the question yet, so the sentence is tried again in the device's own language:
        // an accent is a small thing to lose, a silent playroom is not.
        .catch(() =>
          say()
            .then(() => setSupport('ready'))
            .catch(() => setSupport('missing')),
        )
    })
    return
  }

  const s = synth()
  if (!s) {
    setSupport('missing')
    return
  }
  const voice = pickVoice()
  try {
    s.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    if (voice) utterance.voice = voice
    utterance.rate = RATE
    utterance.pitch = 1.05
    utterance.volume = 0.9
    s.speak(utterance)
    setSupport('ready')
  } catch {
    setSupport('missing')
  }
}

export function stopSpeaking(): void {
  if (isNative) {
    if (loaded) void loaded.plugin.stop().catch(() => undefined)
    return
  }
  try {
    synth()?.cancel()
  } catch {
    // Nothing was speaking.
  }
}
