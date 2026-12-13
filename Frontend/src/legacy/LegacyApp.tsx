// Copia App.tsx de dinainte de modernizare (neimportata; ramane pentru referinta si rollback).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AlertLevel, ChatMessage, ChatResponsePayload, FestivalZone, ZoneName } from '../data/mockFestival';
import { FESTIVAL_ZONES, LINEUP_SLOTS, QUICK_PROMPTS, getMockConciergeReply } from '../data/mockFestival';
import type { LineupSlot, LiveIncident } from '../lib/api';
import { sendChat } from '../lib/api';
import type { StreamEvent } from '../lib/api/types';
import type { ConnectionState } from '../lib/realtime';
import { useLiveState } from '../hooks/useLiveState';
import { ToastStack, useToast } from '../ui';
import FestivalMap from '../components/FestivalMap';

type View = 'chat' | 'map' | 'lineup';

const ALERT_LABEL: Record<AlertLevel, string> = {
  normal: 'Totul ok',
  warning: 'Atenție',
  critical: 'Urgent',
};

const toMinutes = (t: string): number => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const span = (s: LineupSlot): [number, number] => {
  const a = toMinutes(s.startTime);
  let b = toMinutes(s.endTime);
  if (b <= a) b += 1440; // set care trece de miezul nopții
  return [a, b];
};

const overlaps = (x: LineupSlot, y: LineupSlot): boolean => {
  const [a1, a2] = span(x);
  const [b1, b2] = span(y);
  return a1 < b2 && b1 < a2;
};

const statusLabel = (s: LineupSlot): string =>
  s.status === 'cancelled' ? 'Anulat' : s.status !== 'on_time' ? `Întârziat ${s.delayMinutes} min` : '';

const nowLabel = (): string =>
  new Date().toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

// Date locale folosite doar până răspunde serverul (sau dacă nu răspunde deloc)
const FALLBACK_LINEUP: LineupSlot[] = LINEUP_SLOTS.map((s) => ({
  ...s,
  status: 'on_time',
  delayMinutes: 0,
  isHeadliner: false,
}));

const vibrateCritical = (): void => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate([200, 100, 200]);
};

const CONNECTION_LABEL = (c: ConnectionState, lastUpdated: number | null, now: number): string => {
  if (c === 'live') return 'Live';
  if (c === 'polling') return 'Live (polling)';
  if (c === 'reconnecting') return 'Reconectare…';
  if (lastUpdated === null) return 'Offline · date locale';
  const m = Math.max(0, Math.floor((now - lastUpdated) / 60000));
  return m < 1 ? 'Offline · acum <1 min' : `Offline · acum ${m} min`;
};

