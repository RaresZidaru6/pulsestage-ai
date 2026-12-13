import { useEffect, useMemo, useRef, useState } from 'react'
import { useSpeech } from '../hooks/useSpeech'
import { WELCOME_ID, type ChatEntry, type ChatHook } from '../hooks/useChat'
import { localeOf, useT, type MessageKey } from '../i18n'
import { ChatView } from '../screens/Chat/Chat.view'
import type { ZoneSnapshot } from '../screens/common.types'
import type { Artist } from '../lib/api/types'
import { answerOffline, type LocalContext } from '../lib/offline/localChat'
import { toChatMessages } from './mappers'

const SUGGESTIONS: ReadonlyArray<MessageKey> = ['chat.suggest1', 'chat.suggest2', 'chat.suggest3']

export interface ChatContainerProps {
  chat: ChatHook
  onShowOnMap: (zoneId: string) => void
  /** Fără semnal: răspunsurile vin local, din ultima stare salvată. */
  offline?: boolean
  zones?: ReadonlyArray<ZoneSnapshot>
  artists?: ReadonlyArray<Artist>
  clock?: string | null
  ageMin?: number | null
}

/** Chat cu dictare vocală: butonul de microfon apare doar dacă browserul o suportă. */
export function ChatContainer({ chat, onShowOnMap, offline = false, zones = [], artists = [], clock = null, ageMin = null }: ChatContainerProps) {
  const speech = useSpeech()
  const { setDraft, send } = chat
  const { t, lang } = useT()
  // Mesajele locale (offline) se adaugă după cele de pe server; istoricul nu se pierde.
  const [localEntries, setLocalEntries] = useState<ReadonlyArray<ChatEntry>>([])
  const localCounter = useRef(0)
  // Mesajul de bun venit se traduce la afișare, ca să urmeze limba curentă.
  const entries = useMemo(
    () => [...chat.messages, ...localEntries].map((e) => (e.id === WELCOME_ID ? { ...e, text: t('chat.welcome') } : e)),
    [chat.messages, localEntries, t],
  )
  const messages = useMemo(() => toChatMessages(entries), [entries])

  // Transcrierea completează câmpul (rămâne editabil înainte de trimitere).
  useEffect(() => {
    if (speech.transcript) setDraft(speech.transcript)
  }, [speech.transcript, setDraft])

  const sendOffline = (raw: string) => {
    const text = raw.trim()
    if (!text) return
    const ctx: LocalContext = { zones, artists, clock, ageMin }
    const answer = answerOffline(text, ctx)
    const base = localCounter.current
    localCounter.current += 2
    const time = new Date().toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' })
    const user: ChatEntry = { id: `loc-u-${base}`, sender: 'user', text, time, alertLevel: 'normal', cards: [], highlightZone: null }
    const ai: ChatEntry = {
      id: `loc-a-${base + 1}`,
      sender: 'ai',
      text: answer.text,
      time,
      alertLevel: 'normal',
      cards: [],
      highlightZone: answer.highlightZone,
    }
    setLocalEntries((prev) => [...prev, user, ai])
    setDraft('')
  }

  return (
    <ChatView
      messages={messages}
      typing={chat.typing}
      draft={chat.draft}
      onDraftChange={setDraft}
      onSend={(text) => (offline ? sendOffline(text) : void send(text))}
      suggestions={SUGGESTIONS.map((key) => t(key))}
      onShowOnMap={onShowOnMap}
      voiceSupported={speech.isSupported}
      listening={speech.listening}
      onMicPress={speech.listening ? speech.stop : speech.start}
      voiceError={speech.error}
    />
  )
}
