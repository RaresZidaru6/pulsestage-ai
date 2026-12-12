import { m } from 'motion/react'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface ProgressBarProps {
  /** 0–100. */
  value: number
  label: string
  tone?: 'accent' | 'free' | 'mid' | 'high' | 'live'
  /** Afiseaza valoarea ca procent langa eticheta. */
  showValue?: boolean
  className?: string
}

/** Bara de progres/ocupare animata (translateX, nu width). */
export function ProgressBar({ value, label, tone = 'accent', showValue = true, className }: ProgressBarProps) {
  const t = useTransitions()
  const clamped = Math.min(100, Math.max(0, value))
  return (
    <div className={cx('ps-progress', tone !== 'accent' && `ps-progress--${tone}`, className)}>
      <div className="ps-progress__top">
        <span className="ps-progress__label">{label}</span>
        {showValue && <span className="ps-progress__value ps-num">{Math.round(clamped)}%</span>}
      </div>
      <div className="ps-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}>
        <m.div className="ps-progress__fill" initial={false} animate={{ x: `${clamped - 100}%` }} transition={t.soft} />
      </div>
    </div>
  )
}
