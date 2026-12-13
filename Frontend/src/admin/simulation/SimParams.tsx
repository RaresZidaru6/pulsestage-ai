import { fmtNum } from '../format'
import type { SimParamsValue } from './simParamsState'

export interface SimParamsProps {
  value: SimParamsValue
  onChange: (next: SimParamsValue) => void
}

const pct = (v: number): string => `${fmtNum(v * 100, 0)}%`

/** Slidere pentru penetrare, respectare și stimulul Explorer. Fiecare schimbare relansează simularea (în părinte, cu debounce). */
export function SimParams({ value, onChange }: SimParamsProps) {
  const seedDriven = value.compliance === null
  return (
    <fieldset className="sim-params">
      <legend className="sim-params__legend">Parametri ipotetici</legend>

      <label className="sim-params__row" htmlFor="ad-sim-penetration">
        <span className="sim-params__name">Penetrarea aplicației</span>
        <output className="sim-params__value" htmlFor="ad-sim-penetration">{pct(value.penetration)}</output>
      </label>
      <input
        id="ad-sim-penetration"
        className="sim-params__range"
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value.penetration}
        aria-describedby="ad-sim-penetration-hint"
        onChange={(e) => onChange({ ...value, penetration: Number(e.target.value) })}
      />
      <p id="ad-sim-penetration-hint" className="sim-params__hint">Afectează doar redirecționările către zone mai libere.</p>

      <div className="sim-params__row">
        <label className="sim-params__name" htmlFor="ad-sim-compliance-auto">Respectarea recomandărilor din seed</label>
        <input
          id="ad-sim-compliance-auto"
          type="checkbox"
          checked={seedDriven}
          onChange={(e) => onChange({ ...value, compliance: e.target.checked ? null : 0.5 })}
        />
      </div>
      <label className="sim-params__row" htmlFor="ad-sim-compliance">
        <span className="sim-params__name">Respectarea</span>
        <output className="sim-params__value" htmlFor="ad-sim-compliance">{seedDriven ? 'ascunsă' : pct(value.compliance ?? 0)}</output>
      </label>
      <input
        id="ad-sim-compliance"
        className="sim-params__range"
        type="range"
        min={0}
        max={1}
        step={0.05}
        disabled={seedDriven}
        value={value.compliance ?? 0.5}
        onChange={(e) => onChange({ ...value, compliance: Number(e.target.value) })}
      />
      <p className="sim-params__hint">
        {seedDriven ? 'Rata reală de respectare e ascunsă în seed; nu o cunoaștem din date.' : 'Valoare manuală a ratei de respectare.'}
      </p>

      <label className="sim-params__row" htmlFor="ad-sim-uplift">
        <span className="sim-params__name">Stimul Explorer <em className="sim-params__tag">ipoteză</em></span>
        <output className="sim-params__value" htmlFor="ad-sim-uplift">{`+${fmtNum(value.uplift * 100, 0)} p.p.`}</output>
      </label>
      <input
        id="ad-sim-uplift"
        className="sim-params__range"
        type="range"
        min={0}
        max={0.3}
        step={0.01}
        value={value.uplift}
        aria-describedby="ad-sim-uplift-hint"
        onChange={(e) => onChange({ ...value, uplift: Number(e.target.value) })}
      />
      <p id="ad-sim-uplift-hint" className="sim-params__hint">Ipoteză: insigna de explorator crește respectarea cu această valoare. Nu e măsurată.</p>
    </fieldset>
  )
}
