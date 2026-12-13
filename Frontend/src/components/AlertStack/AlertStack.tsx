import { AnimatePresence, m, type PanInfo } from 'motion/react'
import { AlertTriangle, Info, OctagonAlert, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../ui/Button'
import { IconButton } from '../../ui/IconButton'
import { cx } from '../../ui/cx'
import { haptic, useReduced, useTransitions } from '../../ui/motion'
import type { AlertItem, AlertSeverity } from '../../screens/common.types'
import { formatAgo } from '../../screens/format'
import { useT } from '../../i18n'
import './AlertStack.css'

export interface AlertStackProps {
  alerts: ReadonlyArray<AlertItem>
  onDismiss: (id: string) => void
  /** Dacă e dat, alertele cu `zoneId` primesc butonul „Pe hartă”. */
  onShowOnMap?: (zoneId: string) => void
  className?: string
}

const SWIPE_DISTANCE = 80
const SWIPE_VELOCITY = 500
const RANK: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 }
const ICON: Record<AlertSeverity, ReactNode> = {
  info: <Info size={20} aria-hidden="true" />,
  warning: <AlertTriangle size={20} aria-hidden="true" />,
  critical: <OctagonAlert size={20} aria-hidden="true" />,
}
const SEVERITY_KEY = { info: 'alerts.sevInfo', warning: 'alerts.sevWarning', critical: 'alerts.sevCritical' } as const

/**
 * Stivă de alerte: o alertă extinsă (cea mai gravă, apoi cea mai nouă), contor „+N” care le deschide pe toate,
 * swipe lateral pentru închidere, vibrație scurtă la alertele critice noi (dacă e suportată și nu e reduced motion).
 */
export function AlertStack({ alerts, onDismiss, onShowOnMap, className }: AlertStackProps) {
  const { t } = useT()
  const [expanded, setExpanded] = useState(false)
  const reduced = useReduced()
  const seen = useRef<Set<string>>(new Set())

  const sorted = [...alerts].sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.ageSec - b.ageSec)
  const visible = expanded ? sorted : sorted.slice(0, 1)
  const extra = sorted.length - 1

  useEffect(() => {
    for (const alert of alerts) {
      if (!seen.current.has(alert.id)) {
        seen.current.add(alert.id)
        if (alert.severity === 'critical') haptic(reduced)
      }
    }
  }, [alerts, reduced])

  if (sorted.length === 0) return null
  return (
    <section className={cx('ps-alerts', className)} aria-label={t('alerts.region')}>
      <ul className="ps-alerts__list">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((alert, index) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onDismiss={onDismiss}
              onShowOnMap={onShowOnMap}
              toggle={
                index === 0 && extra > 0 ? (
                  <Button variant="secondary" className="ps-alert__more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
                    {expanded ? t('alerts.first') : `+${extra}`}
                    <span className="ps-sr-only">{expanded ? t('alerts.lessSr') : t(extra === 1 ? 'alerts.moreOne' : 'alerts.moreMany')}</span>
                  </Button>
                ) : null
              }
            />
          ))}
        </AnimatePresence>
      </ul>
    </section>
  )
}

function AlertCard({ alert, onDismiss, onShowOnMap, toggle }: { alert: AlertItem; onDismiss: (id: string) => void; onShowOnMap?: (zoneId: string) => void; toggle?: ReactNode }) {
  const motion = useTransitions()
  const { t } = useT()
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_VELOCITY) onDismiss(alert.id)
  }
  return (
    <m.li
      layout
      role={alert.severity === 'critical' ? 'alert' : 'status'}
      className={cx('ps-alert', `ps-alert--${alert.severity}`)}
      initial={{ opacity: 0, y: -16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={motion.soft}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={onDragEnd}
    >
      <span className="ps-alert__icon">{ICON[alert.severity]}</span>
      <div className="ps-alert__main">
        <p className="ps-alert__title">
          <span className="ps-alert__sev">{t(SEVERITY_KEY[alert.severity])}</span> {alert.title}
        </p>
        {alert.description && <p className="ps-alert__desc">{alert.description}</p>}
        <div className="ps-alert__foot">
          <span className="ps-alert__age">{formatAgo(alert.ageSec)}</span>
          {alert.zoneId && onShowOnMap && (
            <Button variant="ghost" className="ps-alert__action" onClick={() => onShowOnMap(alert.zoneId as string)}>
              {t('alerts.onMap')}
            </Button>
          )}
          {toggle && <span className="ps-alert__toggle">{toggle}</span>}
        </div>
      </div>
      <IconButton label={t('alerts.close')}icon={<X size={18} />} onClick={() => onDismiss(alert.id)} />
    </m.li>
  )
}
