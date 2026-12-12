import { LazyMotion, MotionConfig } from 'motion/react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { MotionPrefsContext, type MotionPrefs } from './motion'

const loadFeatures = () => import('./motionFeatures').then((mod) => mod.default)

/**
 * Radacina de miscare: `MotionConfig reducedMotion="user"` + LazyMotion (functiile
 * layout/drag se incarca intr-un chunk separat). `forcedReduced` simuleaza reduced motion
 * (folosit in /?ui=preview) si opreste animatiile CSS prin `data-motion="reduce"` pe <html>.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const [forcedReduced, setForcedReduced] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    if (forcedReduced) root.dataset.motion = 'reduce'
    else delete root.dataset.motion
    return () => {
      delete root.dataset.motion
    }
  }, [forcedReduced])

  const prefs = useMemo<MotionPrefs>(() => ({ forcedReduced, setForcedReduced }), [forcedReduced])

  return (
    <MotionPrefsContext value={prefs}>
      <MotionConfig reducedMotion={forcedReduced ? 'always' : 'user'}>
        <LazyMotion features={loadFeatures}>{children}</LazyMotion>
      </MotionConfig>
    </MotionPrefsContext>
  )
}
