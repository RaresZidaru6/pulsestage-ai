import { useEffect, useId, useState, type ReactNode } from 'react'
import { StaffApiError } from './api'
import { STAFF_ZONES } from './zones'

/** Mesaj românesc pentru o eroare de rețea sau de server. */
export function errorText(err: unknown): string {
  if (err instanceof StaffApiError && err.status === 0) return 'Fără conexiune la server.'
  if (err instanceof Error) return err.message
  return 'A apărut o eroare neașteptată.'
}

/** Vechimea unei cifre („actualizat acum 40 s”), reactualizată în fiecare secundă. */
export function AgeLabel({ at, prefix = 'Actualizat' }: { at: number | null; prefix?: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  if (at === null) return <span className="st-age">Fără date</span>
  const s = Math.max(0, Math.round((now - at) / 1000))
  const text = s < 60 ? `${s} s` : `${Math.round(s / 60)} min`
  return <span className="st-age">{`${prefix} acum ${text}`}</span>
}

export function ZoneSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const id = useId()
  return (
    <div className="st-field">
      <label htmlFor={id} className="st-label">Zonă</label>
      <select id={id} className="st-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {STAFF_ZONES.map((z) => (
          <option key={z.id} value={z.id}>
            {z.name}
          </option>
        ))}
      </select>
    </div>
  )
}

export interface OptionGroupProps<T extends string> {
  label: string
  options: ReadonlyArray<{ id: T; label: string }>
  value: T
  onChange: (value: T) => void
}

/** Grup de butoane mari (radio), ținte de cel puțin 44 px. */
export function OptionGroup<T extends string>({ label, options, value, onChange }: OptionGroupProps<T>): ReactNode {
  return (
    <div className="st-field" role="radiogroup" aria-label={label}>
      <span className="st-label">{label}</span>
      <div className="st-options">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            className={value === o.id ? 'st-option st-option--on' : 'st-option'}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
