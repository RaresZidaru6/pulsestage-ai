import { useMemo, useState } from 'react'
import { FESTIVAL_ZONES } from '../../data/mockFestival'
import { AlertStack } from '../../components/AlertStack'
import { AppShellView } from '../../screens/AppShell.view'
import type { AppTab } from '../../screens/AppShell.types'
import type { AlertItem, ConnectionState, ForecastItem, OccupancyLevel, ZoneSnapshot, ZoneType } from '../../screens/common.types'
import { ChatView } from '../../screens/Chat/Chat.view'
import type { ChatMessageView } from '../../screens/Chat/Chat.types'
import { HelpSheet } from '../../screens/Help/Help.view'
import type { HelpKind, HelpResultView, HelpStage } from '../../screens/Help/Help.types'
import { LineupView } from '../../screens/Lineup/Lineup.view'
import type { LineupSlotView } from '../../screens/Lineup/Lineup.types'
import { MapView } from '../../screens/Map/Map.view'
import type { MapRouteView, MapVariant } from '../../screens/Map/Map.types'
import { NowView } from '../../screens/Now/Now.view'
import type { AllocationView, QuickKind } from '../../screens/Now/Now.types'
import { OnboardingView } from '../../screens/Onboarding/Onboarding.view'
import type { OnboardingStep } from '../../screens/Onboarding/Onboarding.types'
import { SettingsSheet } from '../../screens/Settings/Settings.view'
import { VectorMapHeat } from '../../components/VectorMap'
import { Button, Card, Chip, Segmented, ThemeToggle, useMotionPrefs, useTheme } from '..'
import { missingVectorZones } from '../../data/vectorMap'

/* ---------- Date mock (doar pentru previzualizare) ---------- */
const forecastFor = (base: number): ForecastItem[] => [
  { horizonMin: 15, at: '21:45', pct: Math.min(100, base + 6), low: base - 4, high: Math.min(105, base + 16) },
  { horizonMin: 30, at: '22:00', pct: Math.min(100, base + 12), low: base - 2, high: Math.min(108, base + 26) },
  { horizonMin: 60, at: '22:30', pct: Math.max(10, base - 4), low: Math.max(5, base - 22), high: Math.min(110, base + 18) },
]
const zone = (id: string, name: string, type: ZoneType, level: OccupancyLevel, pct: number, wait: number, walk: number, trend: number[]): ZoneSnapshot => ({
  id, name, type, level, nowPct: pct, low: pct - 8, high: Math.min(105, pct + 9), waitMin: wait, walkMin: walk, trend, updatedAgoSec: 40, forecast: forecastFor(pct),
})
const ZONES: ZoneSnapshot[] = [
  zone('main_stage', 'Main Stage', 'stage', 'high', 86, 4, 6, [60, 66, 72, 80, 84, 86]),
  zone('techno_tent', 'Techno Tent', 'stage', 'mid', 64, 9, 7, [40, 44, 52, 58, 62, 64]),
  zone('chill_garden', 'Chill Garden', 'stage', 'free', 35, 0, 5, [38, 36, 34, 35, 36, 35]),
  zone('food_court_nord', 'Food Court Nord', 'food', 'mid', 62, 14, 3, [50, 54, 58, 60, 61, 62]),
  zone('bar_central', 'Bar Central', 'bar', 'mid', 58, 7, 0, [44, 48, 52, 55, 57, 58]),
  zone('medical_point', 'Medical Point', 'service', 'free', 14, 0, 8, [12, 13, 14, 14, 13, 14]),
]
const LOCATIONS = ZONES.map((z) => ({ id: z.id, name: z.name }))
const PLAN_NOW = Date.now()

