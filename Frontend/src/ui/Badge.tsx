import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export type BadgeTone = 'accent' | 'live' | 'free' | 'mid' | 'high' | 'closed'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  /** Punct de stare (culoarea nu e singurul purtator de sens: textul ramane obligatoriu). */
  dot?: boolean
  children: ReactNode
}

/** Eticheta de stare (liber / mediu / aglomerat / inchis / live). */
export function Badge({ tone = 'accent', dot, className, children, ...rest }: BadgeProps) {
  return (
    <span className={cx('ps-badge', tone !== 'accent' && `ps-badge--${tone}`, className)} {...rest}>
      {dot && <span className="ps-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  )
}

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  icon?: ReactNode
  children: ReactNode
}

/** Eticheta neutra (categorie, zona, ora). */
export function Tag({ icon, className, children, ...rest }: TagProps) {
  return (
    <span className={cx('ps-tag', className)} {...rest}>
      {icon}
      {children}
    </span>
  )
}
