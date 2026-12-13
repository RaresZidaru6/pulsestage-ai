import { useCallback, useEffect, useState } from 'react'
import { fetchHealth } from './api'
import { Dashboard } from './Dashboard'
import { LoginScreen } from './LoginScreen'
import { clearToken, readToken } from './session'
import type { HealthInfo } from './types'
import './admin.css'

/**
 * Radacina dashboard-ului. Token '' = mod demo (ADMIN_PIN gol, backend deschis).
 * Fără PIN configurat în backend nu se cere login.
 */
export function AdminApp() {
  const [health, setHealth] = useState<HealthInfo | null>(null)
  const [healthFailed, setHealthFailed] = useState(false)
  const [token, setToken] = useState<string | null>(() => readToken())

  useEffect(() => {
    let alive = true
    fetchHealth()
      .then((h) => alive && setHealth(h))
      .catch(() => alive && setHealthFailed(true))
    return () => {
      alive = false
    }
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setToken(null)
  }, [])

  if (!health && !healthFailed) {
    return <main className="admin-splash" aria-busy="true">Se conectează panoul…</main>
  }

  const demo = health?.admin_auth === false
  if (!demo && !token) {
    return <LoginScreen onLogin={setToken} />
  }

  return <Dashboard token={demo ? '' : (token ?? '')} onAuthLost={logout} onLogout={logout} />
}
