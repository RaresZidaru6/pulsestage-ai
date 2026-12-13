import { useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import { login } from '../api'
import { OptionGroup, ZoneSelect, errorText } from '../controls'
import { STAFF_ROLES } from '../zones'
import type { StaffRole, StaffSession } from '../types'

export interface LoginScreenProps {
  /** `null` = serverul nu a răspuns încă (sau e offline). */
  authRequired: boolean | null
  initial: StaffSession | null
  notice: string | null
  onDone: (session: StaffSession) => void
}

export function LoginScreen({ authRequired, initial, notice, onDone }: LoginScreenProps) {
  const needPin = authRequired !== false
  const [pin, setPin] = useState('')
  const [zoneId, setZoneId] = useState(initial?.zoneId ?? 'main_stage')
  const [role, setRole] = useState<StaffRole>(initial?.role ?? 'paza')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (needPin) {
        const r = await login(pin.trim())
        const auth = r.auth_required
        onDone({ zoneId, role, token: r.token || null, authRequired: auth })
      } else {
        onDone({ zoneId, role, token: null, authRequired: false })
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const pinOk = !needPin || pin.trim().length >= 4

  return (
    <form className="st-login" onSubmit={(e) => void submit(e)}>
      <header className="st-login__head">
        <p className="st-kicker">PulseStage · Staff</p>
        <h1 className="st-h1">Intră în tură</h1>
        {notice ? <p className="st-notice" role="alert">{notice}</p> : null}
        {authRequired === null ? (
          <p className="st-muted" role="status">Nu am putut verifica serverul. Dacă ai deja intrat, folosește ultima sesiune.</p>
        ) : null}
      </header>

      {needPin ? (
        <div className="st-field">
          <label htmlFor="staff-pin" className="st-label">PIN</label>
          <input
            id="staff-pin"
            className="st-input st-input--pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={12}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            required
          />
        </div>
      ) : null}

      <ZoneSelect value={zoneId} onChange={setZoneId} />
      <OptionGroup<StaffRole> label="Rol" options={STAFF_ROLES} value={role} onChange={setRole} />

      {error ? <p className="st-error" role="alert">{error}</p> : null}

      <Button type="submit" variant="live" size="lg" block loading={busy} disabled={!pinOk || busy}>
        Intră în tură
      </Button>
    </form>
  )
}
