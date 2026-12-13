import { useState, type FormEvent } from 'react'
import { loginAdmin } from './api'
import { saveToken } from './session'

export interface LoginScreenProps {
  onLogin: (token: string) => void
}

/** Ecran de PIN pentru organizator. Tinte de 44 px, focus vizibil, mesaje în română. */
export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!pin.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const { token } = await loginAdmin(pin.trim())
      saveToken(token)
      onLogin(token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autentificarea nu a reușit.')
      setBusy(false)
    }
  }

  return (
    <main className="admin-login">
      <form className="admin-login__card" onSubmit={submit} aria-labelledby="admin-login-title">
        <p className="admin-login__brand">PulseStage</p>
        <h1 id="admin-login-title">Intrare organizator</h1>
        <p className="admin-login__hint">Introdu PIN-ul de organizator pentru a deschide panoul.</p>
        <label className="admin-login__label" htmlFor="admin-pin">PIN</label>
        <input
          id="admin-pin"
          className="admin-login__input"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={12}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? 'admin-pin-error' : undefined}
          autoFocus
        />
        {error && (
          <p id="admin-pin-error" className="admin-login__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="admin-btn admin-btn--primary admin-login__submit" disabled={busy || !pin.trim()}>
          {busy ? 'Se verifică…' : 'Intră'}
        </button>
      </form>
    </main>
  )
}