const SLOTS: LineupSlotView[] = [
  { id: 'a1', artist: 'Aether & The Pulse', genre: 'Melodic Techno', stageId: 'main_stage', stageName: 'Main Stage', startTime: '18:00', endTime: '19:30', status: 'on_time', delayMinutes: 0, isHeadliner: false, saved: false, conflict: false },
  { id: 'a2', artist: 'KINETIX', genre: 'Drum & Bass', stageId: 'main_stage', stageName: 'Main Stage', startTime: '20:00', endTime: '21:30', status: 'on_time', delayMinutes: 0, isHeadliner: false, saved: true, conflict: false, crowd: { pct: 85, low: 74, high: 95, updatedAgoSec: 40 } },
  { id: 'a3', artist: 'SOLARIS', genre: 'Progressive House', stageId: 'main_stage', stageName: 'Main Stage', startTime: '22:00', endTime: '00:00', status: 'on_time', delayMinutes: 0, isHeadliner: true, saved: true, conflict: true },
  { id: 'a4', artist: 'Mira K', genre: 'Techno', stageId: 'techno_tent', stageName: 'Techno Tent', startTime: '20:30', endTime: '22:30', status: 'delayed_15m', delayMinutes: 15, isHeadliner: false, saved: true, conflict: true },
  { id: 'a5', artist: 'Sector 9', genre: 'Hard Techno', stageId: 'techno_tent', stageName: 'Techno Tent', startTime: '01:00', endTime: '02:30', status: 'cancelled', delayMinutes: 0, isHeadliner: false, saved: false, conflict: false },
  { id: 'a6', artist: 'Lumen', genre: 'Ambient', stageId: 'chill_garden', stageName: 'Chill Garden', startTime: '23:00', endTime: '00:30', status: 'on_time', delayMinutes: 0, isHeadliner: false, saved: false, conflict: false },
]

const ALERTS: AlertItem[] = [
  { id: 'i1', severity: 'warning', title: 'Se aglomerează Main Stage', description: 'Încearcă Chill Garden (liber, 5 min pe jos).', zoneId: 'main_stage', ageSec: 75 },
  { id: 'i2', severity: 'critical', title: 'Întârziere 15 min: Mira K', description: 'Setul începe la 20:45.', zoneId: 'techno_tent', ageSec: 20 },
  { id: 'i3', severity: 'info', title: 'Apă gratuită la Food Court Nord', ageSec: 300 },
]

const INITIAL_MESSAGES: ChatMessageView[] = [
  { id: 'w', sender: 'ai', time: '21:30', text: 'Salut! Te ajut să găsești zonele libere, să te întâlnești cu prietenii și să nu ratezi concertele.' },
  { id: 'u1', sender: 'user', time: '21:31', text: 'Unde mănânc fără coadă?' },
  { id: 'a1', sender: 'ai', time: '21:31', text: 'Food Court Nord are coadă de ~14 min (interval 9–19 min). Îți recomand chioșcurile din Chill Garden: sub 3 min.', alertLevel: 'warning', cards: [{ title: 'Chill Garden', subtitle: '~3 min coadă · 5 min pe jos', badge: 'Liber', zoneId: 'chill_garden' }] },
]

const NOW_PLAN = { id: 'a2', artist: 'KINETIX', stageId: 'main_stage', stageName: 'Main Stage', startTime: '20:00', delayMinutes: 0, startsAtMs: PLAN_NOW + 23 * 60_000 + 41_000 }

const cloneZones = (): ZoneSnapshot[] => ZONES.map((z) => ({ ...z }))

