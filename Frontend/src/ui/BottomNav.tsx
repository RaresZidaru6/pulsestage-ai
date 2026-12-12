import { LayoutGroup, m } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { cx } from './cx'
import { useTransitions } from './motion'

export interface BottomNavItem<T extends string> {
  id: T
  label: string
  icon: ReactNode
  /** Numar afisat ca insigna (ex. alerte necitite). */
  badge?: number
}

export interface BottomNavProps<T extends string> {
  items: ReadonlyArray<BottomNavItem<T>>
  value: T
  onChange: (id: T) => void
  ariaLabel?: string
  /** Fixat jos pe ecran (implicit: in flux, ca sa fie usor de compus). */
  fixed?: boolean
  className?: string
}

/** Navigare inferioara: indicatorul alunecheaza intre taburi (layoutId), iconita activa face bounce. */
export function BottomNav<T extends string>({ items, value, onChange, ariaLabel = 'Navigare principală', fixed, className }: BottomNavProps<T>) {
  const group = useId()
  const t = useTransitions()
  return (
    <LayoutGroup id={group}>
      <nav aria-label={ariaLabel} className={cx('ps-nav', fixed && 'ps-nav--fixed', className)}>
        <ul className="ps-nav__list">
          {items.map((item) => {
            const active = item.id === value
            return (
              <li key={item.id} className="ps-nav__item">
                <button type="button" className="ps-nav__btn" aria-current={active ? 'page' : undefined} onClick={() => onChange(item.id)}>
                  {active && <m.span layoutId="ps-nav-indicator" className="ps-nav__indicator" transition={t.snappy} />}
                  <m.span className="ps-nav__icon" animate={active ? { scale: [1, 1.2, 1] } : { scale: 1 }} transition={active ? { duration: 0.32, ease: 'easeOut' } : t.fast}>
                    {item.icon}
                    {item.badge ? (
                      <span className="ps-nav__badge" aria-hidden="true">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    ) : null}
                  </m.span>
                  <span className="ps-nav__label">{item.label}</span>
                  {item.badge ? <span className="ps-sr-only">{`, ${item.badge} noi`}</span> : null}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </LayoutGroup>
  )
}
