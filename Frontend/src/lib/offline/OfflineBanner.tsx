import { WifiOff } from 'lucide-react'
import { useT } from '../../i18n'
import { formatAgoRo } from './format'
import './offline.css'

export interface OfflineBannerProps {
  active: boolean
  /** Momentul (ms) al ultimei stări primite; null dacă nu avem nimic salvat. */
  savedAt: number | null
  nowMs: number
}

/** Bannerul de vechime, vizibil doar când aplicația e offline. */
export function OfflineBanner({ active, savedAt, nowMs }: OfflineBannerProps) {
  const { t } = useT()
  if (!active) return null
  const text = savedAt === null ? t('offline.noData') : t('offline.lastState', { ago: formatAgoRo(savedAt, nowMs, t) })
  return (
    <div className="ps-offline-banner" role="status" aria-live="polite">
      <WifiOff size={18} aria-hidden="true" />
      <span>{text}</span>
    </div>
  )
}
