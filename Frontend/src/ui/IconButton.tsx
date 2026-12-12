import { m, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children' | 'aria-label'> {
  /** Eticheta accesibila (obligatorie: butonul nu are text vizibil). */
  label: string
  icon: ReactNode
  variant?: 'ghost' | 'soft' | 'outline'
}

export function IconButton({ label, icon, variant = 'ghost', className, type = 'button', ...rest }: IconButtonProps) {
  const t = useTransitions()
  return (
    <m.button
      type={type}
      aria-label={label}
      title={label}
      className={cx('ps-iconbtn', variant !== 'ghost' && `ps-iconbtn--${variant}`, className)}
      whileTap={{ scale: 0.92 }}
      transition={t.snappy}
      {...rest}
    >
      {icon}
    </m.button>
  )
}
