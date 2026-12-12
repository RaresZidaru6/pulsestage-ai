import { AnimatePresence, m } from 'motion/react'
import { MapPin, Send } from 'lucide-react'
import { useEffect, useRef, type FormEvent } from 'react'
import { MicButton } from '../../components/MicButton'
import { Badge, Button, Chip } from '../../ui'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import type { ChatAlertLevel, ChatMessageView, ChatScreenProps } from './Chat.types'
import '../screens.css'

const ALERT_LABEL: Record<Exclude<ChatAlertLevel, 'normal'>, string> = { warning: 'Atenție', critical: 'Urgent' }

/** Ecranul de chat: bule cu spring, indicator de scriere, carduri clicabile, sugestii contextuale, dictare vocală. */
export function ChatView({ messages, typing, draft, onDraftChange, onSend, suggestions, onShowOnMap, voiceSupported, listening, onMicPress, voiceError }: ChatScreenProps) {
  const endRef = useRef<HTMLDivElement>(null)
  const t = useTransitions()

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: t.reduced ? 'auto' : 'smooth', block: 'end' })
  }, [messages.length, typing, t.reduced])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (text && !typing) onSend(text)
  }

  return (
    <div className="ps-chat">
      <h2 className="ps-sr-only">Asistent</h2>
      <div className="ps-chat__log" role="log" aria-live="polite" aria-label="Conversație cu asistentul">
        <AnimatePresence initial={false}>
          {messages.map((message) => (
            <Bubble key={message.id} message={message} onShowOnMap={onShowOnMap} />
          ))}
          {typing && (
            <m.div key="typing" className="ps-bubble ps-bubble--ai ps-typing" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.soft} role="status" aria-label="Asistentul scrie">
              <span /><span /><span />
            </m.div>
          )}
        </AnimatePresence>
        <div ref={endRef} />
      </div>

      {suggestions.length > 0 && (
        <div className="ps-chat__suggest" role="group" aria-label="Sugestii">
          {suggestions.map((s) => (
            <Chip key={s} disabled={typing} onClick={() => onSend(s)}>
              {s}
            </Chip>
          ))}
        </div>
      )}

      <form className="ps-chat__composer" onSubmit={submit}>
        <input
          className="ps-input"
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          placeholder={listening ? 'Ascult… vorbește acum' : 'Scrie ce ai nevoie…'}
          aria-label="Mesaj"
          autoComplete="off"
        />
        {voiceSupported && <MicButton listening={listening} onPress={onMicPress} />}
        <Button type="submit" className="ps-chat__send" disabled={!draft.trim() || typing} aria-label="Trimite mesajul" icon={<Send size={18} aria-hidden="true" />}>
          <span className="ps-chat__send-text">Trimite</span>
        </Button>
      </form>
      <p className="ps-chat__status" role="status" aria-live="polite">
        {listening ? 'Ascult… transcrierea apare în câmp și o poți edita.' : voiceError ?? ''}
      </p>
    </div>
  )
}

function Bubble({ message, onShowOnMap }: { message: ChatMessageView; onShowOnMap: (zoneId: string) => void }) {
  const t = useTransitions()
  const ai = message.sender === 'ai'
  const showAlert = ai && message.alertLevel && message.alertLevel !== 'normal'
  const cardZones = message.cards?.some((c) => c.zoneId)
  return (
    <m.div
      layout="position"
      className={cx('ps-bubble', ai ? 'ps-bubble--ai' : 'ps-bubble--user')}
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={t.soft}
    >
      {showAlert && message.alertLevel && message.alertLevel !== 'normal' && (
        <Badge tone={message.alertLevel === 'critical' ? 'high' : 'mid'} dot>{ALERT_LABEL[message.alertLevel]}</Badge>
      )}
      <p className="ps-bubble__text">{message.text}</p>
      {message.cards && message.cards.length > 0 && (
        <ul className="ps-bubble__cards">
          {message.cards.map((card, i) => (
            <li key={`${card.title}-${i}`} className="ps-bcard">
              <div className="ps-bcard__main">
                <strong>{card.title}</strong>
                <span className="ps-meta">{card.subtitle}</span>
              </div>
              {card.badge && <Badge>{card.badge}</Badge>}
              {card.zoneId && (
                <Button variant="secondary" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(card.zoneId as string)} aria-label={`${card.title}: arată pe hartă`}>
                  Pe hartă
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {message.highlightZoneId && !cardZones && (
        <Button variant="secondary" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(message.highlightZoneId as string)}>
          Vezi pe hartă
        </Button>
      )}
      <time className="ps-bubble__time">{message.time}</time>
    </m.div>
  )
}
