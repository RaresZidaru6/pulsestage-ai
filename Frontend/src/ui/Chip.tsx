import { m, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface ChipProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  selected?: boolean
  icon?: ReactNode
  children?: ReactNode
}

/** Chip selectabil (filtru). `aria-pressed` reflecta starea. */
export function Chip({ selected = false, icon, className, children, type = 'button', ...rest }: ChipProps) {
  const t = useTransitions()
  return (
    <m.button type={type} aria-pressed={selected} className={cx('ps-chip', className)} whileTap={{ scale: 0.97 }} transition={t.snappy} {...rest}>
      {icon}
      {children}
    </m.button>
  )
}
