import type {
  AlertLevel,
  ArtistSlot,
  ChatResponsePayload,
  ConciergeCard,
  CrowdLevel,
  FestivalZone,
  ZoneName,
} from '../data/mockFestival';
import { FESTIVAL_ZONES } from '../data/mockFestival';

// Gol = cale relativă: în dev trece prin proxy-ul Vite (/api -> :8001), merge și de pe telefon.
export const API_BASE: string = import.meta.env.VITE_API_URL ?? '';

/* ---------- Tipuri backend (FastAPI) ---------- */
interface ApiZone {
  id: string;
  name: string;
  capacity_percent: number;
  wait_time_minutes?: number;
  status?: 'open' | 'crowded' | 'closed';
}
interface ApiArtist {
  id: string | number;
  name: string;
  stage_id: string;
  genre: string;
  start_time: string;
  end_time: string;
  status?: 'on_time' | 'delayed_15m' | 'delayed_30m' | 'cancelled';
  delay_minutes?: number;
  is_headliner?: boolean;
}
interface ApiIncident {
  id: string | number;
  severity?: 'info' | 'warning' | 'critical';
  title: string;
  description?: string;
  affected_zone_id?: string | null;
  timestamp?: string;
  resolved?: boolean;
}
interface ApiState {
  zones: ApiZone[];
  lineup: ApiArtist[];
  incidents: ApiIncident[];
}
interface ApiChat {
  reply: string;
  highlight_zone?: string | null;
  cards?: { title: string; subtitle: string; badge?: string | null; zone?: string | null }[];
  alert_level?: string;
}

/* ---------- Tipuri folosite de UI ---------- */
export interface LineupSlot extends ArtistSlot {
  status: 'on_time' | 'delayed_15m' | 'delayed_30m' | 'cancelled';
  delayMinutes: number;
  isHeadliner: boolean;
}
export interface LiveIncident {
  id: string;
  title: string;
  description: string;
  level: AlertLevel;
  zone: ZoneName | null;
}
export interface LiveState {
  zones: FestivalZone[];
  lineup: LineupSlot[];
  incidents: LiveIncident[];
}

/* ---------- ID-uri ---------- */
const ID_TO_NAME: Record<string, ZoneName> = {
  main_stage: 'Main Stage',
  techno_tent: 'Techno Tent',
  chill_garden: 'Chill Garden',
  food_court_nord: 'Food Court Nord',
  bar_central: 'Bar Central',
  medical_point: 'Medical & Info Point',
};
const NAME_TO_ID = Object.fromEntries(
  Object.entries(ID_TO_NAME).map(([id, name]) => [name, id]),
) as Record<ZoneName, string>;
const ZONE_NAMES = Object.values(ID_TO_NAME);

const toZone = (v?: string | null): ZoneName | null => {
  if (!v) return null;
  if (ID_TO_NAME[v]) return ID_TO_NAME[v];
  return ZONE_NAMES.find((n) => n === v) ?? null;
};

const inferZone = (text: string): ZoneName | undefined => {
  const t = text.toLowerCase();
  return ZONE_NAMES.find((n) => t.includes(n.toLowerCase()));
};

/* ---------- Mapări ---------- */
const crowdOf = (pct: number, status?: string): CrowdLevel =>
  pct >= 70 || status === 'crowded' ? 'high' : pct >= 40 ? 'moderate' : 'low';

function mapZone(z: ApiZone): FestivalZone | null {
  const name = ID_TO_NAME[z.id];
  const base = FESTIVAL_ZONES.find((f) => f.name === name);
  if (!name || !base) return null;
  const occupancy = Math.round(Math.min(100, Math.max(0, z.capacity_percent ?? 0)));
  const wait = z.wait_time_minutes ?? 0;
  const note = [
    z.status === 'closed' ? 'Zonă închisă momentan.' : '',
    z.status !== 'closed' && wait > 0 ? `Așteptare ~${wait} min.` : '',
    base.note,
  ]
    .filter(Boolean)
    .join(' ');
  return { ...base, crowd: crowdOf(occupancy, z.status), occupancy, note };
}

const hm = (t: string): string => {
  const m = /(\d{1,2}):(\d{2})/.exec(t);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '00:00';
};
const shift = (t: string, delta: number): string => {
  if (!delta) return t;
  const [h, m] = t.split(':').map(Number);
  const total = (((h * 60 + m + delta) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

function mapArtist(a: ApiArtist): LineupSlot {
  const status = a.status ?? 'on_time';
  const delay = status === 'cancelled' ? 0 : a.delay_minutes ?? 0;
  return {
    id: String(a.id),
    artist: a.name,
    stage: (toZone(a.stage_id) ?? 'Main Stage') as ArtistSlot['stage'],
    genre: a.genre,
    startTime: shift(hm(a.start_time), delay),
    endTime: shift(hm(a.end_time), delay),
    day: 'Sâmbătă',
    status,
    delayMinutes: delay,
    isHeadliner: !!a.is_headliner,
  };
}

const levelOf = (v?: string): AlertLevel =>
  v === 'critical' ? 'critical' : v === 'warning' ? 'warning' : 'normal';

/* ---------- Apeluri ---------- */
export async function fetchState(): Promise<LiveState> {
  const res = await fetch(`${API_BASE}/api/state`, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`state ${res.status}`);
  const d = (await res.json()) as ApiState;
  return {
    zones: (d.zones ?? []).map(mapZone).filter((z): z is FestivalZone => z !== null),
    lineup: (d.lineup ?? []).map(mapArtist),
    incidents: (d.incidents ?? [])
      .filter((i) => !i.resolved)
      .map((i) => ({
        id: String(i.id),
        title: i.title,
        description: i.description ?? '',
        level: levelOf(i.severity),
        zone: toZone(i.affected_zone_id),
      })),
  };
}

export async function sendChat(message: string, location: ZoneName): Promise<ChatResponsePayload> {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, user_location: NAME_TO_ID[location] }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`chat ${res.status}`);
  const d = (await res.json()) as ApiChat;
  const cards: ConciergeCard[] = (d.cards ?? []).map((c) => ({
    title: c.title,
    subtitle: c.subtitle,
    badge: c.badge ?? undefined,
    zone: toZone(c.zone) ?? inferZone(`${c.title} ${c.subtitle}`),
  }));
  return {
    reply: d.reply,
    highlight_zone: toZone(d.highlight_zone),
    cards,
    alert_level: levelOf(d.alert_level),
  };
}
