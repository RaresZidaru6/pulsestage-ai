import type { Transition } from 'motion/react'
import { createContext, useContext } from 'react'
import { useReducedMotion } from 'motion/react'

/**
 * Limbajul de miscare PulseStage (vezi design.md).
 * Animam doar transform si opacity (plus pathLength pe SVG).
 */

/** Durate in secunde (oglindite in tokens.css ca --ps-dur-*). */
export const dur = { fast: 0.12, base: 0.2, slow: 0.32 } as const

/** Plafonul duratei cand reduced motion e activ. */
export const REDUCED_MAX = 0.12

export const easeOut: [number, number, number, number] = [0.2, 0.8, 0.2, 1]

export const spring = {
  snappy: { type: 'spring', stiffness: 420, damping: 32 },
  soft: { type: 'spring', stiffness: 260, damping: 28 },
} as const satisfies Record<string, Transition>

export const tween = {
  fast: { duration: dur.fast, ease: easeOut },
  base: { duration: dur.base, ease: easeOut },
  slow: { duration: dur.slow, ease: easeOut },
} as const satisfies Record<string, Transition>

/** Tranzitie de rezerva pentru reduced motion: fade scurt, fara spring. */
export const reducedFade: Transition = { duration: REDUCED_MAX, ease: 'linear' }

/** Preferinte de miscare: sistemul + suprascrierea manuala (previzualizare). */
export interface MotionPrefs {
  forcedReduced: boolean
  setForcedReduced: (value: boolean) => void
}

export const MotionPrefsContext = createContext<MotionPrefs>({
  forcedReduced: false,
  setForcedReduced: () => undefined,
})

export function useMotionPrefs(): MotionPrefs {
  return useContext(MotionPrefsContext)
}

/** true cand animatiile trebuie reduse (sistem sau suprascriere manuala). */
export function useReduced(): boolean {
  const system = useReducedMotion()
  const { forcedReduced } = useMotionPrefs()
  return forcedReduced || system === true
}

export interface Transitions {
  reduced: boolean
  snappy: Transition
  soft: Transition
  fast: Transition
  base: Transition
  slow: Transition
}

/** Tranzitii adaptate: in reduced motion devin fade <= 120 ms. */
export function useTransitions(): Transitions {
  const reduced = useReduced()
  if (reduced) {
    return { reduced, snappy: reducedFade, soft: reducedFade, fast: reducedFade, base: reducedFade, slow: reducedFade }
  }
  return { reduced, snappy: spring.snappy, soft: spring.soft, fast: tween.fast, base: tween.base, slow: tween.slow }
}

/** Vibratie scurta pentru alerte critice, doar daca e suportata si nu e reduced motion. */
export function haptic(reduced: boolean, ms = 12): void {
  if (reduced) return
  // Chrome blocheaza vibratia (si logheaza eroare) pana la prima atingere a utilizatorului.
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  navigator.vibrate(ms)
}
