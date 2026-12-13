import { useCallback, useEffect, useState } from 'react'
import { detectPushSupport } from '../lib/push/support'
import { PushUnavailableError, fetchVapidKey, removeSubscription, saveSubscription, vapidKeyToBytes } from '../lib/push/client'

/**
 * Opt-in explicit pentru notificări push (anunțuri publice aprobate).
 * `visible` e false dacă browserul nu suportă push, nu e context securizat sau serverul l-a dezactivat;
 * în acel caz UI-ul nu afișează opțiunea, iar aplicația funcționează normal.
 */
export type PushStatus = 'checking' | 'off' | 'on' | 'denied' | 'busy' | 'error' | 'unavailable'

export interface PushHook {
  visible: boolean
  status: PushStatus
  error: string | null
  enable: () => Promise<void>
  disable: () => Promise<void>
}

const MSG_DENIED = 'Notificările sunt blocate în setările browserului.'
const MSG_FAILED = 'Nu am putut activa notificările. Încearcă din nou.'

export function usePush(): PushHook {
  const [status, setStatus] = useState<PushStatus>('checking')
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState(() => detectPushSupport().supported)
  const [vapidKey, setVapidKey] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    if (!detectPushSupport().supported) return undefined
    ;(async () => {
      try {
        const { public_key } = await fetchVapidKey()
        const reg = await navigator.serviceWorker.getRegistration()
        if (!alive) return
        if (!reg) {
          setVisible(false) // service worker-ul nu e înregistrat (ex. dev): fără push
          return
        }
        const sub = await reg.pushManager.getSubscription()
        if (!alive) return
        setVapidKey(public_key)
        setVisible(true)
        setStatus(sub ? 'on' : Notification.permission === 'denied' ? 'denied' : 'off')
      } catch (err) {
        if (!alive) return
        setVisible(false)
        if (!(err instanceof PushUnavailableError)) setStatus('unavailable')
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const enable = useCallback(async () => {
    if (!vapidKey) return
    setStatus('busy')
    setError(null)
    try {
      const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
      if (permission !== 'granted') {
        setStatus('denied')
        setError(MSG_DENIED)
        return
      }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyToBytes(vapidKey) })
      const json = sub.toJSON()
      const p256dh = json.keys?.p256dh
      const auth = json.keys?.auth
      if (!json.endpoint || !p256dh || !auth) {
        await sub.unsubscribe()
        throw new Error('subscription-incomplete')
      }
      try {
        await saveSubscription({ endpoint: json.endpoint, keys: { p256dh, auth } })
      } catch {
        await sub.unsubscribe() // nu rămânem cu un abonament local pe care serverul nu-l cunoaște
        throw new Error('save')
      }
      setStatus('on')
    } catch {
      setStatus('error')
      setError(MSG_FAILED)
    }
  }, [vapidKey])

  const disable = useCallback(async () => {
    setStatus('busy')
    setError(null)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        const endpoint = sub.endpoint
        await sub.unsubscribe()
        await removeSubscription(endpoint).catch(() => undefined) // abonamentul expiră oricum prin retenție
      }
      setStatus('off')
    } catch {
      setStatus('error')
      setError(MSG_FAILED)
    }
  }, [])

  return { visible, status, error, enable, disable }
}
