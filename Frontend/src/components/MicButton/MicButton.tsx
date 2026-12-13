import { AnimatePresence, m } from 'motion/react'
import { Mic, Square } from 'lucide-react'
import { cx } from '../../ui/cx'
import { useTransitions } from '../../ui/motion'
import { useT } from '../../i18n'
import './MicButton.css'

export interface MicButtonProps {
  /** true cât timp se ascultă (stare „ascult”). */
  listening: boolean
  onPress: () => void
  disabled?: boolean
  className?: string
}

/**
 * Buton de microfon (48 px): în starea „ascult” are inele care pulsează (CSS, transform + opacity, oprite la reduced motion)
 * și iconița devine „oprește”. `aria-pressed` reflectă starea; textul „Ascult…” se anunță prin regiune live în Chat.
 */
export function MicButton({ listening, onPress, disabled, className }: MicButtonProps) {
  const t = useTransitions()
  const { t: tr } = useT()
  const label = listening ? tr('mic.stop') : tr('mic.start')
  return (
    <m.button
      type="button"
      className={cx('ps-mic', listening && 'is-listening', className)}
      aria-pressed={listening}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPress}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      transition={t.snappy}
    >
      {listening && (
        <>
          <span className="ps-mic__ring" aria-hidden="true" />
          <span className="ps-mic__ring ps-mic__ring--late" aria-hidden="true" />
        </>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <m.span
          key={listening ? 'stop' : 'mic'}
          className="ps-mic__icon"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={t.fast}
        >
          {listening ? <Square size={18} fill="currentColor" aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
        </m.span>
      </AnimatePresence>
    </m.button>
  )
}
