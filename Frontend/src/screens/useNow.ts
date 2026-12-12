import { useEffect, useState } from 'react'

/** Ceas local (setInterval) pentru countdown-uri; singura „stare” a view-urilor, fara retea. */
export function useNowMs(intervalMs = 1000, enabled = true): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs, enabled])
  return now
}