function AppInner() {
  const toast = useToast();
  const [view, setView] = useState<View>('chat');
  const [userLocation, setUserLocation] = useState<ZoneName>('Bar Central');
  const [selected, setSelected] = useState<ZoneName | null>(null);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Salut! Te ajut să găsești zonele libere, să te întâlnești cu prietenii și să nu ratezi concertele. Alege o întrebare sau scrie-mi.',
      timestamp: nowLabel(),
      alertLevel: 'normal',
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Date live: stare initială + SSE (cu polling ca rezervă); toast + vibrație la incident critic
  const onLiveEvent = useCallback(
    (e: StreamEvent) => {
      if (e.type !== 'incident.published' || e.data.severity !== 'critical') return;
      vibrateCritical();
      const title = typeof e.data.title === 'string' ? e.data.title : 'Alertă critică';
      const description = typeof e.data.description === 'string' ? e.data.description : undefined;
      toast.push({ title, description, tone: 'critical' });
    },
    [toast],
  );
  const live = useLiveState({ audience: 'public', onEvent: onLiveEvent });
  const zones: FestivalZone[] = live.state && live.state.zones.length > 0 ? live.state.zones : FESTIVAL_ZONES;
  const lineup: LineupSlot[] = live.state?.lineup ?? FALLBACK_LINEUP;
  const incidents: LiveIncident[] = live.state?.incidents ?? [];
  const online = live.connection === 'live' || live.connection === 'polling';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (live.connection !== 'offline') return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 15000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [live.connection]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, typing]);

  const savedSlots = useMemo(
    () => lineup.filter((s) => saved.includes(s.id) && s.status !== 'cancelled'),
    [lineup, saved],
  );

  const conflicts = useMemo(() => {
    const pairs: [LineupSlot, LineupSlot][] = [];
    for (let i = 0; i < savedSlots.length; i++) {
      for (let j = i + 1; j < savedSlots.length; j++) {
        if (overlaps(savedSlots[i], savedSlots[j])) pairs.push([savedSlots[i], savedSlots[j]]);
      }
    }
    return pairs;
  }, [savedSlots]);

  const conflictIds = new Set(conflicts.flat().map((s) => s.id));

  const toasts = incidents
    .filter((i) => i.level !== 'normal' && !dismissed.includes(i.id))
    .sort((a, b) => (a.level === 'critical' ? -1 : 0) - (b.level === 'critical' ? -1 : 0))
    .slice(0, 2);

  const mapAlerts = incidents
    .filter((i) => i.zone && i.level !== 'normal')
    .map((i) => ({ zone: i.zone as ZoneName, level: i.level }));

  const showOnMap = (zone: ZoneName) => {
    setSelected(zone);
    setView('map');
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || typing) return;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text, timestamp: nowLabel() },
    ]);
    setInput('');
    setTyping(true);
    let res: ChatResponsePayload;
    try {
      res = await sendChat(text, userLocation);
    } catch {
      res = getMockConciergeReply(text, userLocation); // rezervă dacă serverul nu răspunde
    }
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        sender: 'ai',
        text: res.reply,
        timestamp: nowLabel(),
        highlightZone: res.highlight_zone ?? null,
        cards: res.cards,
        alertLevel: res.alert_level ?? 'normal',
      },
    ]);
    if (res.highlight_zone) setSelected(res.highlight_zone);
    setTyping(false);
  };

  const toggleSlot = (id: string) =>
    setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="app" data-view={view}>
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden="true">P</span>
          <div>
            <h1>PulseStage</h1>
            <p>
              <span className={`dot ${online ? 'on' : ''}`} />
              {CONNECTION_LABEL(live.connection, live.lastUpdated, now)}
            </p>
          </div>
        </div>
        <label className="where">
          <span>Ești la</span>
          <select value={userLocation} onChange={(e) => setUserLocation(e.target.value as ZoneName)}>
            {FESTIVAL_ZONES.map((z) => (
              <option key={z.id} value={z.name}>{z.name}</option>
            ))}
          </select>
        </label>
      </header>

      {toasts.length > 0 && (
        <div className="toasts" role="alert">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.level}`}>
              <div>
                <strong>{t.title}</strong>
                {t.description && <small>{t.description}</small>}
              </div>
              <div className="toast-actions">
                {t.zone && (
                  <button type="button" className="btn small ghost" onClick={() => showOnMap(t.zone as ZoneName)}>
                    Pe hartă
                  </button>
                )}
                <button type="button" className="x" aria-label="Închide" onClick={() => setDismissed((d) => [...d, t.id])}>
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <main className="layout">
        {/* HARTĂ */}
        <section className="map-col" aria-label="Harta festivalului">
          <FestivalMap
            zones={zones}
            alerts={mapAlerts}
            userLocation={userLocation}
            selected={selected}
            onSelect={setSelected}
            onSetLocation={setUserLocation}
          />
        </section>

        {/* CONCIERGE */}
        <section className="panel chat" aria-label="Asistent">
          <div className="messages">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.sender}`}>
                {m.sender === 'ai' && m.alertLevel && m.alertLevel !== 'normal' && (
                  <span className={`alert ${m.alertLevel}`}>{ALERT_LABEL[m.alertLevel]}</span>
                )}
                <p>{m.text}</p>
                {m.cards && m.cards.length > 0 && (
                  <div className="cards">
                    {m.cards.map((c, i) => (
                      <div key={`${c.title}-${i}`} className="card">
                        <div>
                          <strong>{c.title}</strong>
                          <small>{c.subtitle}</small>
                        </div>
                        <div className="card-actions">
                          {c.badge && <span className="badge">{c.badge}</span>}
                          {c.zone && (
                            <button type="button" className="btn small" onClick={() => showOnMap(c.zone as ZoneName)}>
                              Pe hartă
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {m.highlightZone && !m.cards?.some((c) => c.zone) && (
                  <button type="button" className="btn small" onClick={() => showOnMap(m.highlightZone as ZoneName)}>
                    Vezi pe hartă
                  </button>
                )}
                <time>{m.timestamp}</time>
              </div>
            ))}
            {typing && (
              <div className="msg ai typing" aria-label="Se scrie">
                <span /><span /><span />
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="quick">
            {QUICK_PROMPTS.map((q) => (
              <button key={q} type="button" onClick={() => void send(q)}>{q}</button>
            ))}
          </div>

          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Scrie ce ai nevoie…"
              aria-label="Mesaj"
            />
            <button type="submit" className="btn" disabled={!input.trim() || typing}>Trimite</button>
          </form>
        </section>

        {/* LINEUP */}
        <section className="panel lineup" aria-label="Programul meu">
          <div className="lineup-scroll">
            <h2>Programul de sâmbătă</h2>
            <p className="meta">Adaugă concertele dorite. Te avertizăm dacă se suprapun.</p>

            {conflicts.length > 0 && (
              <div className="conflict" role="alert">
                <strong>Ai suprapuneri în program</strong>
                {conflicts.map(([a, b]) => (
                  <p key={a.id + b.id}>
                    {a.artist} ({a.startTime}–{a.endTime}) se suprapune cu {b.artist} ({b.startTime}–{b.endTime}). Alege unul dintre ele.
                  </p>
                ))}
              </div>
            )}

            <ul className="slots">
              {lineup.map((s) => {
                const isSaved = saved.includes(s.id);
                const label = statusLabel(s);
                return (
                  <li
                    key={s.id}
                    className={`slot ${isSaved ? 'saved' : ''} ${conflictIds.has(s.id) ? 'clash' : ''}`}
                  >
                    <div className="time">
                      <b>{s.startTime}</b>
                      <span>{s.endTime}</span>
                    </div>
                    <div className="info">
                      <strong>{s.artist}</strong>
                      <small>{s.genre}</small>
                      {label && (
                        <span className={`alert ${s.status === 'delayed_15m' ? 'warning' : 'critical'}`}>{label}</span>
                      )}
                      <button type="button" className="link" onClick={() => showOnMap(s.stage)}>
                        {s.stage} · vezi pe hartă
                      </button>
                    </div>
                    <button
                      type="button"
                      className={`btn small ${isSaved ? 'ghost' : ''}`}
                      disabled={s.status === 'cancelled' && !isSaved}
                      onClick={() => toggleSlot(s.id)}
                    >
                      {isSaved ? 'Scoate' : 'Adaugă'}
                    </button>
                  </li>
                );
              })}
            </ul>

            <p className="meta">
              {savedSlots.length === 0
                ? 'Nu ai adăugat niciun concert încă.'
                : `${savedSlots.length} concerte în programul tău.`}
            </p>
          </div>
        </section>
      </main>

      <nav className="nav" aria-label="Navigare">
        <button type="button" className={view === 'chat' ? 'on' : ''} onClick={() => setView('chat')}>
          Asistent
        </button>
        <button type="button" className={`tab-map ${view === 'map' ? 'on' : ''}`} onClick={() => setView('map')}>
          Hartă
        </button>
        <button type="button" className={view === 'lineup' ? 'on' : ''} onClick={() => setView('lineup')}>
          Program{saved.length > 0 ? ` (${saved.length})` : ''}
        </button>
      </nav>
    </div>
  );
}

export default function LegacyApp() {
  return (
    <ToastStack>
      <AppInner />
    </ToastStack>
  );
}
