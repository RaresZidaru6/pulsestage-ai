/** Dictare vocală (Web Speech API). Tipuri minimale; nu există în toate browserele, deci se verifică la runtime. */
export interface SpeechResultLike {
  resultIndex: number
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
}

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechResultLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export type SpeechCtor = new () => SpeechRecognitionLike

/** Constructorul de recunoaștere, dacă browserul îl are; altfel null (butonul de dictare nu apare). */
export function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Textul rezultat din evenimentul de recunoaștere (doar segmentele finale). */
export function finalTranscript(event: SpeechResultLike): string {
  let text = ''
  for (let i = event.resultIndex; i < event.results.length; i += 1) {
    const r = event.results[i]
    if (r.isFinal) text += r[0].transcript
  }
  return text.trim()
}
