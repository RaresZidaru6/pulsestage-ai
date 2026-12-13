import { useCallback, useRef, useState } from 'react'
import { postChat } from '../lib/api/client'
import type { ChatCardResponse } from '../lib/api/types'
import { localeOf, tr, useT } from '../i18n'

export interface ChatEntry {
  id: string
  sender: 'user' | 'ai'
  text: string
  /** „21:30”. */
  time: string
  alertLevel: 'normal' | 'warning' | 'critical'
  cards: ChatCardResponse[]
  /** `zone.id` evidențiată de asistent. */
  highlightZone: string | null
}

/** Identificatorul mesajului de bun venit: textul lui se ia din dicționar la afișare (își schimbă limba). */
export const WELCOME_ID = 'welcome'

const alertOf = (v: string | undefined): ChatEntry['alertLevel'] =>
  v === 'critical' ? 'critical' : v === 'warning' ? 'warning' : 'normal'

const nowLabel = (locale: string): string => new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })

let counter = 0
const nextId = (prefix: string): string => `${prefix}-${++counter}`

export interface ChatHook {
  messages: ChatEntry[]
  typing: boolean
  draft: string
  setDraft: (value: string) => void
  send: (raw: string) => Promise<void>
}

/** Conversația cu asistentul. Starea trăiește în App, ca să nu se piardă la schimbarea tab-ului. */
export function useChat(userLocation: string | null): ChatHook {
  const { lang } = useT()
  const [messages, setMessages] = useState<ChatEntry[]>(() => [
    { id: WELCOME_ID, sender: 'ai', text: '', time: nowLabel(localeOf(lang)), alertLevel: 'normal', cards: [], highlightZone: null },
  ])
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const busy = useRef(false)

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim()
      if (!text || busy.current) return
      busy.current = true
      const time = nowLabel(localeOf(lang))
      setMessages((prev) => [...prev, { id: nextId('u'), sender: 'user', text, time, alertLevel: 'normal', cards: [], highlightZone: null }])
      setDraft('')
      setTyping(true)
      let entry: ChatEntry
      try {
        const res = await postChat({ message: text, user_location: userLocation ?? '', lang })
        entry = {
          id: nextId('a'),
          sender: 'ai',
          text: res.reply,
          time: nowLabel(localeOf(lang)),
          alertLevel: alertOf(res.alert_level),
          cards: res.cards ?? [],
          highlightZone: res.highlight_zone ?? null,
        }
      } catch {
        entry = { id: nextId('a'), sender: 'ai', text: tr('chat.offlineReply'), time: nowLabel(localeOf(lang)), alertLevel: 'normal', cards: [], highlightZone: null }
      }
      setMessages((prev) => [...prev, entry])
      setTyping(false)
      busy.current = false
    },
    [userLocation, lang],
  )

  return { messages, typing, draft, setDraft, send }
}
