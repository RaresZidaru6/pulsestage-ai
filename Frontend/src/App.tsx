import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { AppShellView } from './screens/AppShell.view'
import type { AppTab } from './screens/AppShell.types'
import type { ConnectionInfo, ZoneSnapshot } from './screens/common.types'
import { Skeleton, ToastStack, useToast } from './ui'
import { useNowMs } from './screens/useNow'
import { useLiveState } from './hooks/useLiveState'
import { useForecast } from './hooks/useForecast'
import { usePrefs } from './hooks/usePrefs'
import { usePlan } from './hooks/usePlan'
import { useChat } from './hooks/useChat'
import { InstallPrompt, OfflineBanner, registerServiceWorker, useOfflineQueue, useOfflineSnapshot, useOnlineStatus } from './lib/offline'
import { useRoute } from './hooks/useRoute'
import { useGroup } from './hooks/useGroup'
import { useQueueTicket } from './hooks/useQueueTicket'
import { tr } from './i18n'
import type { StreamEvent, Artist, Incident } from './lib/api/types'
import { NowContainer } from './containers/NowContainer'
import { ChatContainer } from './containers/ChatContainer'
import { LineupContainer } from './containers/LineupContainer'
import { HelpContainer } from './containers/HelpContainer'
import { SettingsContainer } from './containers/SettingsContainer'
import { GroupContainer } from './containers/GroupContainer'
import { OnboardingContainer } from './containers/OnboardingContainer'
import {
  toAlerts,
  toNextSlot,
  toOfficialMapProps,
  toZoneFromForecast,
  toZoneFromState,
  toZoneOptions,
} from './containers/mappers'

// Harta se încarcă doar când e deschisă (bugetul de bundle).
const MapContainer = lazy(() => import('./containers/MapContainer'))

const NO_ARTISTS: ReadonlyArray<Artist> = []
const NO_INCIDENTS: ReadonlyArray<Incident> = []
const NO_SEEN: Readonly<Record<string, number>> = {}
const NO_ZONES: ReadonlyArray<ZoneSnapshot> = []

const vibrateCritical = (): void => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate([200, 100, 200])
}

const secondsSince = (ms: number | null, nowMs: number): number => (ms === null ? 0 : Math.max(0, (nowMs - ms) / 1000))

