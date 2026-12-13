import './autopilot.css'
import { AUTOPILOT_HINT, AUTOPILOT_STEPS, type AutopilotPhase } from './autopilot'

export interface AutopilotBarProps {
  phase: AutopilotPhase
  stepIndex: number
  pendingCount: number
  onContinue: () => void
  onStop: () => void
}

/** Subtitrarea autopilotului: ce se întâmplă acum și ce trebuie aprobat (aprobarea e mereu manuală). */
export function AutopilotBar({ phase, stepIndex, pendingCount, onContinue, onStop }: AutopilotBarProps) {
  if (phase === 'off') return null
  const step = AUTOPILOT_STEPS[Math.min(stepIndex, AUTOPILOT_STEPS.length - 1)]
  const waiting = phase === 'await'
  return (
    <section className="ad-autopilot" aria-label="Autopilot demo">
      <p className="ad-autopilot__text" role="status" aria-live="polite">
        {phase === 'done' ? 'Autopilotul a terminat cele 4 scenarii. Rezultatele sunt simulate, nu date reale.' : step.subtitle}
      </p>
      {waiting && (
        <p className="ad-autopilot__ask">
          {`Acum aprobă: ${pendingCount} ${pendingCount === 1 ? 'recomandare în coadă' : 'recomandări în coadă'}. ${AUTOPILOT_HINT}`}
        </p>
      )}
      <div className="ad-autopilot__actions">
        {waiting && (
          <button type="button" className="ad-btn ad-btn--primary" onClick={onContinue}>
            Continuă
          </button>
        )}
        {(phase === 'running' || waiting) && (
          <button type="button" className="ad-btn" onClick={onStop}>
            Oprește
          </button>
        )}
        {phase === 'done' && (
          <button type="button" className="ad-btn" onClick={onStop}>
            Închide
          </button>
        )}
      </div>
    </section>
  )
}

export interface ResetConfirmProps {
  onConfirm: () => void
  onCancel: () => void
  busy: boolean
}

/** Confirmare explicită înainte de resetul complet (șterge deciziile și recomandările din sesiune). */
export function ResetConfirm({ onConfirm, onCancel, busy }: ResetConfirmProps) {
  return (
    <section className="ad-autopilot ad-autopilot--danger" aria-label="Confirmare reset">
      <p className="ad-autopilot__text">
        Resetezi tot la datele seed? Se pierd recomandările, deciziile și ceasul curent. Acțiunea nu poate fi anulată.
      </p>
      <div className="ad-autopilot__actions">
        <button type="button" className="ad-btn ad-btn--primary" onClick={onConfirm} disabled={busy}>
          {busy ? 'Se resetează…' : 'Da, resetează'}
        </button>
        <button type="button" className="ad-btn" onClick={onCancel} disabled={busy}>
          Anulează
        </button>
      </div>
    </section>
  )
}
