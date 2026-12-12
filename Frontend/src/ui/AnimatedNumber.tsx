import { animate, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cx } from './cx'
import { useReduced } from './motion'

export interface AnimatedNumberProps {
  value: number
  /** Formatare (implicit: numar intreg). */
  format?: (value: number) => string
  /** Durata animatiei in secunde (implicit 0,6). */
  duration?: number
  className?: string
}

const defaultFormat = (value: number) => String(Math.round(value))

/**
 * Numar care animeaza intre valori (nu sare). Textul vizual e `aria-hidden`; cititoarele de ecran
 * primesc doar valoarea finala, ca sa nu fie citit fiecare cadru intermediar.
 */
export function AnimatedNumber({ value, format = defaultFormat, duration = 0.6, className }: AnimatedNumberProps) {
  const reduced = useReduced()
  const node = useRef<HTMLSpanElement>(null)
  const motionValue = useMotionValue(value)
  const formatRef = useRef(format)
  // Textul initial e fix: dupa montare il scrie doar animatia (React nu-l mai atinge).
  const [initialText] = useState(() => format(value))

  useEffect(() => {
    formatRef.current = format
  })

  useEffect(() => {
    const unsubscribe = motionValue.on('change', (latest) => {
      if (node.current) node.current.textContent = formatRef.current(latest)
    })
    return unsubscribe
  }, [motionValue])

  useEffect(() => {
    if (reduced) {
      motionValue.set(value)
      return
    }
    const controls = animate(motionValue, value, { duration, ease: [0.2, 0.8, 0.2, 1] })
    return () => controls.stop()
  }, [value, reduced, duration, motionValue])

  return (
    <span className={cx('ps-num', className)}>
      <span ref={node} aria-hidden="true">
        {initialText}
      </span>
      <span className="ps-sr-only">{format(value)}</span>
    </span>
  )
}
