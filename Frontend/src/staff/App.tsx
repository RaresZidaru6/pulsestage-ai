import { useCallback, useEffect, useState } from 'react'
import { BottomNav, type BottomNavItem } from '../ui/BottomNav'
import { Badge } from '../ui/Badge'
import { IconButton } from '../ui/IconButton'
import { Sheet } from '../ui/Sheet'
import { Button } from '../ui/Button'
import { ClipboardList, Send, UserRound, Users } from 'lucide-react'
import { useLiveState } from '../hooks/useLiveState'
import { getHealth } from './api'
import { ZoneSelect, OptionGroup, errorText } from './controls'
import { useOfflineQueue } from './useOfflineQueue'
import { clearSession, loadSession, saveSession } from './session'
import { LoginScreen } from './screens/LoginScreen'
import { CounterScreen } from './screens/CounterScreen'
import { ReportScreen } from './screens/ReportScreen'
import { TasksScreen } from './screens/TasksScreen'
import { STAFF_ROLES, zoneName } from './zones'
import type { StaffRole, StaffSession } from './types'

type Tab = 'contor' | 'raport' | 'sarcini'

const NAV: ReadonlyArray<BottomNavItem<Tab>> = [
  { id: 'contor', label: 'Contor', icon: <Users size={22} aria-hidden="true" /> },
  { id: 'raport', label: 'Raport', icon: <Send size={22} aria-hidden="true" /> },
  { id: 'sarcini', label: 'Sarcini', icon: <ClipboardList size={22} aria-hidden="true" /> },
]

export default function App() {
  const [session, setSession] = useState<StaffSession | null>(loadSession)
  const [authRequired, setAuthRequired] = useState<boolean | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('contor')
  const [profileOpen, setProfileOpen] = useState(false)

  const token = session?.token ?? null
  const onExpired = useCallback(() => {
    setSession((prev) => {
      if (!prev) return prev
      const next: StaffSession = { ...prev, token: null, authRequired: true }
      saveSession(next)
      return next
    })
    setNotice('Sesiunea a expirat. Introdu din nou PIN-ul; rapoartele nesincronizate rămân pe dispozitiv.')
  }, [])
  const queue = useOfflineQueue(token, onExpired)
  const live = useLiveState({ audience: 'public' })

  useEffect(() => {
    let alive = true
    getHealth()
      .then((h) => {
        if (alive) setAuthRequired(h.admin_auth)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  const onLoggedIn = (next: StaffSession) => {
    saveSession(next)
    setSession(next)
    setNotice(null)
  }

  const updateSession = (patch: Partial<StaffSession>) => {
    if (!session) return
    const next = { ...session, ...patch }
    saveSession(next)
    setSession(next)
  }

  const logout = () => {
    clearSession()
    setSession(null)
    setProfileOpen(false)
  }

  // Fără sesiune validă (lipsă sau token expirat cu PIN cerut) afișăm autentificarea.
  const unlocked = session !== null && (authRequired !== true || session.token !== null)
  if (!unlocked || !session) {
    return (
      <div className="ps-ui st-app">
        <LoginScreen authRequired={authRequired} initial={session} notice={notice} onDone={onLoggedIn} />
      </div>
    )
  }

  const zone = zoneName(session.zoneId)
  const occupancy = live.state?.zones.find((z) => z.name === zone)?.occupancy ?? null
  const roleName = STAFF_ROLES.find((r) => r.id === session.role)?.label ?? session.role
  const connTone = !queue.serverReachable ? 'closed' : live.connection === 'live' ? 'free' : 'mid'
  const connText = !queue.serverReachable ? 'Fără server' : live.connection === 'live' ? 'Live' : 'Se reconectează'

  return (
    <div className="ps-ui st-app">
      <header className="st-top">
        <div className="st-top__title">
          <p className="st-kicker">{roleName}</p>
          <h1 className="st-zone">{zone}</h1>
        </div>
        <div className="st-top__status">
          <Badge tone={connTone} dot>{connText}</Badge>
          {queue.pending > 0 ? <Badge tone="mid">{`${queue.pending} în așteptare`}</Badge> : null}
          {queue.rejected > 0 ? <Badge tone="high">{`${queue.rejected} respinse`}</Badge> : null}
          <IconButton label="Zonă, rol și coadă" icon={<UserRound size={22} aria-hidden="true" />} onClick={() => setProfileOpen(true)} className="st-profile-btn" />
        </div>
      </header>

      <main className="st-main" id="staff-main">
        {tab === 'contor' ? (
          <CounterScreen session={session} occupancy={occupancy} updatedAt={live.lastUpdated} queue={queue} />
        ) : null}
        {tab === 'raport' ? <ReportScreen session={session} queue={queue} /> : null}
        {tab === 'sarcini' ? <TasksScreen session={session} queue={queue} onExpired={onExpired} /> : null}
      </main>

      <BottomNav items={NAV} value={tab} onChange={setTab} fixed ariaLabel="Secțiuni staff" />

      <Sheet open={profileOpen} onClose={() => setProfileOpen(false)} title="Zonă, rol și coadă" description="Schimbarea zonei și a rolului nu cere PIN.">
        <div className="st-sheet">
          <ZoneSelect value={session.zoneId} onChange={(zoneId) => updateSession({ zoneId })} />
          <OptionGroup<StaffRole> label="Rol" options={STAFF_ROLES} value={session.role} onChange={(role) => updateSession({ role })} />

          <section className="st-sheet__queue" aria-label="Coada offline">
            <h3 className="st-h3">Coadă offline</h3>
            <p className="st-muted">
              {queue.items.length === 0
                ? 'Nimic în așteptare.'
                : `${queue.pending} în așteptare, ${queue.rejected} respinse de server.`}
            </p>
            <ul className="st-queue-list">
              {queue.items.map((item) => (
                <li key={item.id} className="st-queue-item">
                  <span>{item.label}</span>
                  {item.rejected ? (
                    <>
                      <span className="st-queue-item__err">{item.rejected}</span>
                      <Button variant="ghost" size="md" onClick={() => void queue.dismiss(item.id)}>Șterge</Button>
                    </>
                  ) : (
                    <Badge tone="mid">În așteptare</Badge>
                  )}
                </li>
              ))}
            </ul>
            <Button variant="secondary" size="lg" block loading={queue.syncing} onClick={() => void queue.sync().catch((e: unknown) => setNotice(errorText(e)))}>
              Sincronizează acum
            </Button>
          </section>

          <Button variant="danger" size="lg" block onClick={logout}>Deconectare</Button>
          <p className="st-muted">La deconectare, rapoartele nesincronizate rămân pe dispozitiv.</p>
        </div>
      </Sheet>
    </div>
  )
}
