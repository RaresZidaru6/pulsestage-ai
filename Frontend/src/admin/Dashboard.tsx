import { useCallback, useMemo, useRef, useState } from 'react'
import { AdminAuthError, advanceClock, decideRecommendation, errorMessage, postAdmin } from './api'
import { useDashboardData } from './useDashboardData'
import { useGlobalKeys, isTypingTarget } from './useGlobalKeys'
import { TopBar } from './TopBar'
import { ZoneMapPanel } from './ZoneMapPanel'
import { ForecastPanel } from './ForecastPanel'
import { RecommendationQueue } from './RecommendationQueue'
import { ShortcutsHelp } from './ShortcutsHelp'
import { ZoneDetailSheet } from './ZoneDetailSheet'
import { useAlertPermission, useCriticalAlerts } from './useCriticalAlerts'
import { CommandPalette, type PaletteCommand } from './CommandPalette'
import { DecisionLogTab } from './DecisionLogTab'
import { IncidentsTab } from './IncidentsTab'
import { HelpTab } from './HelpTab'
import { SimulationTab } from './SimulationTab'
import { ReportsTab } from './ReportsTab'
import { ControlsTab } from './ControlsTab'
import { SCENARIOS, type Scenario } from './scenarios'
import { AUTOPILOT_STEPS, type AutopilotPhase } from './autopilot'
import { AutopilotBar, ResetConfirm } from './AutopilotBar'
import { TABS, type TabId } from './tabs'
import type { Level, Recommendation, ZoneForecast } from './types'

export interface DashboardProps {
  /** '' în mod demo (fără PIN). */
  token: string
  onAuthLost: () => void
  onLogout?: () => void
}

const LEVEL_RANK: Record<Level, number> = { critical: 0, warning: 1, closed: 2, ok: 3 }

/** Zona implicită: cea mai critică (apoi cea cu ocuparea cea mai mare). */
const defaultZone = (zones: ZoneForecast[]): string | null =>
  [...zones].sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || b.now_pct - a.now_pct)[0]?.zone_id ?? null

