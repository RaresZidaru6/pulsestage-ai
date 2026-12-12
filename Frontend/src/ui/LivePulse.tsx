import { cx } from './cx'

export interface LivePulseProps {
  label?: string
  /** Ascunde textul; ramane accesibil ca text doar pentru cititoare de ecran. */
  dotOnly?: boolean
  className?: string
}

/** Punct „live” cu inel care pulseaza (CSS keyframes, fara JS). Oprit la reduced motion. */
export function LivePulse({ label = 'Live', dotOnly, className }: LivePulseProps) {
  return (
    <span className={cx('ps-live', className)}>
      <span className="ps-live__dot" aria-hidden="true" />
      <span className={dotOnly ? 'ps-sr-only' : undefined}>{label}</span>
    </span>
  )
}
