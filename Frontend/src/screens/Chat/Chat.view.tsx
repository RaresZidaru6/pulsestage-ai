import { AnimatePresence, m } from 'motion/react'
import { MapPin, Send } from 'lucide-react'
import { useEffect, useRef, type FormEvent } from 'react'
import { MicButton } from '../../components/MicButton'
import { useT, type TFn } from '../../i18n'
import { Badge, Button, Chip } from '../../ui'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import type { ChatAlertLevel, ChatMessageView, ChatScreenProps } from './Chat.types'
import '../screens.css'

const alertLabel = (level: Exclude<ChatAlertLevel, 'normal'>, tr: TFn): string => (level === 'warning' ? tr('chat.alertWarning') : tr('chat.alertCritical'))

/** Ecranul de chat: bule cu spring, indicator de scriere, carduri clicabile, sugestii contextuale, dictare vocală. */
export function ChatView({ messages, typing, draft, onDraftChange, onSend, suggestions, onShowOnMap, voiceSupported, listening, onMicPress, voiceError }: ChatScreenProps) {
  const endRef = useRef<HTMLDivElement>(null)
  const t = useTransitions()
  const { t: tr } = useT()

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
      <h2 className="ps-sr-only">{tr('chat.title')}</h2>
      <div className="ps-chat__log" role="log" aria-live="polite" aria-label={tr('chat.logAria')}>
        <AnimatePresence initial={false}>
          {messages.map((message) => (
            <Bubble key={message.id} message={message} onShowOnMap={onShowOnMap} tr={tr} />
          ))}
          {typing && (
            <m.div key="typing" className="ps-bubble ps-bubble--ai ps-typing" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.soft} role="status" aria-label={tr('chat.typing')}>
              <span /><span /><span />
            </m.div>
          )}
        </AnimatePresence>
        <div ref={endRef} />
      </div>

      {suggestions.length > 0 && (
        <div className="ps-chat__suggest" role="group" aria-label={tr('chat.suggestAria')}>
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
          placeholder={listening ? tr('chat.placeholderListening') : tr('chat.placeholder')}
          aria-label={tr('chat.inputAria')}
          autoComplete="off"
        />
        {voiceSupported && <MicButton listening={listening} onPress={onMicPress} />}
        <Button type="submit" className="ps-chat__send" disabled={!draft.trim() || typing} aria-label={tr('chat.sendAria')} icon={<Send size={18} aria-hidden="true" />}>
          <span className="ps-chat__send-text">{tr('chat.send')}</span>
        </Button>
      </form>
      <p className="ps-chat__status" role="status" aria-live="polite">
        {listening ? tr('chat.listeningHint') : voiceError ?? ''}
      </p>
    </div>
  )
}

function Bubble({ message, onShowOnMap, tr }: { message: ChatMessageView; onShowOnMap: (zoneId: string) => void; tr: TFn }) {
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
        <Badge tone={message.alertLevel === 'critical' ? 'high' : 'mid'} dot>{alertLabel(message.alertLevel, tr)}</Badge>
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
                <Button variant="secondary" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(card.zoneId as string)} aria-label={tr('chat.cardOnMap', { title: card.title })}>
                  {tr('chat.onMap')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {message.highlightZoneId && !cardZones && (
        <Button variant="secondary" icon={<MapPin size={16} aria-hidden="true" />} onClick={() => onShowOnMap(message.highlightZoneId as string)}>
          {tr('chat.viewOnMap')}
        </Button>
      )}
      <time className="ps-bubble__time">{message.time}</time>
    </m.div>
  )
}
