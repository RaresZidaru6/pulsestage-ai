import { LayoutGroup, m } from 'motion/react'
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx'
import { useTransitions } from './motion'
import { rovingNext } from './roving'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  /** Ascunde textul (ramane ca aria-label). */
  iconOnly?: boolean
}

export interface SegmentedProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  className?: string
}

/** Control segmentat (radiogroup) cu „thumb” care alunecheaza (layoutId). */
export function Segmented<T extends string>({ options, value, onChange, ariaLabel, className }: SegmentedProps<T>) {
  const group = useId()
  const t = useTransitions()
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(0, options.findIndex((o) => o.value === value))

  const onKeyDown = (event: KeyboardEvent) => {
    const next = rovingNext(event, options.length, current)
    if (next === null) return
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <LayoutGroup id={group}>
      <div role="radiogroup" aria-label={ariaLabel} className={cx('ps-seg', className)} onKeyDown={onKeyDown}>
        {options.map((option, index) => {
          const checked = option.value === value
          return (
            <button
              key={option.value}
              ref={(node) => {
                refs.current[index] = node
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={option.iconOnly ? option.label : undefined}
              tabIndex={checked ? 0 : -1}
              className="ps-seg__opt"
              onClick={() => onChange(option.value)}
            >
              {checked && <m.span layoutId="ps-seg-thumb" className="ps-seg__thumb" transition={t.snappy} />}
              <span className="ps-seg__label">
                {option.icon}
                {!option.iconOnly && option.label}
              </span>
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
