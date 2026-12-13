import { useEffect, useRef } from 'react'

/** Ascultă tastatura la nivel de fereastră; handler-ul e mereu cel mai recent (fără re-înregistrare). */
export function useGlobalKeys(handler: (event: KeyboardEvent) => void): void {
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  }, [handler])

  useEffect(() => {
    const listener = (event: KeyboardEvent) => ref.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}

/** Câmpurile de text primesc tastele normal (A/R/J/K nu se interpretează acolo). */
export const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement || target instanceof HTMLSelectElement
}
