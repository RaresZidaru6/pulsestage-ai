import { AnimatePresence, m, useDragControls, type PanInfo } from 'motion/react'
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'
import { useTransitions } from './motion'
import { useT } from '../i18n'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Peste 30% din inaltime sau cu viteza mare, tragerea in jos inchide sheet-ul. */
const CLOSE_RATIO = 0.3
const CLOSE_VELOCITY = 500

/**
 * Bottom sheet modal: drag-to-dismiss (doar din antet, ca sa nu intre in conflict cu scroll-ul),
 * focus trap, Esc, restaurare focus, fundal inert. Randat intr-un portal.
 */
export function Sheet({ open, onClose, title, description, children }: SheetProps) {
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className="ps-ui">
      <AnimatePresence>{open && <SheetPanel key="sheet" onClose={onClose} title={title} description={description}>{children}</SheetPanel>}</AnimatePresence>
    </div>,
    document.body,
  )
}

function SheetPanel({ onClose, title, description, children }: Omit<SheetProps, 'open'>) {
  const t = useTransitions()
  const { t: tr } = useT()
  const ref = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  const titleId = useId()
  const descId = useId()

  // Focus initial, fundal inert, blocare scroll, restaurare focus la inchidere.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      root?.removeAttribute('inert')
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab' || !ref.current) return
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) {
      event.preventDefault()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === ref.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const height = ref.current?.offsetHeight ?? 400
    if (info.offset.y > height * CLOSE_RATIO || info.velocity.y > CLOSE_VELOCITY) onClose()
  }

  return (
    <>
      <m.div
        className="ps-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={t.base}
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="ps-sheet-wrap">
        <m.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descId : undefined}
          tabIndex={-1}
          className="ps-sheet"
          initial={{ y: '100%', opacity: 0.4 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={t.soft}
          drag="y"
          dragListener={false}
          dragControls={controls}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.7 }}
          onDragEnd={onDragEnd}
          onKeyDown={onKeyDown}
        >
          <div className="ps-sheet__head" onPointerDown={(event) => controls.start(event)}>
            <span className="ps-sheet__grab" aria-hidden="true" />
            <div className="ps-sheet__bar">
              <h2 id={titleId} className="ps-sheet__title">
                {title}
              </h2>
              <IconButton label={tr('common.close')}icon={<X size={22} />} onClick={onClose} onPointerDown={(event) => event.stopPropagation()} />
            </div>
          </div>
          {description && (
            <p id={descId} className="ps-sheet__desc">
              {description}
            </p>
          )}
          <div className="ps-sheet__body">{children}</div>
        </m.div>
      </div>
    </>
  )
}
