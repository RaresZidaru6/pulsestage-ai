import { m, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { cx } from './cx'
import { useTransitions } from './motion'

interface CardBase {
  padding?: 'none' | 'md' | 'lg'
  /** Fara umbra (pentru carduri imbricate). */
  flat?: boolean
  /** Glow subtil „live” (vizibil in Night). */
  live?: boolean
  children?: ReactNode
}

export type CardProps = CardBase & Omit<HTMLMotionProps<'div'>, 'children'>
export type PressableCardProps = CardBase & Omit<HTMLMotionProps<'button'>, 'children'>

function classes({ padding = 'md', flat, live }: CardBase, className?: string): string {
  return cx('ps-card', padding === 'lg' && 'ps-card--pad-lg', padding === 'none' && 'ps-card--pad-none', flat && 'ps-card--flat', live && 'ps-card--live', className)
}

/** Card static (div). */
export function Card({ padding, flat, live, className, children, ...rest }: CardProps) {
  return (
    <m.div className={classes({ padding, flat, live }, className)} {...rest}>
      {children}
    </m.div>
  )
}

/** Card atins (button) cu press `scale(.97)`. */
export function PressableCard({ padding, flat, live, className, children, type = 'button', ...rest }: PressableCardProps) {
  const t = useTransitions()
  return (
    <m.button type={type} className={classes({ padding, flat, live }, className)} whileTap={{ scale: 0.97 }} transition={t.snappy} {...rest}>
      {children}
    </m.button>
  )
}
