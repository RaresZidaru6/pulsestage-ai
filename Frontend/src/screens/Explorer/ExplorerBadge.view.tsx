import { m } from 'motion/react'
import { Award } from 'lucide-react'
import { useT } from '../../i18n'
import { ProgressBar } from '../../ui'
import { useTransitions } from '../../ui/motion'
import type { ExplorerBadgeView } from '../common.types'
import '../screens.css'

/** Insigna Explorer: nivelul, progresul spre următorul și regula. Animația de deblocare doar pe transform/opacity. */
export function ExplorerBadgeCard({ badge }: { badge: ExplorerBadgeView }) {
  const t = useTransitions()
  const { t: tr } = useT()
  const pct = badge.nextAt ? Math.min(100, (badge.choices / badge.nextAt) * 100) : 100
  const progress = badge.nextName && badge.nextAt !== null ? tr('badge.progress', { n: badge.choices, next: badge.nextName }) : tr('badge.max')
  return (
    <section className="ps-badge" aria-label={tr('badge.title')}>
      {/* La fiecare schimbare de nivel, medalia se reface (scale/opacity); la mișcare redusă doar apare. */}
      <m.span
        key={badge.level}
        className="ps-badge__medal"
        aria-hidden="true"
        initial={t.reduced ? false : { opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={t.snappy}
      >
        <Award size={28} />
      </m.span>
      <div className="ps-badge__body">
        <p className="ps-eyebrow">{tr('badge.title')}</p>
        <p className="ps-badge__name">{badge.levelName ?? tr('badge.none')}</p>
        <ProgressBar label={progress} value={pct} showValue={false} tone="accent" />
        <p className="ps-meta">{progress}</p>
        <p className="ps-meta">{tr('badge.hint')}</p>
      </div>
    </section>
  )
}
