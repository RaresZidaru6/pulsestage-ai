import { useState } from 'react'
import { BellRing, Ticket } from 'lucide-react'
import { useT } from '../../i18n'
import { Button, Card, Chip, Tag } from '../../ui'
import { haptic, useReduced } from '../../ui/motion'
import type { ApiErrorKind } from '../../lib/api/client'
import { updatedAgoLower } from '../format'
import type { QueueCardProps } from './Queue.types'
import '../screens.css'

const ERROR_KEY = {
  notFound: 'queue.errNotFound',
  full: 'queue.errUnknown',
  rateLimited: 'queue.errRateLimited',
  network: 'queue.errNetwork',
  unknown: 'queue.errUnknown',
} as const satisfies Record<ApiErrorKind, string>

/** Card „Coadă la mâncare” din tab-ul Acum: iei bon, vezi poziția și ETA-ul cu interval. */
export function QueueCard({ foodZones, ticket, pending, error, onTake, onForget }: QueueCardProps) {
  const { t } = useT()
  const reduced = useReduced()
  const [zoneId, setZoneId] = useState<string | null>(null)
  const selected = foodZones.find((z) => z.id === zoneId) ?? foodZones[0] ?? null

  if (ticket === null) {
    return (
      <Card padding="lg">
        <div className="ps-stack">
          <p className="ps-eyebrow">{t('queue.title')}</p>
          <p className="ps-meta">{t('queue.intro')}</p>
          <div className="ps-quick" role="group" aria-label={t('queue.zoneLabel')}>
            {foodZones.map((z) => (
              <Chip key={z.id} selected={selected?.id === z.id} disabled={pending} onClick={() => setZoneId(z.id)}>
                {z.name}
              </Chip>
            ))}
          </div>
          <Button
            block
            variant="live"
            disabled={pending || selected === null}
            loading={pending}
            icon={<Ticket size={18} aria-hidden="true" />}
            onClick={() => {
              haptic(reduced)
              if (selected) onTake(selected.id)
            }}
          >
            {t('queue.take')}
          </Button>
          {error ? <p className="ps-note ps-note--warn" role="status">{t(ERROR_KEY[error])}</p> : null}
        </div>
      </Card>
    )
  }

  const called = ticket.status === 'called'
  return (
    <Card live={called} padding="lg">
      <div className="ps-stack" aria-live="polite">
        <div className="ps-between">
          <p className="ps-eyebrow">{t('queue.ticket', { n: ticket.number })}</p>
          <Tag>{called ? t('queue.called') : t('queue.waiting')}</Tag>
        </div>
        <p className="ps-meta">{ticket.zoneName}</p>
        {called ? (
          <>
            <h4 className="ps-next__artist"><BellRing size={20} aria-hidden="true" /> {t('queue.calledTitle')}</h4>
            <p className="ps-meta">{t('queue.calledText', { n: ticket.number })}</p>
          </>
        ) : (
          <>
            <p className="ps-zone__pct ps-num">{t('queue.position', { n: ticket.position })}</p>
            <p className="ps-meta ps-num">{t('queue.eta', { low: ticket.etaLow, high: ticket.etaHigh })}</p>
            {ticket.updatedAgoSec !== null ? <p className="ps-meta">{updatedAgoLower(ticket.updatedAgoSec)}</p> : null}
            <p className="ps-meta">{t('queue.updates')}</p>
          </>
        )}
        {error ? <p className="ps-note ps-note--warn" role="status">{t(ERROR_KEY[error])}</p> : null}
        {called || error === 'notFound' ? (
          <Button variant="ghost" onClick={onForget}>{t('queue.forget')}</Button>
        ) : null}
      </div>
    </Card>
  )
}
