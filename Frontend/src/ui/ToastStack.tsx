import { AnimatePresence, m, type PanInfo } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, OctagonAlert, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { haptic, useReduced, useTransitions } from './motion'
import { ToastContext, type ToastApi, type ToastInput, type ToastTone } from './toastContext'
import { cx } from './cx'
import { useT } from '../i18n'

interface ToastItem extends ToastInput {
  id: string
  tone: ToastTone
}

const MAX_VISIBLE = 3
const SWIPE_DISTANCE = 80
const SWIPE_VELOCITY = 500

const ICONS: Record<ToastTone, ReactNode> = {
  info: <Info size={20} aria-hidden="true" />,
  success: <CheckCircle2 size={20} aria-hidden="true" />,
  warning: <AlertTriangle size={20} aria-hidden="true" />,
  critical: <OctagonAlert size={20} aria-hidden="true" />,
}

/**
 * Furnizor + stiva de toast-uri: intra de sus cu spring, stiva se reasaza (layout),
 * swipe lateral inchide, alertele critice fac vibratie scurta (daca e suportata si nu e reduced).
 */
export function ToastStack({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)
  const reduced = useReduced()
  const { t: tr } = useT()

  const dismiss = useCallback((id: string) => setItems((list) => list.filter((item) => item.id !== id)), [])
  const clear = useCallback(() => setItems([]), [])
  const push = useCallback(
    (toast: ToastInput) => {
      counter.current += 1
      const id = `toast-${counter.current}`
      const tone = toast.tone ?? 'info'
      if (tone === 'critical') haptic(reduced)
      setItems((list) => [{ ...toast, id, tone }, ...list].slice(0, MAX_VISIBLE))
      return id
    },
    [reduced],
  )

  const api = useMemo<ToastApi>(() => ({ push, dismiss, clear }), [push, dismiss, clear])

  return (
    <ToastContext value={api}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="ps-ui">
            <ul className="ps-toasts" aria-label={tr('toast.region')}>
              <AnimatePresence mode="popLayout" initial={false}>
                {items.map((item) => (
                  <ToastCard key={item.id} item={item} onDismiss={dismiss} />
                ))}
              </AnimatePresence>
            </ul>
          </div>,
          document.body,
        )}
    </ToastContext>
  )
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  const { t: tr } = useT()
  const t = useTransitions()
  const { id, tone, duration } = item
  const ms = duration ?? (tone === 'critical' ? 8000 : 5000)

  useEffect(() => {
    if (ms <= 0) return
    const timer = window.setTimeout(() => onDismiss(id), ms)
    return () => window.clearTimeout(timer)
  }, [id, ms, onDismiss])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_VELOCITY) onDismiss(id)
  }

  return (
    <m.li
      layout
      role={tone === 'critical' ? 'alert' : 'status'}
      className={cx('ps-toast', `ps-toast--${tone}`)}
      initial={{ opacity: 0, y: -24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={t.soft}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={onDragEnd}
    >
      <span className="ps-toast__icon">{ICONS[tone]}</span>
      <div className="ps-toast__main">
        <p className="ps-toast__title">{item.title}</p>
        {item.description && <p className="ps-toast__desc">{item.description}</p>}
        {item.action && (
          <Button
            variant="ghost"
            className="ps-toast__action"
            onClick={() => {
              item.action?.onClick()
              onDismiss(id)
            }}
          >
            {item.action.label}
          </Button>
        )}
      </div>
      <IconButton label={tr('toast.close')}icon={<X size={18} />} onClick={() => onDismiss(id)} />
    </m.li>
  )
}
