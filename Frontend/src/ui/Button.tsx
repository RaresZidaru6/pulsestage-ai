import { m, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { cx } from './cx'
import { useTransitions } from './motion'

export type ButtonVariant = 'primary' | 'live' | 'secondary' | 'ghost' | 'danger'

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant
  size?: 'md' | 'lg'
  block?: boolean
  loading?: boolean
  icon?: ReactNode
  children?: ReactNode
}

/** Buton cu press `scale(.97)` (spring snappy). Tinta minima 44 px. */
export function Button({
  variant = 'primary',
  size = 'md',
  block,
  loading,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const t = useTransitions()
  const inactive = disabled || loading
  return (
    <m.button
      type={type}
      className={cx('ps-btn', `ps-btn--${variant}`, size === 'lg' && 'ps-btn--lg', block && 'ps-btn--block', className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      whileTap={inactive ? undefined : { scale: 0.97 }}
      transition={t.snappy}
      {...rest}
      onClick={loading ? undefined : rest.onClick}
    >
      {loading ? <span className={cx('ps-btn__spinner', t.reduced && 'is-static')} aria-hidden="true" /> : icon}
      {children}
    </m.button>
  )
}
