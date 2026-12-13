import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  cancelSpeech,
  createRecognizer,
  isRecognitionSupported,
  isSynthesisSupported,
  speak as speakText,
  type Recognizer,
} from '../lib/speech'
import { getLang } from '../i18n'

export interface UseSpeechResult {
  /** Recunoastere vocala disponibila (butonul de microfon se arata doar daca e true). */
  isSupported: boolean
  listening: boolean
  /** Ultima transcriere (partiala sau finala). */
  transcript: string
  error: string | null
  start: () => void
  stop: () => void
  /** Sinteza vocala disponibila. */
  canSpeak: boolean
  /** Citirea raspunsurilor; oprita implicit. */
  speakEnabled: boolean
  setSpeakEnabled: (on: boolean) => void
  speaking: boolean
  /** Citeste textul doar daca `speakEnabled`; `force` ignora comutatorul. */
  speak: (text: string, force?: boolean) => void
  stopSpeaking: () => void
}

export function useSpeech(): UseSpeechResult {
  const isSupported = useMemo(() => isRecognitionSupported(), [])
  const canSpeak = useMemo(() => isSynthesisSupported(), [])
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [speakEnabled, setSpeakEnabledState] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const recognizer = useRef<Recognizer | null>(null)

  useEffect(
    () => () => {
      recognizer.current?.abort()
      cancelSpeech()
    },
    [],
  )

  const start = useCallback(() => {
    if (!isSupported) return
    setError(null)
    setTranscript('')
    recognizer.current?.abort()
    // Recunoașterea urmează limba interfeței (RO implicit, EN dacă e aleasă).
    const rec = createRecognizer(
      {
        onTranscript: (text) => setTranscript(text),
        onError: (message) => setError(message),
        onEnd: () => setListening(false),
      },
      getLang() === 'en' ? 'en-GB' : undefined,
    )
    recognizer.current = rec
    if (!rec) return
    setListening(true)
    rec.start()
  }, [isSupported])

  const stop = useCallback(() => {
    recognizer.current?.stop()
    setListening(false)
  }, [])

  const stopSpeaking = useCallback(() => {
    cancelSpeech()
    setSpeaking(false)
  }, [])

  const setSpeakEnabled = useCallback(
    (on: boolean) => {
      setSpeakEnabledState(on)
      if (!on) stopSpeaking()
    },
    [stopSpeaking],
  )

  const speak = useCallback(
    (text: string, force = false) => {
      if (!canSpeak || !(speakEnabled || force)) return
      speakText(text, { onStart: () => setSpeaking(true), onEnd: () => setSpeaking(false) })
    },
    [canSpeak, speakEnabled],
  )

  return {
    isSupported,
    listening,
    transcript,
    error,
    start,
    stop,
    canSpeak,
    speakEnabled,
    setSpeakEnabled,
    speaking,
    speak,
    stopSpeaking,
  }
}
