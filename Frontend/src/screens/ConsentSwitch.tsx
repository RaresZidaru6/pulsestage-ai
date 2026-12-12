import { m } from 'motion/react'
import { useId } from 'react'
import { useTransitions } from '../ui/motion'
import './screens.css'

export interface ConsentSwitchProps {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  description?: string
}

/** Comutator accesibil (checkbox nativ cu aspect de switch), țintă ≥ 44 px. Opt-in: nu e niciodată bifat implicit de view. */
export function ConsentSwitch({ checked, onChange, label, description }: ConsentSwitchProps) {
  const id = useId()
  const t = useTransitions()
  return (
    <label className="ps-switch" htmlFor={id}>
      <input id={id} type="checkbox" role="switch" className="ps-switch__input" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="ps-switch__track" aria-hidden="true">
        <m.span className="ps-switch__thumb" animate={{ x: checked ? 22 : 0 }} transition={t.snappy} />
      </span>
      <span className="ps-switch__text">
        <span className="ps-switch__label">{label}</span>
        {description && <span className="ps-meta">{description}</span>}
      </span>
    </label>
  )
}
