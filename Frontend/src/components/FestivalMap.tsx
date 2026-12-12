import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { AlertLevel, CrowdLevel, FestivalZone, ZoneName } from '../data/mockFestival';
import type { MapId, MapView, Poi, PoiCategory } from '../data/festivalMap';
import { CATEGORIES, MAPS, POIS, STALLS } from '../data/festivalMap';

interface Props {
  zones: FestivalZone[];
  alerts: { zone: ZoneName; level: AlertLevel }[];
  userLocation: ZoneName;
  selected: ZoneName | null;
  onSelect: (zone: ZoneName | null) => void;
  onSetLocation: (zone: ZoneName) => void;
}

interface Entry {
  key: string;
  name: string;
  category: PoiCategory;
  poi: Poi;
  stall: boolean;
}

const CROWD_LABEL: Record<CrowdLevel, string> = { low: 'Liber', moderate: 'Mediu', high: 'Aglomerat' };
const CROWD_COLOR: Record<CrowdLevel, string> = { low: '#1fa97a', moderate: '#f2a20c', high: '#e5484d' };

const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const colorOf = (c: PoiCategory) => CATEGORIES.find((x) => x.id === c)?.color ?? '#333';
const labelOf = (c: PoiCategory) => CATEGORIES.find((x) => x.id === c)?.label ?? '';

const ALL_ENTRIES: Entry[] = [
  ...POIS.map((poi) => ({ key: poi.id, name: poi.name, category: poi.category, poi, stall: false })),
  ...STALLS.flatMap((s, i) => {
    const poi = POIS.find((x) => x.id === s.area);
    return poi ? [{ key: `s${i}`, name: s.name, category: s.category, poi, stall: true }] : [];
  }),
];

// Fereastra vizibilă este un pătrat de latură s, centrat în (cx, cy)
const clamp = (v: MapView, id: MapId): MapView => {
  const { w, h } = MAPS[id];
  const max = Math.max(w, h);
  const s = Math.min(max, Math.max(max * 0.22, v.s));
  const lim = (c: number, dim: number) => (s >= dim ? dim / 2 : Math.min(dim - s / 2, Math.max(s / 2, c)));
  return { cx: lim(v.cx, w), cy: lim(v.cy, h), s };
};

