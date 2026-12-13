/**
 * Înregistrarea service worker-ului. Doar în producție (în dev nu ținem cache-ul în calea modificărilor).
 * `onUpdate` se apelează o singură dată când o versiune nouă a fost instalată peste una existentă.
 */
let registered = false

export function registerServiceWorker(onUpdate: () => void): void {
  if (registered || !import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  registered = true

  const run = () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const next = reg.installing
          if (!next) return
          next.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) onUpdate()
          })
        })
      })
      .catch(() => undefined)
  }

  if (document.readyState === 'complete') run()
  else window.addEventListener('load', run, { once: true })
}
