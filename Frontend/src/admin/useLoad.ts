import { useCallback, useEffect, useRef, useState } from 'react'
import { AdminAuthError, errorMessage } from './api'

export interface LoadState<T> {
  data: T | null
  error: string | null
  /** Momentul (ms) al ultimei încărcări reușite, pentru afișarea vechimii. */
  loadedAt: number | null
  reload: () => void
}

/** Proprietăți comune ale tab-urilor: token, ceas pentru vechime, declanșator de reîncărcare, ieșire la 401. */
export interface TabCommon {
  token: string
  now: number
  /** Se schimbă la fiecare reîmprospătare a dashboard-ului; tab-ul își reîncarcă datele. */
  trigger: number | null
  onAuthLost: () => void
}

/** Încarcă date pentru un tab: reîncarcă la schimbarea `trigger` sau la `reload()`. Ignoră răspunsurile vechi. */
export function useLoad<T>(load: () => Promise<T>, trigger: unknown, onAuthLost: () => void): LoadState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadedAt, setLoadedAt] = useState<number | null>(null)
  const [version, setVersion] = useState(0)
  const loadRef = useRef(load)
  const authRef = useRef(onAuthLost)

  useEffect(() => {
    loadRef.current = load
    authRef.current = onAuthLost
  })

  useEffect(() => {
    let alive = true
    loadRef.current()
      .then((next) => {
        if (!alive) return
        setData(next)
        setError(null)
        setLoadedAt(Date.now())
      })
      .catch((err: unknown) => {
        if (!alive) return
        if (err instanceof AdminAuthError) authRef.current()
        else setError(errorMessage(err))
      })
    return () => {
      alive = false
    }
  }, [trigger, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data, error, loadedAt, reload }
}