export function Dashboard({ token, onAuthLost, onLogout }: DashboardProps) {
  const data = useDashboardData(token, onAuthLost)
  const [alertPermission, requestAlerts] = useAlertPermission()
  const { ops, clock, fetchedAt, now, connection, refresh, setClock } = data
  const [tab, setTab] = useState<TabId>('ops')
  const [selectedZone, setSelectedZone] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [busyRecId, setBusyRecId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [autoPhase, setAutoPhase] = useState<AutopilotPhase>('off')
  const [autoIndex, setAutoIndex] = useState(0)
  const [simRunToken, setSimRunToken] = useState(0)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const [resetNote, setResetNote] = useState<string | null>(null)
  const autoRef = useRef(false)
  const continueRef = useRef<(() => void) | null>(null)

  const zones = useMemo(() => ops?.zones ?? [], [ops])
  const pending: Recommendation[] = useMemo(() => ops?.recommendations ?? [], [ops])
  useCriticalAlerts(pending, alertPermission, ops !== null)
  const zoneId = zones.some((z) => z.zone_id === selectedZone) ? selectedZone : defaultZone(zones)
  const focused = pending.some((r) => r.id === focusId) ? focusId : (pending[0]?.id ?? null)
  const focusedRec = pending.find((r) => r.id === focused) ?? null
  const detailZone = zones.find((z) => z.zone_id === detailId) ?? null

  /** Clic pe zonă (hartă sau grilă): selectează zona și deschide detaliile. */
  const openZone = useCallback((id: string) => {
    setSelectedZone(id)
    setDetailId(id)
    setDetailOpen(true)
  }, [])

  /** Rulează o acțiune care modifică starea: ocupă „busy”, afișează eroarea și reîmprospătează datele. */
  const act = useCallback(
    async (fn: () => Promise<unknown>) => {
      setBusy(true)
      setActionError(null)
      try {
        await fn()
      } catch (err) {
        setActionError(errorMessage(err))
      } finally {
        setBusy(false)
        await refresh()
      }
    },
    [refresh],
  )

  const advance = (minutes: number) =>
    act(async () => {
      setClock(await advanceClock(token, { advance_min: minutes }))
    })

  const toggleAuto = () =>
    act(async () => {
      setClock(await advanceClock(token, { auto: !(clock?.auto ?? false), interval_seconds: 10 }))
    })

  const decide = useCallback(
    async (rec: Recommendation, decision: 'approve' | 'reject', announcement: string) => {
      setBusyRecId(rec.id)
      const edited = announcement !== (rec.proposed_announcement ?? '')
      try {
        await decideRecommendation(token, rec.id, decision, {
          announcement: decision === 'approve' && edited ? announcement : null,
        })
        setDrafts((d) => {
          const next = { ...d }
          delete next[rec.id]
          return next
        })
        setActionError(null)
      } catch (err) {
        setActionError(errorMessage(err))
      } finally {
        setBusyRecId(null)
        await refresh()
      }
    },
    [token, refresh],
  )

  const runScenario = (s: Scenario) =>
    act(async () => {
      await postAdmin(token, s.path, s.body)
      await postAdmin(token, '/api/admin/evaluate')
    })

  /** Oprește autopilotul (și deblochează un pas care așteaptă „Continuă”). */
  const stopAutopilot = useCallback(() => {
    autoRef.current = false
    continueRef.current?.()
    continueRef.current = null
    setAutoPhase('off')
  }, [])

  /** Autopilot: scenariile în ordine, cu pauză după fiecare pas cu recomandări. Nu aprobă nimic. */
  const startAutopilot = useCallback(async () => {
    if (autoRef.current) return
    autoRef.current = true
    setActionError(null)
    setResetNote(null)
    for (let i = 0; i < AUTOPILOT_STEPS.length; i++) {
      if (!autoRef.current) return
      const step = AUTOPILOT_STEPS[i]
      setAutoIndex(i)
      setTab(step.tab)
      setAutoPhase('running')
      try {
        for (const id of step.scenarioIds) {
          const s = SCENARIOS.find((x) => x.id === id)
          if (s) await postAdmin(token, s.path, s.body)
        }
        if (step.scenarioIds.length > 0) await postAdmin(token, '/api/admin/evaluate')
        if (step.simulation) setSimRunToken((n) => n + 1)
        await refresh()
      } catch (err) {
        autoRef.current = false
        setAutoPhase('off')
        if (err instanceof AdminAuthError) onAuthLost()
        else setActionError(errorMessage(err))
        return
      }
      if (!autoRef.current) return
      if (step.awaitContinue) {
        setAutoPhase('await')
        await new Promise<void>((resolve) => {
          continueRef.current = resolve
        })
        continueRef.current = null
        if (!autoRef.current) return
      }
    }
    autoRef.current = false
    setAutoPhase('done')
  }, [token, refresh, onAuthLost])

  /** Resetul complet la datele seed (după confirmare). */
  const doReset = async () => {
    setResetBusy(true)
    try {
      await postAdmin(token, '/api/admin/reset')
      stopAutopilot()
      setResetOpen(false)
      setResetNote(`Stare resetată la datele seed, la ${new Date().toLocaleTimeString('ro-RO')}.`)
      await refresh()
    } catch (err) {
      if (err instanceof AdminAuthError) onAuthLost()
      else setActionError(errorMessage(err))
    } finally {
      setResetBusy(false)
    }
  }

  const decideFocused = (decision: 'approve' | 'reject') => {
    if (!focusedRec || busyRecId) return
    const draft = drafts[focusedRec.id] ?? focusedRec.proposed_announcement ?? ''
    void decide(focusedRec, decision, draft)
  }

  const moveFocus = (step: 1 | -1) => {
    if (pending.length === 0) return
    const i = pending.findIndex((r) => r.id === focused)
    const next = Math.min(pending.length - 1, Math.max(0, i + step))
    setFocusId(pending[next].id)
  }

  useGlobalKeys((e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      setPaletteOpen((open) => !open)
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target) || detailOpen || document.querySelector('dialog[open]')) return
    if (tab !== 'ops') return
    switch (e.key) {
      case 'a':
      case 'A':
        decideFocused('approve')
        break
      case 'r':
      case 'R':
        decideFocused('reject')
        break
      case 'j':
      case 'J':
        moveFocus(1)
        break
      case 'k':
      case 'K':
        moveFocus(-1)
        break
      case '?':
        setHelpOpen((open) => !open)
        break
      default:
        return
    }
    e.preventDefault()
  })

  const commands: PaletteCommand[] = [
    ...SCENARIOS.map((s) => ({ id: `scn-${s.id}`, group: 'Scenarii', label: s.label, run: () => void runScenario(s) })),
    { id: 'clock-5', group: 'Ceas', label: 'Avansează ceasul +5 min', run: () => void advance(5) },
    { id: 'clock-15', group: 'Ceas', label: 'Avansează ceasul +15 min', run: () => void advance(15) },
    { id: 'clock-auto', group: 'Ceas', label: 'Pornește sau oprește avansarea automată', run: () => void toggleAuto() },
    ...TABS.map((t) => ({ id: `tab-${t.id}`, group: 'Tab-uri', label: `Mergi la ${t.label}`, run: () => setTab(t.id) })),
    { id: 'demo-auto', group: 'Demo', label: 'Autopilot demo: rulează cele 4 scenarii', run: () => void startAutopilot() },
    { id: 'demo-reset', group: 'Demo', label: 'Reset demo: revine la datele seed', run: () => setResetOpen(true) },
    {
      id: 'rec-approve',
      group: 'Recomandări',
      label: focusedRec ? `Aprobă: ${focusedRec.title}` : 'Aprobă recomandarea selectată',
      run: () => decideFocused('approve'),
    },
    {
      id: 'rec-reject',
      group: 'Recomandări',
      label: focusedRec ? `Respinge: ${focusedRec.title}` : 'Respinge recomandarea selectată',
      run: () => decideFocused('reject'),
    },
  ]

  return (
    <div className="ad-root">
      <div className="ad-head">
        <TopBar
          ops={ops}
          clock={clock}
          connection={connection}
          fetchedAt={fetchedAt}
          now={now}
          busy={busy}
          onAdvance={(m) => void advance(m)}
          onToggleAuto={() => void toggleAuto()}
          onLogout={onLogout}
        />
        {(data.error || actionError) && (
          <p className="ad-banner" role="alert">
            {actionError ?? data.error}
          </p>
        )}
        <nav className="ad-tabs" aria-label="Secțiuni">
          <div role="tablist" className="ad-tabs__list">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`ad-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="ad-tabpanel"
                className={`ad-tab${tab === t.id ? ' is-active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button type="button" className="ad-btn ad-tabs__help" onClick={() => setHelpOpen(true)} aria-label="Scurtături de tastatură">
            ?
          </button>
          {alertPermission !== 'unsupported' && (
            <button
              type="button"
              className={`ad-btn ad-tabs__help${alertPermission === 'granted' ? ' is-on' : ''}`}
              disabled={alertPermission === 'denied'}
              aria-pressed={alertPermission === 'granted'}
              onClick={() => void requestAlerts()}
              title={alertPermission === 'denied' ? 'Notificările sunt blocate în browser' : 'Alertă desktop pentru recomandările critice'}
            >
              {alertPermission === 'granted' ? 'Alerte active' : alertPermission === 'denied' ? 'Alerte blocate' : 'Activează alerte'}
            </button>
          )}
          <button type="button" className="ad-btn ad-tabs__help" onClick={() => void startAutopilot()} disabled={autoPhase === 'running' || autoPhase === 'await'}>
            Autopilot demo
          </button>
          <button type="button" className="ad-btn ad-tabs__help" onClick={() => setResetOpen(true)}>
            Reset demo
          </button>
          <button type="button" className="ad-btn ad-tabs__help" onClick={() => setPaletteOpen(true)} aria-label="Paleta de comenzi, Ctrl+K">
            Ctrl K
          </button>
        </nav>
        <AutopilotBar phase={autoPhase} stepIndex={autoIndex} pendingCount={pending.length} onContinue={() => continueRef.current?.()} onStop={stopAutopilot} />
        {resetOpen && <ResetConfirm busy={resetBusy} onConfirm={() => void doReset()} onCancel={() => setResetOpen(false)} />}
        {resetNote && <p className="ad-autopilot__note" role="status">{resetNote}</p>}
      </div>

      {tab === 'ops' ? (
        <main className="ad-main" id="ad-tabpanel" role="tabpanel" aria-labelledby="ad-tab-ops">
          <ZoneMapPanel zones={zones} selectedId={zoneId} onSelect={openZone} fetchedAt={fetchedAt} now={now} />
          <ForecastPanel zones={zones} selectedId={zoneId} onSelect={openZone} fetchedAt={fetchedAt} now={now} />
          <RecommendationQueue
            recs={pending}
            focusedId={focused}
            busyId={busyRecId}
            error={null}
            drafts={drafts}
            onDraft={(id, value) => setDrafts((d) => ({ ...d, [id]: value }))}
            now={now}
            fetchedAt={fetchedAt}
            onFocus={setFocusId}
            onDecide={(rec, d, ann) => void decide(rec, d, ann)}
          />
        </main>
      ) : (
        <main className="ad-main ad-main--single" id="ad-tabpanel" role="tabpanel" aria-labelledby={`ad-tab-${tab}`}>
          {tab === 'decisions' && <DecisionLogTab token={token} now={now} trigger={fetchedAt} onAuthLost={onAuthLost} />}
          {tab === 'incidents' && <IncidentsTab token={token} now={now} trigger={fetchedAt} onAuthLost={onAuthLost} />}
          {tab === 'help' && <HelpTab token={token} now={now} trigger={fetchedAt} onAuthLost={onAuthLost} />}
          {tab === 'simulation' && <SimulationTab token={token} onAuthLost={onAuthLost} autoRunToken={simRunToken} />}
          {tab === 'reports' && <ReportsTab token={token} now={now} trigger={fetchedAt} onAuthLost={onAuthLost} />}
          {tab === 'controls' && (
            <ControlsTab
              token={token}
              now={now}
              trigger={fetchedAt}
              onAuthLost={onAuthLost}
              busy={busy}
              onScenario={(s) => void runScenario(s)}
              onChanged={refresh}
            />
          )}
        </main>
      )}

      <ZoneDetailSheet
        zone={detailZone}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        calibration={ops?.calibration}
        recs={pending}
        fetchedAt={fetchedAt}
        now={now}
      />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      <CommandPalette open={paletteOpen} commands={commands} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
