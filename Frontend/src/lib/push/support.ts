/**
 * Feature detection pentru Web Push. Push cere service worker, PushManager, Notification
 * și un context securizat (HTTPS sau localhost). Fără ele, opțiunea nu apare deloc.
 */
export type PushSupportReason = 'ok' | 'no-service-worker' | 'no-push-manager' | 'no-notification' | 'insecure-context'

export interface PushSupport {
  supported: boolean
  reason: PushSupportReason
}

export function detectPushSupport(): PushSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { supported: false, reason: 'no-service-worker' }
  }
  if (!window.isSecureContext) return { supported: false, reason: 'insecure-context' }
  if (!('serviceWorker' in navigator)) return { supported: false, reason: 'no-service-worker' }
  if (!('PushManager' in window)) return { supported: false, reason: 'no-push-manager' }
  if (!('Notification' in window)) return { supported: false, reason: 'no-notification' }
  return { supported: true, reason: 'ok' }
}
