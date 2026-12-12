import { AnimatePresence, LayoutGroup, m } from 'motion/react'
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { dur, easeOut, useReduced, useTransitions } from './motion'
import { rovingNext } from './roving'

export interface TabItem<T extends string> {
  id: T
  label: string
}

export interface TabsProps<T extends string> {
  tabs: ReadonlyArray<TabItem<T>>
  value: T
  onChange: (id: T) => void
  ariaLabel: string
  /** Continutul tabului activ: intra cu opacity de la 0 la 1 si y de la 8 la 0 (320 ms). */
  children?: ReactNode
  className?: string
}

export function Tabs<T extends string>({ tabs, value, onChange, ariaLabel, children, className }: TabsProps<T>) {
  const uid = useId()
  const t = useTransitions()
  const reduced = useReduced()
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(0, tabs.findIndex((tab) => tab.id === value))

  const onKeyDown = (event: KeyboardEvent) => {
    const next = rovingNext(event, tabs.length, current)
    if (next === null) return
    onChange(tabs[next].id)
    refs.current[next]?.focus()
  }

  return (
    <div className={className}>
      <LayoutGroup id={uid}>
        <div role="tablist" aria-label={ariaLabel} className="ps-tabs__list" onKeyDown={onKeyDown}>
          {tabs.map((tab, index) => {
            const selected = tab.id === value
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  refs.current[index] = node
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`${uid}-panel`}
                tabIndex={selected ? 0 : -1}
                className="ps-tabs__tab"
                onClick={() => onChange(tab.id)}
              >
                {tab.label}
                {selected && <m.span layoutId="ps-tabs-bar" className="ps-tabs__bar" transition={t.snappy} />}
              </button>
            )
          })}
        </div>
      </LayoutGroup>
      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${value}`} className="ps-tabs__panel">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={value}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: reduced ? t.base : { duration: dur.slow, ease: easeOut } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
          >
            {children}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