export default function FestivalMap({ zones, alerts, userLocation, selected, onSelect, onSetLocation }: Props) {
  const [mapId, setMapId] = useState<MapId>('festival');
  const [view, setView] = useState<MapView>(MAPS.festival.regions[0].view);
  const [cat, setCat] = useState<PoiCategory | 'all'>('all');
  const [poi, setPoi] = useState<Poi | null>(null);
  const [stall, setStall] = useState<string | null>(null);
  const [crowd, setCrowd] = useState(false);
  const [query, setQuery] = useState('');
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const map = MAPS[mapId];
  const k = view.s / 420; // unități per "pixel" aproximativ, ca elementele să rămână lizibile

  const goTo = (p: Poi) => {
    setMapId(p.map);
    setView((v) => clamp({ cx: p.x, cy: p.y, s: Math.min(v.s, 300) }, p.map));
  };

  // Când asistentul alege o zonă, o arătăm pe hartă
  useEffect(() => {
    if (!selected) return;
    const p = POIS.find((x) => x.zone === selected);
    if (p) {
      setPoi(p);
      setStall(null);
      setCat('all');
      goTo(p);
    }
  }, [selected]);

  const open = (poi2: Poi, stallName: string | null) => {
    if (drag.current?.moved) return;
    setPoi(poi2);
    setStall(stallName);
    setQuery('');
    if (poi2.map !== mapId) setCat('all');
    goTo(poi2);
    onSelect(poi2.zone ?? null);
  };

  const switchMap = (id: MapId) => {
    setMapId(id);
    setCat('all');
    setPoi(null);
    setStall(null);
    onSelect(null);
    setView(MAPS[id].regions[0].view);
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || !(e.buttons & 1)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (!d.moved) return;
    setView((v) => clamp({ cx: v.cx - (dx * v.s) / rect.width, cy: v.cy - (dy * v.s) / rect.height, s: v.s }, mapId));
    d.x = e.clientX;
    d.y = e.clientY;
  };

  const zoom = (f: number) => setView((v) => clamp({ ...v, s: v.s * f }, mapId));

  const mapPois = POIS.filter((x) => x.map === mapId);
  const visible = mapPois.filter((x) => cat === 'all' || x.category === cat);
  const catsHere = CATEGORIES.filter((c) => mapPois.some((x) => x.category === c.id));
  const stallsHere = cat === 'all' ? [] : ALL_ENTRIES.filter((e) => e.stall && e.category === cat && e.poi.map === mapId);
  const results = useMemo(() => {
    const q = norm(query.trim());
    if (q.length < 2) return [];
    return ALL_ENTRIES.filter((e) => norm(e.name).includes(q)).slice(0, 8);
  }, [query]);

  const me = POIS.find((x) => x.zone === userLocation);
  const zoneData = poi?.zone ? zones.find((z) => z.name === poi.zone) : undefined;
  const vb = `${view.cx - view.s / 2} ${view.cy - view.s / 2} ${view.s} ${view.s}`;

  return (
    <div className="fm">
      <div className="chips">
        {(Object.keys(MAPS) as MapId[]).map((id) => (
          <button key={id} type="button" className={mapId === id ? 'on' : ''} onClick={() => switchMap(id)}>
            {MAPS[id].label}
          </button>
        ))}
      </div>

      <div className="search">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Caută: KFC, toalete, Nibiru Arena…"
          aria-label="Caută pe hartă"
        />
        {results.length > 0 && (
          <ul className="results">
            {results.map((r) => (
              <li key={r.key}>
                <button type="button" onClick={() => open(r.poi, r.stall ? r.name : null)}>
                  <span className="pi" style={{ background: colorOf(r.category) }}>{r.poi.icon}</span>
                  <span>
                    <b>{r.name}</b>
                    <small>{r.stall ? `${labelOf(r.category)} · în ${r.poi.name}` : labelOf(r.category)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim().length >= 2 && results.length === 0 && <p className="hint">Nu am găsit „{query}”.</p>}
      </div>

      <div className="chips">
        <button type="button" className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>Tot</button>
        {catsHere.map((c) => (
          <button key={c.id} type="button" className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
            <i style={{ background: c.color }} /> {c.label}
          </button>
        ))}
      </div>

      <div className="fmap-wrap">
        <svg className="fmap" viewBox={vb} onPointerDown={onDown} onPointerMove={onMove} role="img" aria-label="Harta festivalului">
          <rect x={-800} y={-800} width={2400} height={2400} fill="#0a0f0a" />
          <image href={map.src} x={0} y={0} width={map.w} height={map.h} />

          {crowd && mapId === 'festival' &&
            zones.map((z) => {
              const a = POIS.find((x) => x.zone === z.name);
              if (!a) return null;
              return (
                <g key={z.id} pointerEvents="none">
                  <circle cx={a.x} cy={a.y} r={38} fill={CROWD_COLOR[z.crowd]} opacity={0.4} />
                  <text x={a.x} y={a.y + 5 * k} fontSize={14 * k} fontWeight={800} textAnchor="middle" fill="#fff" stroke="#000" strokeWidth={3 * k} paintOrder="stroke">
                    {z.occupancy}%
                  </text>
                </g>
              );
            })}

          {mapId === 'festival' &&
            alerts.map((al) => {
              const a = POIS.find((x) => x.zone === al.zone);
              if (!a) return null;
              return (
                <circle key={al.zone} className="pulse" pointerEvents="none" cx={a.x} cy={a.y} r={26} fill="none"
                  stroke={al.level === 'critical' ? '#e5484d' : '#f2a20c'} strokeWidth={5 * k} />
              );
            })}

          {visible.map((x) => {
            const on = poi?.id === x.id;
            const big = cat !== 'all' || on;
            return (
              <g key={x.id} onClick={() => open(x, null)} style={{ cursor: 'pointer' }}>
                <circle cx={x.x} cy={x.y} r={16 * k} fill="transparent" />
                {on && <circle className="pulse" cx={x.x} cy={x.y} r={15 * k} fill="none" stroke="#fff" strokeWidth={3 * k} />}
                <circle cx={x.x} cy={x.y} r={(big ? 11 : 6) * k} fill={colorOf(x.category)} stroke="#fff" strokeWidth={1.6 * k} />
                {big && (
                  <text x={x.x} y={x.y + 4 * k} fontSize={11 * k} fontWeight={800} textAnchor="middle" fill="#fff">
                    {x.icon}
                  </text>
                )}
                {big && (
                  <text x={x.x} y={x.y + 24 * k} fontSize={10 * k} fontWeight={700} textAnchor="middle" fill="#fff" stroke="#000" strokeWidth={3 * k} paintOrder="stroke">
                    {x.name}
                  </text>
                )}
              </g>
            );
          })}

          {me && mapId === 'festival' && (
            <g pointerEvents="none">
              <rect x={me.x - 14 * k} y={me.y - 34 * k} width={28 * k} height={15 * k} rx={7 * k} fill="#ff4d8d" stroke="#fff" strokeWidth={1.5 * k} />
              <text x={me.x} y={me.y - 23 * k} fontSize={10 * k} fontWeight={800} textAnchor="middle" fill="#fff">TU</text>
            </g>
          )}
        </svg>

        <div className="zoom">
          <button type="button" onClick={() => zoom(1 / 1.4)} aria-label="Mărește">+</button>
          <button type="button" onClick={() => zoom(1.4)} aria-label="Micșorează">−</button>
        </div>
      </div>

      <div className="chips regions">
        {map.regions.length > 1 &&
          map.regions.map((r) => (
            <button key={r.label} type="button" onClick={() => setView(clamp(r.view, mapId))}>{r.label}</button>
          ))}
        {mapId === 'festival' && (
          <button type="button" className={crowd ? 'on' : ''} onClick={() => setCrowd((c) => !c)}>Aglomerație</button>
        )}
      </div>

      {poi ? (
        <div className="detail">
          <div className="detail-head">
            <h2>{stall ?? poi.name}</h2>
            {zoneData && <span className={`tag ${zoneData.crowd}`}>{CROWD_LABEL[zoneData.crowd]}</span>}
          </div>
          {stall && <p className="meta">Zonă: {poi.name}. Poziția exactă a standului nu e marcată pe hartă.</p>}
          {zoneData ? (
            <>
              <div className="bar"><div className={`fill ${zoneData.crowd}`} style={{ width: `${zoneData.occupancy}%` }} /></div>
              <p className="meta">{zoneData.occupancy}% ocupat · ~{zoneData.walkMinutes} min de mers</p>
              <p>{zoneData.note}</p>
            </>
          ) : (
            !stall && poi.note && <p>{poi.note}</p>
          )}
          <div className="row">
            {poi.zone && poi.zone !== userLocation && (
              <button type="button" className="btn small" onClick={() => onSetLocation(poi.zone as ZoneName)}>Sunt aici</button>
            )}
            <button type="button" className="btn small ghost" onClick={() => { setPoi(null); setStall(null); onSelect(null); }}>Închide</button>
          </div>
        </div>
      ) : (
        <p className="hint">Caută sau alege o categorie, apoi atinge un punct. Trage harta ca să te miști.</p>
      )}

      {cat !== 'all' && (
        <ul className="plist">
          {visible.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => open(x, null)}>
                <span className="pi" style={{ background: colorOf(x.category) }}>{x.icon}</span>
                {x.name}
              </button>
            </li>
          ))}
          {stallsHere.map((e) => (
            <li key={e.key}>
              <button type="button" onClick={() => open(e.poi, e.name)}>
                <span className="pi small" style={{ background: colorOf(e.category) }}>{e.poi.icon}</span>
                <span><b>{e.name}</b><small>în {e.poi.name}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
