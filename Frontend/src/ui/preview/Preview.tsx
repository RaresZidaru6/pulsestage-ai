import { Compass, Map as MapIcon, Bell, Heart, Sparkles, Utensils } from 'lucide-react'
import { Suspense, lazy, useState, type ReactNode } from 'react'
import { illustrationLabels, illustrations, type IllustrationName } from '../../assets/illustrations'
import {
  AnimatedNumber,
  Badge,
  BottomNav,
  Button,
  Card,
  Chip,
  EmptyState,
  ForecastBand,
  IconButton,
  LivePulse,
  PressableCard,
  ProgressBar,
  Segmented,
  Sheet,
  Skeleton,
  Sparkline,
  Tabs,
  Tag,
  ThemeToggle,
  ToastStack,
  useMotionPrefs,
  useToast,
  type ForecastPoint,
} from '..'
import './preview.css'

const FORECAST: ForecastPoint[] = [
  { label: '20:00', mean: 38, lo: 32, hi: 44 },
  { label: '20:30', mean: 46, lo: 38, hi: 54 },
  { label: '21:00', mean: 58, lo: 47, hi: 69 },
  { label: '21:30', mean: 74, lo: 59, hi: 88 },
  { label: '22:00', mean: 86, lo: 68, hi: 99 },
  { label: '22:30', mean: 78, lo: 60, hi: 93 },
  { label: '23:00', mean: 62, lo: 46, hi: 78 },
]

const ILLUSTRATIONS = Object.keys(illustrations) as IllustrationName[]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pv-section">
      <h2 className="pv-h2">{title}</h2>
      {children}
    </section>
  )
}

function ToastButtons() {
  const toast = useToast()
  return (
    <div className="pv-row">
      <Button variant="secondary" onClick={() => toast.push({ title: 'Plan salvat', description: 'Îl vezi în fila „Planul meu”.', tone: 'success' })}>
        Succes
      </Button>
      <Button variant="secondary" onClick={() => toast.push({ title: 'Se aglomerează Scena Mare', description: 'Încearcă zona Food Court.', tone: 'warning', action: { label: 'Vezi alternativa', onClick: () => undefined } })}>
        Avertisment
      </Button>
      <Button variant="danger" onClick={() => toast.push({ title: 'Alertă critică', description: 'Urmează instrucțiunile staff-ului.', tone: 'critical' })}>
        Critic
      </Button>
      <Button variant="ghost" onClick={() => toast.push({ title: 'Actualizat acum 40 s', tone: 'info' })}>
        Info
      </Button>
    </div>
  )
}

