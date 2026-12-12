/** Recunoastere si sinteza vocala (Web Speech API) cu feature detection; fara erori cand lipseste suportul. */

export const SPEECH_LANG = 'ro-RO'

interface RecognitionAlternative {
  transcript: string
}
interface RecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: RecognitionAlternative
}
interface RecognitionResultEvent extends Event {
  readonly resultIndex: number
  readonly results: { readonly length: number; [index: number]: RecognitionResult }
}
interface RecognitionErrorEvent extends Event {
  readonly error: string
}
export interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type RecognitionCtor = new () => RecognitionLike

interface SpeechWindow {
  SpeechRecognition?: RecognitionCtor
  webkitSpeechRecognition?: RecognitionCtor
}

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as SpeechWindow
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const isRecognitionSupported = (): boolean => recognitionCtor() !== null

export const isSynthesisSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Accesul la microfon nu este permis.',
  'service-not-allowed': 'Recunoașterea vocală nu este permisă.',
  'no-speech': 'Nu am auzit nimic. Încearcă din nou.',
  'audio-capture': 'Nu am găsit niciun microfon.',
  network: 'Recunoașterea vocală are nevoie de conexiune.',
  'language-not-supported': 'Limba română nu este disponibilă pe acest dispozitiv.',
}

export const speechErrorMessage = (code: string): string =>
  ERROR_MESSAGES[code] ?? 'Recunoașterea vocală a eșuat.'

export interface RecognizerHandlers {
  onTranscript: (text: string, isFinal: boolean) => void
  onError: (message: string) => void
  onEnd: () => void
}

export interface Recognizer {
  start: () => void
  stop: () => void
  abort: () => void
}

/** `null` daca browserul nu suporta recunoasterea vocala. */
export function createRecognizer(handlers: RecognizerHandlers, lang: string = SPEECH_LANG): Recognizer | null {
  const Ctor = recognitionCtor()
  if (!Ctor) return null
  const rec = new Ctor()
  rec.lang = lang
  rec.continuous = false
  rec.interimResults = true
  rec.onresult = (event) => {
    let text = ''
    let final = false
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i]
      text += result[0]?.transcript ?? ''
      if (result.isFinal) final = true
    }
    handlers.onTranscript(text.trim(), final)
  }
  rec.onerror = (event) => handlers.onError(speechErrorMessage(event.error))
  rec.onend = () => handlers.onEnd()
  return {
    start: () => {
      try {
        rec.start()
      } catch {
        handlers.onError(speechErrorMessage('unknown')) // deja pornit sau blocat
      }
    },
    stop: () => {
      try {
        rec.stop()
      } catch {
        /* deja oprit */
      }
    },
    abort: () => {
      try {
        rec.abort()
      } catch {
        /* deja oprit */
      }
    },
  }
}

/** Prefera o voce ro-RO; altfel lasa browserul sa aleaga dupa `utterance.lang`. */
export function pickRomanianVoice(): SpeechSynthesisVoice | null {
  if (!isSynthesisSupported()) return null
  const voices = window.speechSynthesis.getVoices()
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()
  return voices.find((v) => norm(v) === 'ro-ro') ?? voices.find((v) => norm(v).startsWith('ro')) ?? null
}

export interface SpeakCallbacks {
  onStart?: () => void
  onEnd?: () => void
}

/** Citeste textul cu voce; intoarce `false` daca sinteza nu e disponibila. */
export function speak(text: string, callbacks: SpeakCallbacks = {}, lang: string = SPEECH_LANG): boolean {
  const clean = text.trim()
  if (!clean || !isSynthesisSupported()) return false
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(clean)
    utterance.lang = lang
    const voice = pickRomanianVoice()
    if (voice) utterance.voice = voice
    utterance.onstart = () => callbacks.onStart?.()
    utterance.onend = () => callbacks.onEnd?.()
    utterance.onerror = () => callbacks.onEnd?.()
    synth.speak(utterance)
    return true
  } catch {
    return false
  }
}

export function cancelSpeech(): void {
  if (!isSynthesisSupported()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    /* ignorat */
  }
}
