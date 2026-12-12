import { m } from 'motion/react'
import type { ReactNode } from 'react'
import { illustrations, type IllustrationName } from '../assets/illustrations'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface EmptyStateProps {
  illustration: IllustrationName
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

/** Stare goala/eroare cu ilustratie proprie; intra cu fade + y 8→0. */
export function EmptyState({ illustration, title, description, action, className }: EmptyStateProps) {
  const t = useTransitions()
  const Art = illustrations[illustration]
  return (
    <m.div className={cx('ps-empty', className)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t.slow}>
      <Art className="ps-empty__art" />
      <h2 className="ps-empty__title">{title}</h2>
      {description && <p className="ps-empty__desc">{description}</p>}
      {action && <div className="ps-empty__action">{action}</div>}
    </m.div>
  )
}