function Gallery() {
  const { forcedReduced, setForcedReduced } = useMotionPrefs()
  const [tab, setTab] = useState<'now' | 'next' | 'saved'>('now')
  const [nav, setNav] = useState<'map' | 'plan' | 'alerts' | 'help'>('map')
  const [seg, setSeg] = useState<'all' | 'free'>('all')
  const [chips, setChips] = useState<string[]>(['food'])
  const [sheet, setSheet] = useState(false)
  const [pct, setPct] = useState(42)
  const [loading, setLoading] = useState(false)

  const toggleChip = (id: string) => setChips((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  return (
    <div className="ps-ui ps-page pv-page">
      <header className="pv-head">
        <div>
          <h1 className="pv-h1">PulseStage · Design system</h1>
          <p className="pv-muted">Previzualizare (doar dev). Day / Night, reduced motion simulat.</p>
        </div>
        <div className="pv-row">
          <ThemeToggle />
          <Chip selected={forcedReduced} onClick={() => setForcedReduced(!forcedReduced)}>
            Reduced motion
          </Chip>
        </div>
      </header>

      <main className="pv-main">
        <Section title="Butoane">
          <div className="pv-row">
            <Button>Continuă</Button>
            <Button variant="live" icon={<Sparkles size={18} />}>
              Live acum
            </Button>
            <Button variant="secondary">Secundar</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Șterge</Button>
            <Button disabled>Dezactivat</Button>
            <Button
              loading={loading}
              onClick={() => {
                setLoading(true)
                window.setTimeout(() => setLoading(false), 1200)
              }}
            >
              Se încarcă
            </Button>
          </div>
          <div className="pv-row">
            <Button size="lg" block>
              Trimite planul (lg, block)
            </Button>
          </div>
          <div className="pv-row">
            <IconButton label="Notificări" icon={<Bell size={22} />} />
            <IconButton label="Favorite" variant="soft" icon={<Heart size={22} />} />
            <IconButton label="Explorează" variant="outline" icon={<Compass size={22} />} />
          </div>
        </Section>

        <Section title="Chip, Badge, Tag, Segmented">
          <div className="pv-row">
            {[
              ['food', 'Mâncare'],
              ['music', 'Muzică'],
              ['quiet', 'Liniște'],
            ].map(([id, label]) => (
              <Chip key={id} selected={chips.includes(id)} onClick={() => toggleChip(id)}>
                {label}
              </Chip>
            ))}
          </div>
          <div className="pv-row">
            <Badge tone="free" dot>Liber</Badge>
            <Badge tone="mid" dot>Mediu</Badge>
            <Badge tone="high" dot>Aglomerat</Badge>
            <Badge tone="closed" dot>Închis</Badge>
            <Badge tone="live">Live</Badge>
            <Badge>Nou</Badge>
            <Tag icon={<Utensils size={12} />}>Food Court</Tag>
            <Tag>21:30</Tag>
          </div>
          <Segmented
            ariaLabel="Filtru zone"
            value={seg}
            onChange={setSeg}
            options={[
              { value: 'all', label: 'Toate' },
              { value: 'free', label: 'Doar libere' },
            ]}
          />
        </Section>

        <Section title="Card, LivePulse, AnimatedNumber, ProgressBar">
          <div className="pv-grid">
            <Card>
              <div className="pv-between">
                <h3 className="pv-h3">Scena Mare</h3>
                <LivePulse />
              </div>
              <p className="pv-big">
                <AnimatedNumber value={pct} format={(v) => `${Math.round(v)}%`} />
              </p>
              <ProgressBar label="Ocupare" value={pct} tone={pct > 80 ? 'high' : pct > 55 ? 'mid' : 'free'} />
              <p className="pv-muted">Actualizat acum 40 s · interval 36–48%</p>
              <div className="pv-row">
                <Button variant="secondary" onClick={() => setPct((v) => Math.max(0, v - 17))}>−17</Button>
                <Button variant="secondary" onClick={() => setPct((v) => Math.min(100, v + 17))}>+17</Button>
              </div>
            </Card>
            <PressableCard live>
              <h3 className="pv-h3">Card apăsabil</h3>
              <p className="pv-muted">Press scale(.97), glow „live” în Night.</p>
              <div className="pv-row">
                <Sparkline label="Ocupare în ultima oră: în creștere" values={[22, 26, 25, 33, 41, 38, 52, 61]} tone="mid" />
                <Sparkline label="Ocupare stabilă" values={[30, 31, 29, 30, 32, 31]} tone="free" />
              </div>
            </PressableCard>
          </div>
        </Section>

        <Section title="ForecastBand (prognoză cu interval)">
          <Card>
            <ForecastBand points={FORECAST} threshold={85} nowIndex={2} label="Prognoză ocupare Scena Mare: vârf în jur de 86% la 22:00, interval 68–99%" caption="Actualizat acum 40 s · interval de încredere 80%" />
          </Card>
        </Section>

        <Section title="Skeleton">
          <Card>
            <div className="pv-stack">
              <Skeleton width="55%" height={20} />
              <Skeleton height={14} />
              <Skeleton width="80%" height={14} />
              <div className="pv-row">
                <Skeleton width={44} height={44} circle />
                <Skeleton width={120} height={44} />
              </div>
            </div>
          </Card>
        </Section>

        <Section title="Tabs (tranziție de conținut)">
          <Tabs
            ariaLabel="Program"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'now', label: 'Acum' },
              { id: 'next', label: 'Urmează' },
              { id: 'saved', label: 'Salvate' },
            ]}
          >
            <Card flat>
              <p>
                {tab === 'now' && 'Pe scenă acum: Aurora Echo. Zona e liberă.'}
                {tab === 'next' && 'La 22:00 urmează headlinerul. Se estimează aglomerație.'}
                {tab === 'saved' && 'Nu ai salvat încă niciun concert.'}
              </p>
            </Card>
          </Tabs>
        </Section>

        <Section title="Sheet și Toast">
          <div className="pv-row">
            <Button onClick={() => setSheet(true)}>Deschide sheet</Button>
          </div>
          <ToastButtons />
          <Sheet open={sheet} onClose={() => setSheet(false)} title="Detalii zonă" description="Trage de mâner în jos, apasă Esc sau atinge fundalul pentru a închide.">
            <div className="pv-stack">
              <ProgressBar label="Ocupare" value={64} tone="mid" />
              <p>Zona se aglomerează spre seară. Alternativa recomandată: Food Court (liber, 2 minute pe jos).</p>
              <Button block onClick={() => setSheet(false)}>Am înțeles</Button>
            </div>
          </Sheet>
        </Section>

        <Section title="Ilustrații (7)">
          <div className="pv-ill">
            {ILLUSTRATIONS.map((name) => {
              const Art = illustrations[name]
              return (
                <figure key={name} className="pv-fig">
                  <Art title={illustrationLabels[name]} />
                  <figcaption className="pv-muted">{illustrationLabels[name]}</figcaption>
                </figure>
              )
            })}
          </div>
        </Section>

        <Section title="EmptyState">
          <Card>
            <EmptyState illustration="offline" title="Ești offline" description="Afișăm ultimele date salvate. Revenim când ai din nou semnal." action={<Button variant="secondary">Reîncearcă</Button>} />
          </Card>
        </Section>
      </main>

      <div className="pv-nav">
        <BottomNav
          value={nav}
          onChange={setNav}
          items={[
            { id: 'map', label: 'Hartă', icon: <MapIcon size={22} /> },
            { id: 'plan', label: 'Plan', icon: <Sparkles size={22} /> },
            { id: 'alerts', label: 'Alerte', icon: <Bell size={22} />, badge: 3 },
            { id: 'help', label: 'Ajutor', icon: <Heart size={22} /> },
          ]}
        />
      </div>
    </div>
  )
}

const ScreensPreview = lazy(() => import('./ScreensPreview'))

type PreviewMode = 'components' | 'screens'

export default function Preview() {
  const [mode, setMode] = useState<PreviewMode>(() => (new URLSearchParams(window.location.search).get('view') === 'screens' ? 'screens' : 'components'))
  return (
    <ToastStack>
      <div className="ps-ui pv-modes-bar">
        <div className="pv-modes">
          <Segmented<PreviewMode>
            ariaLabel="Previzualizare"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'components', label: 'Componente' },
              { value: 'screens', label: 'Ecrane' },
            ]}
          />
        </div>
      </div>
      {mode === 'screens' ? (
        <Suspense fallback={null}>
          <div className="ps-ui ps-page pv-page">
            <ScreensPreview />
          </div>
        </Suspense>
      ) : (
        <Gallery />
      )}
    </ToastStack>
  )
}
