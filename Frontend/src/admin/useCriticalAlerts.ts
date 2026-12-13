import { useEffect, useRef, useState } from 'react'
import type { Recommendation } from './types'

/** Starea permisiunii de notificări; „unsupported” dacă browserul nu are Notification API. */
export type AlertPermission = NotificationPermission | 'unsupported'

export const readAlertPermission = (): AlertPermission => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

/** Permisiunea se cere doar în urma unui clic al organizatorului (cerință a browserelor). */
export async function askAlertPermission(): Promise<AlertPermission> {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.requestPermission()
}

/**
 * Notificări desktop pentru recomandările critice noi, în așteptare.
 * Recomandările deja existente la încărcarea paginii nu declanșează alerte; fiecare id se notifică o singură dată.
 */
export function useCriticalAlerts(pending: Recommendation[], permission: AlertPermission, ready: boolean): void {
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!ready) return
    const critical = pending.filter((r) => r.priority === 'critical' && r.status === 'pending')
    if (seen.current === null) {
      // Prima încărcare: nu alertăm pentru ce există deja.
      seen.current = new Set(critical.map((r) => r.id))
      return
    }
    const fresh = critical.filter((r) => !seen.current?.has(r.id))
    fresh.forEach((r) => seen.current?.add(r.id))
    if (permission !== 'granted') return
    for (const rec of fresh) {
      const body = `${rec.zone} · ${rec.reason}`.slice(0, 140)
      const n = new Notification(`Recomandare critică: ${rec.title}`, { body, tag: rec.id })
      n.onclick = () => {
        window.focus()
        n.close()
      }
    }
  }, [pending, permission, ready])
}

/** Stare locală pentru butonul „Alerte”: permisiunea curentă, actualizată după cererea utilizatorului. */
export function useAlertPermission(): [AlertPermission, () => Promise<void>] {
  const [permission, setPermission] = useState<AlertPermission>(() => readAlertPermission())
  const request = async () => {
    setPermission(await askAlertPermission())
  }
  return [permission, request]
}
