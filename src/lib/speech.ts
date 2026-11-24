/**
 * Speech output. Many 6 and 7 year olds are still decoding text, and a child
 * who does not have to read the instruction can focus entirely on the question.
 */

let voiceEnabled = true
let cachedVoice: SpeechSynthesisVoice | null = null
let voicesReady = false

export function setVoiceEnabled(value: boolean): void {
  voiceEnabled = value
  if (!value) stopSpeaking()
}

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

function pickVoice(): SpeechSynthesisVoice | null {
  const s = synth()
  if (!s) return null
  if (cachedVoice) return cachedVoice
  const voices = s.getVoices()
  if (!voices.length) return null
  voicesReady = true
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  cachedVoice =
    english.find((v) => /google us english/i.test(v.name)) ??
    english.find((v) => /samantha|zira|aria|jenny/i.test(v.name)) ??
    english[0] ??
    voices[0]
  return cachedVoice
}

// Voices load asynchronously in some browsers; warm the cache when they arrive.
if (synth()) {
  const s = window.speechSynthesis
  s.onvoiceschanged = () => {
    if (!voicesReady) pickVoice()
  }
  pickVoice()
}

export function stopSpeaking(): void {
  try {
    synth()?.cancel()
  } catch {
    // Ignore: nothing was speaking.
  }
}

/** Speaks slowly and clearly, replacing any speech already in progress. */
export function speak(text: string): void {
  if (!voiceEnabled || !text.trim()) return
  const s = synth()
  if (!s) return
  const voice = pickVoice()
  try {
    s.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    if (voice) utterance.voice = voice
    utterance.rate = 0.82
    utterance.pitch = 1.05
    utterance.volume = 0.9
    s.speak(utterance)
  } catch {
    // Speech is a nicety, never a requirement.
  }
}