function AppInner() {
  const toast = useToast()
  const prefs = usePrefs()
  const [tab, setTab] = useState<AppTab>('now')
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<ReadonlyArray<string>>([])
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [seenAt, setSeenAt] = useState<Readonly<Record<string, number>>>(NO_SEEN)
  const [groupOpen, setGroupOpen] = useState(false)
  // Bonul de coadă: citit cât e vizibil tab-ul Acum; chemarea vine prin SSE (`queue.called`).
  const queue = useQueueTicket({ active: tab === 'now' })
  const { onCalled: onQueueCalled } = queue

  // Date live: SSE cu polling de rezervă. Alertă critică → toast + vibrație; chemare la coadă → același tratament.
  const onLiveEvent = useCallback(
    (e: StreamEvent) => {
      if (e.type === 'queue.called') {
        const number = onQueueCalled(e.data)
        if (number === null) return
        vibrateCritical()
        toast.push({ title: tr('queue.calledTitle'), description: tr('queue.calledToast', { n: number }), tone: 'success' })
        return
      }
      if (e.type !== 'incident.published' || e.data.severity !== 'critical') return
      vibrateCritical()
      const title = typeof e.data.title === 'string' ? e.data.title : tr('app.criticalFallback')
      const description = typeof e.data.description === 'string' ? e.data.description : undefined
      toast.push({ title, description, tone: 'critical' })
    },
    [toast, onQueueCalled],
  )
  // Grupul de prieteni: punctul de întâlnire apare pe hartă; citirile periodice rulează doar cu sheet-ul deschis.
  const group = useGroup({ active: groupOpen })
  const live = useLiveState({ audience: 'public', onEvent: onLiveEvent })
  const forecast = useForecast(live.lastUpdated)
  const nowMs = useNowMs(5000)

  // Fără semnal: ultima stare și prognoza salvate local (IndexedDB) cu vechimea lor.
  const browserOnline = useOnlineStatus()
  const cache = useOfflineSnapshot({ state: live.raw, stateAt: live.lastUpdated, forecast: forecast.data, forecastAt: forecast.fetchedAt })
  const offlineNow = !browserOnline || live.connection === 'offline'
  const rawState = live.raw ?? cache.state
  const rawStateAt = live.raw ? live.lastUpdated : cache.stateAt
  const forecastData = forecast.data ?? cache.forecast
  const forecastAt = forecast.data ? forecast.fetchedAt : cache.forecastAt

  const rawArtists = rawState?.lineup ?? NO_ARTISTS
  const rawIncidents = rawState?.incidents ?? NO_INCIDENTS
  const stageNames = useMemo(() => new Map((rawState?.zones ?? []).map((z) => [z.id, z.name])), [rawState])

  const zones = useMemo<ReadonlyArray<ZoneSnapshot>>(() => {
    if (forecastData) {
      const age = secondsSince(forecastAt, nowMs)
      return forecastData.zones.map((z) => toZoneFromForecast(z, age))
    }
    if (rawState) {
      const age = secondsSince(rawStateAt, nowMs)
      return rawState.zones.map((z) => toZoneFromState(z, age))
    }
    return NO_ZONES
  }, [forecastData, forecastAt, rawState, rawStateAt, nowMs])

  const zoneOptions = useMemo(() => toZoneOptions(zones), [zones])
  // Zona e aleasă manual (fără GPS); implicit prima zonă disponibilă.
  const locationId = prefs.locationId ?? zones[0]?.id ?? null

  const plan = usePlan(locationId)
  const chat = useChat(locationId)
  const onRouteError = useCallback((message: string) => toast.push({ title: message, tone: 'warning' }), [toast])
  const route = useRoute(locationId, onRouteError)
  const routeAgeSec = secondsSince(route.fetchedAt, nowMs)

  // Momentul la care fiecare incident a ajuns pe ecran (vechimea afișată).
  useEffect(() => {
    setSeenAt((prev) => {
      let changed = false
      const next: Record<string, number> = { ...prev }
      for (const i of rawIncidents) {
        const id = String(i.id)
        if (next[id] === undefined) {
          next[id] = Date.now()
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [rawIncidents])

  const alerts = useMemo(
    () => toAlerts(rawIncidents, seenAt, nowMs).filter((a) => !dismissed.includes(a.id)),
    [rawIncidents, seenAt, nowMs, dismissed],
  )

  const noData = rawState === null && forecastData === null
  const loading = noData && live.connection !== 'offline'
  const offline = noData && live.connection === 'offline'

  const connection: ConnectionInfo = { state: live.connection, ageSec: secondsSince(rawStateAt, nowMs) }
  const clockMin = forecastData?.clock_min ?? null
  const nextSlot = useMemo(
    () => toNextSlot(rawArtists, plan.savedIds, clockMin, forecastAt, stageNames),
    [rawArtists, plan.savedIds, clockMin, forecastAt, stageNames],
  )

  const official = useMemo(() => {
    if (prefs.mapVariant !== 'official' || !live.state) return null
    return toOfficialMapProps({
      zones: live.state.zones,
      incidents: live.state.incidents.map((i) => ({ zone: i.zone, level: i.level })),
      userZoneId: locationId,
      selectedZoneId,
      onSelectZone: setSelectedZoneId,
      onSetLocation: prefs.setLocationId,
    })
  }, [prefs.mapVariant, prefs.setLocationId, live.state, locationId, selectedZoneId])

  const showOnMap = useCallback((zoneId: string) => {
    setSelectedZoneId(zoneId)
    setTab('map')
  }, [])

  const showRoute = useCallback(
    (zoneId: string) => {
      route.show(zoneId)
      setTab('map')
    },
    [route],
  )

  const dismissAlert = useCallback((id: string) => setDismissed((d) => [...d, id]), [])
  const savedCount = plan.savedIds.length
  const { setOnboardingDone, setLocationId, setMapVariant } = prefs
  const { setConsent } = plan
  const replayOnboarding = useCallback(() => {
    setSettingsOpen(false)
    setOnboardingDone(false)
  }, [setOnboardingDone])

  // Coada offline: planul și cererile de ajutor făcute fără semnal pleacă la reconectare.
  const onHelpDelivered = useCallback(
    (count: number) =>
      toast.push({
        title: tr('app.helpDeliveredTitle'),
        description: count === 1 ? tr('app.helpDeliveredOne') : tr('app.helpDeliveredMany', { n: count }),
        tone: 'success',
      }),
    [toast],
  )
  useOfflineQueue({
    online: !offlineNow,
    clientId: plan.clientId,
    consent: plan.consent,
    slotIds: plan.savedIds,
    zoneId: locationId,
    onHelpDelivered,
  })

  // Versiune nouă a aplicației (service worker): doar un toast, utilizatorul decide când reîncarcă.
  useEffect(() => {
    registerServiceWorker(() =>
      toast.push({ title: tr('app.updateTitle'), description: tr('app.updateText'), tone: 'info' }),
    )
  }, [toast])

  if (!prefs.onboardingDone) {
    return (
      <OnboardingContainer
        zones={zoneOptions}
        locationId={locationId}
        onSelectZone={setLocationId}
        consent={plan.consent}
        onConsentChange={setConsent}
        onFinish={() => setOnboardingDone(true)}
      />
    )
  }

  const screen =
    tab === 'now' ? (
      <NowContainer
        loading={loading}
        offline={offline}
        zones={zones}
        locationId={locationId}
        clientId={plan.clientId}
        nextSlot={nextSlot}
        alertCount={alerts.length}
        nowMs={nowMs}
        queue={queue}
        onShowRoute={showRoute}
        onOpenZone={showOnMap}
        onOpenLineup={() => setTab('lineup')}
        onOpenGroup={() => setGroupOpen(true)}
        onRetry={live.refresh}
      />
    ) : tab === 'chat' ? (
      <ChatContainer
        chat={chat}
        onShowOnMap={showOnMap}
        offline={offlineNow}
        zones={zones}
        artists={rawArtists}
        clock={forecastData?.clock ?? null}
        ageMin={rawStateAt === null ? null : secondsSince(rawStateAt, nowMs) / 60}
      />
    ) : tab === 'map' ? (
      <Suspense fallback={<Skeleton height={320} />}>
        <MapContainer
          loading={loading}
          zones={zones}
          alerts={alerts}
          selectedZoneId={selectedZoneId}
          locationId={locationId}
          route={route}
          routeAgeSec={routeAgeSec}
          variant={prefs.mapVariant}
          onVariantChange={setMapVariant}
          onSelectZone={setSelectedZoneId}
          onSetLocation={setLocationId}
          updatedAgoSec={secondsSince(forecastAt ?? rawStateAt, nowMs)}
          official={official}
          meetingZoneId={group.meetingZoneId}
        />
      </Suspense>
    ) : (
      <LineupContainer
        loading={loading}
        artists={rawArtists}
        stageNames={stageNames}
        savedIds={plan.savedIds}
        onToggleSlot={plan.toggleSlot}
        onShowOnMap={showOnMap}
      />
    )

  return (
    <>
      <OfflineBanner active={offlineNow} savedAt={rawStateAt} nowMs={nowMs} />
      <AppShellView
        tab={tab}
        onTabChange={setTab}
        connection={connection}
        alerts={alerts}
        onDismissAlert={dismissAlert}
        onAlertShowOnMap={showOnMap}
        locations={zoneOptions}
        locationId={locationId ?? ''}
        onLocationChange={setLocationId}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        badges={savedCount > 0 ? { lineup: savedCount } : undefined}
      >
        {screen}
      </AppShellView>

      <HelpContainer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        zoneId={locationId}
        zoneName={zones.find((z) => z.id === locationId)?.name ?? tr('app.zoneFallback')}
        offline={offlineNow}
      />
      <SettingsContainer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        mapVariant={prefs.mapVariant}
        onMapVariantChange={setMapVariant}
        consent={plan.consent}
        onConsentChange={setConsent}
        zones={zoneOptions}
        locationId={locationId}
        onLocationChange={setLocationId}
        onReplayOnboarding={replayOnboarding}
      />
      <GroupContainer open={groupOpen} onClose={() => setGroupOpen(false)} group={group} zones={zones} />
      <InstallPrompt />
    </>
  )
}

export default function App() {
  return (
    <ToastStack>
      <AppInner />
    </ToastStack>
  )
}