export default function ScreensPreview() {
  const { forcedReduced, setForcedReduced } = useMotionPrefs()
  const { preference, setPreference } = useTheme()
  const [conn, setConn] = useState<ConnectionState>('live')
  const [loading, setLoading] = useState(false)
  const [voice, setVoice] = useState(true)
  const [onboarding, setOnboarding] = useState(false)
  const [step, setStep] = useState<OnboardingStep>(0)
  const [consent, setConsent] = useState(false)
  const [tab, setTab] = useState<AppTab>('now')
  const [zones] = useState(cloneZones)
  const [alerts, setAlerts] = useState<AlertItem[]>(ALERTS)
  const [location, setLocation] = useState('bar_central')
  const [selected, setSelected] = useState<string | null>(null)
  const [route, setRoute] = useState<MapRouteView | null>(null)
  const [variant, setVariant] = useState<MapVariant>('vector')
  const [crowd, setCrowd] = useState(true)
  const [slots, setSlots] = useState(SLOTS)
  const [messages, setMessages] = useState(INITIAL_MESSAGES)
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const [listening, setListening] = useState(false)
  const [pending, setPending] = useState<QuickKind | null>(null)
  const [alloc, setAlloc] = useState<AllocationView | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [helpStage, setHelpStage] = useState<HelpStage>('choose')
  const [helpKind, setHelpKind] = useState<HelpKind | null>(null)
  const [helpShare, setHelpShare] = useState(false)
  const [helpResult, setHelpResult] = useState<HelpResultView | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [selectedZone, setSelectedZone] = useState<string | null>('bar_central')
  const missing = useMemo(() => missingVectorZones(ZONES.map((z) => z.id)), [])

  const showOnMap = (id: string) => {
    setSelected(id)
    setTab('map')
  }
  const toggleSlot = (id: string) => setSlots((list) => list.map((s) => (s.id === id ? { ...s, saved: !s.saved } : s)))
  const send = (text: string) => {
    setMessages((m) => [...m, { id: `u${m.length}`, sender: 'user', time: '21:35', text }])
    setDraft('')
    setTyping(true)
    window.setTimeout(() => {
      setMessages((m) => [...m, { id: `a${m.length}`, sender: 'ai', time: '21:35', text: 'Am găsit o variantă bună, fără coadă mare.', highlightZoneId: 'chill_garden' }])
      setTyping(false)
    }, 1100)
  }
  const quick = (kind: QuickKind) => {
    setPending(kind)
    setAlloc(null)
    window.setTimeout(() => {
      const z = ZONES[kind === 'quiet' ? 2 : kind === 'drinks' ? 4 : 3]
      setAlloc({
        kind, zone: z, waitMin: z.waitMin, waitLow: Math.max(0, z.waitMin - 3), waitHigh: z.waitMin + 4, walkMin: z.walkMin ?? 3,
        reason: 'Alocat pe capacitate: are cea mai mică coadă dintre zonele apropiate.',
        alternatives: [{ zoneId: 'bar_central', name: 'Bar Central', waitMin: 7, level: 'mid' }, { zoneId: 'main_stage', name: 'Main Stage', waitMin: 4, level: 'high' }],
      })
      setPending(null)
    }, 800)
  }

  const savedSlots = slots.filter((s) => s.saved && s.status !== 'cancelled')
  const conflicts = savedSlots.some((s) => s.conflict)
    ? [{ id: 'c1', aArtist: 'SOLARIS', aRange: '22:00–00:00', bArtist: 'Mira K', bRange: '20:30–22:30' }]
    : []

  const screen = {
    now: (
      <NowView
        loading={loading}
        nextSlot={savedSlots.length ? NOW_PLAN : null}
        freeZones={[...zones].sort((a, b) => a.nowPct - b.nowPct).slice(0, 3)}
        alertCount={alerts.length}
        quickPending={pending}
        allocation={alloc}
        onQuick={quick}
        onDismissAllocation={() => setAlloc(null)}
        onShowRoute={(id) => {
          setRoute({ zoneIds: [location, id], toName: ZONES.find((z) => z.id === id)?.name ?? '', walkMin: 3, walkLow: 2, walkHigh: 5, updatedAgoSec: 12 })
          setTab('map')
        }}
        onOpenZone={showOnMap}
        onOpenLineup={() => setTab('lineup')}
      />
    ),
    chat: (
      <ChatView
        messages={messages}
        typing={typing}
        draft={draft}
        onDraftChange={setDraft}
        onSend={send}
        suggestions={['Unde mănânc fără coadă?', 'Când e concertul meu?', 'Zonă liniștită']}
        onShowOnMap={showOnMap}
        voiceSupported={voice}
        listening={listening}
        onMicPress={() => {
          setListening((v) => !v)
          if (!listening) window.setTimeout(() => { setListening(false); setDraft('Unde găsesc apă?') }, 2500)
        }}
      />
    ),
    map: (
      <MapView
        loading={loading}
        zones={zones}
        alerts={alerts.filter((a) => a.zoneId).map((a) => ({ zoneId: a.zoneId as string, severity: a.severity }))}
        selectedZoneId={selected}
        userZoneId={location}
        route={route}
        variant={variant}
        onVariantChange={setVariant}
        showCrowd={crowd}
        onShowCrowdChange={setCrowd}
        onSelectZone={setSelected}
        onSetLocation={(id) => { setLocation(id); setSelected(null) }}
        onRouteTo={(id) => {
          setRoute({ zoneIds: [location, id], toName: ZONES.find((z) => z.id === id)?.name ?? '', walkMin: 5, walkLow: 4, walkHigh: 7, updatedAgoSec: 12 })
          setSelected(null)
        }}
        onClearRoute={() => setRoute(null)}
        updatedAgoSec={40}
        official={{ zones: FESTIVAL_ZONES, alerts: [], userLocation: 'Bar Central', selected: null, onSelect: () => undefined, onSetLocation: () => undefined }}
      />
    ),
    lineup: <LineupView loading={loading} slots={slots} conflicts={conflicts} onToggleSlot={toggleSlot} onShowOnMap={showOnMap} />,
  }

  return (
    <div className="sp">
      <div className="sp-controls">
        <h1 className="pv-h1">Ecrane participant (mock)</h1>
        <div className="pv-row">
          <ThemeToggle />
          <Chip selected={forcedReduced} onClick={() => setForcedReduced(!forcedReduced)}>Reduced motion</Chip>
          <Chip selected={loading} onClick={() => setLoading(!loading)}>Skeleton</Chip>
          <Chip selected={voice} onClick={() => setVoice(!voice)}>Microfon suportat</Chip>
          <Chip selected={onboarding} onClick={() => { setOnboarding(!onboarding); setStep(0) }}>Onboarding</Chip>
          <Chip selected={preference === 'night'} onClick={() => setPreference(preference === 'night' ? 'day' : 'night')}>Night</Chip>
        </div>
        <Segmented<ConnectionState>
          ariaLabel="Stare conexiune"
          value={conn}
          onChange={setConn}
          options={[
            { value: 'live', label: 'Live' },
            { value: 'reconnecting', label: 'Reconectare' },
            { value: 'polling', label: 'Periodic' },
            { value: 'offline', label: 'Offline' },
          ]}
        />
        <p className="pv-muted" data-testid="vector-check">Test geometrie: {missing.length === 0 ? `OK (${ZONES.length} zone au formă în vectorMap.ts)` : `LIPSĂ: ${missing.join(', ')}`}</p>
      </div>

      <div className="sp-frame" style={{ ['--ps-shell-h' as string]: '100%' }}>
        {onboarding ? (
          <div className="ps-ui ps-page sp-onb">
            <OnboardingView
              step={step}
              onNext={() => setStep((s) => (Math.min(2, s + 1) as OnboardingStep))}
              onBack={() => setStep((s) => (Math.max(0, s - 1) as OnboardingStep))}
              onSkip={() => setOnboarding(false)}
              zones={LOCATIONS}
              selectedZoneId={location}
              onSelectZone={setLocation}
              consent={consent}
              onConsentChange={setConsent}
              onFinish={() => setOnboarding(false)}
            />
          </div>
        ) : (
          <AppShellView
            tab={tab}
            onTabChange={setTab}
            connection={{ state: conn, ageSec: conn === 'offline' ? 190 : conn === 'live' ? 3 : 14 }}
            alerts={alerts}
            onDismissAlert={(id) => setAlerts((l) => l.filter((a) => a.id !== id))}
            onAlertShowOnMap={showOnMap}
            locations={LOCATIONS}
            locationId={location}
            onLocationChange={setLocation}
            onOpenHelp={() => { setHelpStage('choose'); setHelpKind(null); setHelpResult(null); setHelpOpen(true) }}
            onOpenSettings={() => setSettingsOpen(true)}
            badges={{ lineup: savedSlots.length || undefined }}
          >
            {screen[tab]}
          </AppShellView>
        )}
      </div>

      <HelpSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        stage={helpStage}
        kind={helpKind}
        onChoose={(k) => { setHelpKind(k); setHelpStage('confirm') }}
        onBack={() => setHelpStage('choose')}
        onConfirm={() => {
          setHelpResult({ code: 'PS-4F7K', etaAtMs: Date.now() + 4 * 60_000, etaMin: 4, etaLow: 3, etaHigh: 7 })
          setHelpStage('sent')
        }}
        shareZone={helpShare}
        onShareZoneChange={setHelpShare}
        zoneName={ZONES.find((z) => z.id === location)?.name ?? ''}
        submitting={false}
        result={helpResult}
      />
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={preference}
        onThemeChange={setPreference}
        mapVariant={variant}
        onMapVariantChange={setVariant}
        consent={consent}
        onConsentChange={setConsent}
        zones={LOCATIONS}
        locationId={location}
        onLocationChange={setLocation}
        onReplayOnboarding={() => { setSettingsOpen(false); setOnboarding(true); setStep(0) }}
        version="preview"
      />

      <section className="sp-extras">
        <h2 className="pv-h2">VectorMapHeat (dashboard)</h2>
        <Card>
          <VectorMapHeat
            zones={ZONES.map((z) => ({ id: z.id, name: z.name, type: z.type, level: z.level, pct: z.nowPct, alert: z.id === 'main_stage' ? 'warning' : null }))}
            selectedId={selectedZone}
            onSelect={setSelectedZone}
          />
        </Card>
        <h2 className="pv-h2">AlertStack</h2>
        <AlertStack alerts={ALERTS} onDismiss={() => undefined} />
        <div className="pv-row"><Button variant="secondary" onClick={() => setAlerts(ALERTS)}>Resetează alertele</Button></div>
      </section>
    </div>
  )
}
