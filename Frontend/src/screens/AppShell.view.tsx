import { AnimatePresence, m, type Variants } from 'motion/react'
import { CalendarDays, LifeBuoy, Map as MapIcon, MessageCircle, Settings, Zap } from 'lucide-react'
import { AlertStack } from '../components/AlertStack'
import { Badge, BottomNav, IconButton, LivePulse, type BottomNavItem } from '../ui'
import { useTransitions } from '../ui/motion'
import type { AppShellProps, AppTab } from './AppShell.types'
import { useDirection } from './useDirection'
import type { ConnectionInfo } from './common.types'
import { formatAgo } from './format'
import './screens.css'

const slide = (offset: number): Variants => ({
  enter: (d: number) => ({ opacity: 0, x: d * offset }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: -d * offset }),
})

const TAB_ORDER: ReadonlyArray<AppTab> = ['now', 'chat', 'map', 'lineup']

/** Indicator de conexiune: starea e mereu text (nu doar culoare) + vechimea ultimelor date. */
function ConnectionStatus({ connection }: { connection: ConnectionInfo }) {
  const age = `date de ${formatAgo(connection.ageSec)}`
  return (
    <p className="ps-conn" role="status" aria-live="polite">
      {connection.state === 'live' && <LivePulse />}
      {connection.state === 'reconnecting' && <Badge tone="mid" dot>Se reconectează…</Badge>}
      {connection.state === 'polling' && <Badge dot>Actualizare periodică</Badge>}
      {connection.state === 'offline' && <Badge tone="closed" dot>Offline</Badge>}
      <span className="ps-conn__age">{connection.state === 'offline' ? `ultimele ${age}` : age}</span>
    </p>
  )
}

/** Cadrul aplicației: antet cu conexiune și zonă, alerte compacte, conținut cu tranziții direcționale, BottomNav cu 4 tab-uri. */
export function AppShellView({ tab, onTabChange, children, connection, alerts, onDismissAlert, onAlertShowOnMap, locations, locationId, onLocationChange, onOpenHelp, onOpenSettings, badges }: AppShellProps) {
  const t = useTransitions()
  const direction = useDirection(TAB_ORDER.indexOf(tab))
  const offset = t.reduced ? 0 : 24

  const items: BottomNavItem<AppTab>[] = [
    { id: 'now', label: 'Acum', icon: <Zap size={22} aria-hidden="true" />, badge: badges?.now },
    { id: 'chat', label: 'Chat', icon: <MessageCircle size={22} aria-hidden="true" />, badge: badges?.chat },
    { id: 'map', label: 'Hartă', icon: <MapIcon size={22} aria-hidden="true" />, badge: badges?.map },
    { id: 'lineup', label: 'Program', icon: <CalendarDays size={22} aria-hidden="true" />, badge: badges?.lineup },
  ]

  return (
    <div className="ps-ui ps-page ps-shell">
      <header className="ps-shell__head">
        <div className="ps-shell__row">
          <span className="ps-logo" aria-hidden="true">P</span>
          <h1 className="ps-sr-only">PulseStage</h1>
          <label className="ps-where">
            <span className="ps-where__label">Ești la</span>
            <select className="ps-where__select" value={locationId} onChange={(event) => onLocationChange(event.target.value)} aria-label="Zona în care te afli">
              {locations.map((zone) => (
                <option key={zone.id} value={zone.id}>{zone.name}</option>
              ))}
            </select>
          </label>
          <IconButton label="Ajutor discret" variant="soft" icon={<LifeBuoy size={22} />} onClick={onOpenHelp} />
          <IconButton label="Setări" variant="outline" icon={<Settings size={22} />} onClick={onOpenSettings} />
        </div>
        <ConnectionStatus connection={connection} />
        {alerts.length > 0 && <AlertStack alerts={alerts} onDismiss={onDismissAlert} onShowOnMap={onAlertShowOnMap} className="ps-shell__alerts" />}
      </header>

      <main className="ps-shell__main" id="ps-main" tabIndex={-1}>
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <m.div
            key={tab}
            className="ps-shell__page"
            custom={direction}
            variants={slide(offset)}
            initial="enter"
            animate="center"
            exit="exit"
            transition={t.slow}
          >
            {children}
          </m.div>
        </AnimatePresence>
      </main>

      <BottomNav items={items} value={tab} onChange={onTabChange} />
    </div>
  )
}
