import { test, expect, type Page } from '@playwright/test';
import { API, expectParticipantAlert, getJson, goTo, openAdmin, resetBackend, runPalette, skipOnboarding, waitLive } from './helpers';

interface Decision {
  rec_id: string;
  decision: string;
  by: string;
  applied: string[];
  title: string;
}
interface Recommendation {
  id: string;
  title: string;
  status: string;
}
interface LineupItem {
  name: string;
  stage_id: string;
  is_headliner: boolean;
  start_time: string;
}
interface Incident {
  id: string;
  title: string;
  type: string;
  source?: string;
  affected_zone_id?: string;
  triage?: { reports?: number };
}
interface StateOut {
  incidents: Incident[];
}
interface TriageOut {
  merged: boolean;
  incident: Incident;
}
interface HelpOut {
  ok: boolean;
  request_id: string;
  zone_id: string | null;
  eta_minutes: number | null;
  eta_low: number | null;
  eta_high: number | null;
}
interface HelpList {
  items: Array<{ id: string; kind: string; zone_id: string | null; note: string | null; eta_min: number | null }>;
}
interface SimulateOut {
  without: unknown;
  with: unknown;
  delta: unknown;
  assumptions: unknown;
}

test.beforeEach(async ({ request }) => {
  await resetBackend(request);
});

/** Participant în aplicație, conectat la backend. `locationId` = zona aleasă manual (fără GPS). */
async function openParticipant(page: Page, locationId: string | null = null): Promise<void> {
  await skipOnboarding(page);
  if (locationId) {
    await page.addInitScript((loc) => {
      window.localStorage.setItem('pulsestage.prefs.v2', JSON.stringify({ onboardingDone: true, mapVariant: 'vector', locationId: loc }));
    }, locationId);
  }
  await page.goto('/');
  await waitLive(page);
}

// ─────────────────────────── Scenariul 1 ───────────────────────────
test('scenariul 1: saturare → recomandare → aprobare → notificare → Decision Log', async ({ page, browser, request }) => {
  await openParticipant(page);
  await goTo(page, 'Acum');

  const admin = await openAdmin(browser);
  try {
    await runPalette(admin.page, 'saturat', 'Scenariu: Main Stage saturat');
    // Scenariul publică imediat incidentul de aglomerație (fără aprobare, vezi DEMO „Limite”).
    await expectParticipantAlert(page, 'Capacitate Critică (95%) la Main Stage');

    // Regulile generează recomandări când ceasul avansează.
    // Ceasul: API (a doua deschidere a paletei nu merge, vezi testul fixme de mai jos).
    expect((await request.post(`${API}/api/admin/clock`, { data: { advance_min: 5 } })).ok()).toBeTruthy();
    const rec = admin.page.locator('.ad-rec', { hasText: 'Playbook de intervenție: Main Stage' });
    await expect(rec).toBeVisible();

    // Înainte de aprobare nu s-a aplicat nimic în Decision Log.
    expect(await getJson<Decision[]>(request, '/api/admin/decisions')).toEqual([]);

    const pending = await getJson<Recommendation[]>(request, '/api/admin/recommendations?status=pending');
    const recId = pending.find((r) => r.title === 'Playbook de intervenție: Main Stage')?.id;
    expect(recId).toBeTruthy();

    await rec.getByRole('button', { name: /Aprobă/ }).click();
    await expect(rec).toHaveCount(0);

    // Participantul primește notificarea (SSE) fără reîncărcare.
    await expectParticipantAlert(page, 'Playbook de intervenție: Main Stage');

    // Decision Log: intrarea există, cu decizia, cine a decis și efectul aplicat.
    const decisions = await getJson<Decision[]>(request, '/api/admin/decisions');
    const entry = decisions.find((d) => d.rec_id === recId);
    expect(entry).toBeDefined();
    expect(entry?.decision).toBe('approved');
    expect(entry?.by).toBeTruthy();
    expect(entry?.applied).toContain('notificare trimisă participanților');

    await admin.page.getByRole('tab', { name: 'Decision Log' }).click();
    await expect(admin.page.locator('.ad-timeline')).toContainText('Playbook de intervenție: Main Stage');
  } finally {
    await admin.close();
  }
});

test.fixme('paleta Ctrl+K se redeschide după o comandă', async ({ browser }) => {
  // FIXME (bug în Frontend/src/admin/Dashboard.tsx + CommandPalette.tsx, nu în test): după ce o comandă rulează,
  // CommandPalette închide <dialog>-ul nativ, dar starea `paletteOpen` rămâne true. Apoi butonul „Ctrl K” apelează
  // setPaletteOpen(true) fără schimbare și nu deschide nimic; Ctrl+K toggle-ază și el în gol până la a doua apăsare.
  // Pași: deschide paleta → rulează „Mergi la Decision Log” → apasă din nou butonul. Așteptat: paleta se deschide.
  // Obținut: combobox-ul „Caută o comandă” nu apare. Se activează când bug-ul e reparat.
  const admin = await openAdmin(browser);
  try {
    await runPalette(admin.page, 'Decision', 'Mergi la Decision Log');
    await runPalette(admin.page, 'Rapoarte', 'Mergi la Rapoarte');
  } finally {
    await admin.close();
  }
});

// ─────────────────────────── Scenariul 2 ───────────────────────────
test('scenariul 2: alertă meteo și întârziere headliner apar la participant, cu ora nouă în Program', async ({ page, browser, request }) => {
  await openParticipant(page);
  const admin = await openAdmin(browser);
  try {
    expect((await request.post(`${API}/api/admin/scenarios/weather-alert`)).ok()).toBeTruthy();
    expect((await request.post(`${API}/api/admin/scenarios/headliner-delay`)).ok()).toBeTruthy();

    await expectParticipantAlert(page, 'ALERTĂ METEO: Rafale de ploaie pe Main Stage');
    await expectParticipantAlert(page, 'HEADLINER DELAY: SOLARIS întârzie 30 min');

    // Ora nouă vine din API (start_time după întârziere).
    const lineup = await getJson<LineupItem[]>(request, '/api/lineup');
    const headliner = lineup.find((a) => a.is_headliner && a.stage_id === 'main_stage');
    expect(headliner?.start_time).toBe('22:30');

    await goTo(page, 'Program');
    const slot = page.locator('.ps-slot', { hasText: 'SOLARIS' });
    await expect(slot).toContainText('22:30');
    await expect(slot).toContainText('Întârziat 30 min');
  } finally {
    await admin.close();
  }
});

test.fixme('scenariul 2: Program afișează ora contractată 22:00 (nu 22:30) pentru headlinerul întârziat', async ({ page, request }) => {
  // FIXME (bug în Frontend, nu în test): API-ul păstrează start_time_contracted=22:00 și start_time=22:30,
  // dar Program afișează „Întârziat 30 min (ora contractată 22:30)”: ora nouă e tratată ca fiind cea contractată.
  // Se activează când lineup.delayedFull primește ora din start_time_contracted.
  await openParticipant(page);
  await expect.poll(async () => (await getJson<LineupItem[]>(request, '/api/lineup')).some((a) => a.is_headliner && a.start_time === '22:30')).toBe(true);
  await goTo(page, 'Program');
  await expect(page.locator('.ps-slot', { hasText: 'SOLARIS' })).toContainText('Întârziat 30 min (ora contractată 22:00)');
});

test.fixme('scenariul 2: alertă PERSONALĂ pentru concertele salvate, cu ora corectă', async () => {
  // FIXME (motiv): nu există alertă personală. Întârzierea e un incident public general
  // (scenarios.headliner_delay, source „scenario”), iar aplicația nu filtrează alertele după concertele salvate.
  // DEMO.md, scenariul 2, spune explicit că nu se afirmă asta. Se activează când există alertă personală.
});

// ─────────────────────────── Scenariul 3 ───────────────────────────
test('scenariul 3: ajutorul discret cere confirmare, afișează cod și ETA', async ({ page }) => {
  await openParticipant(page, 'main_stage');
  await goTo(page, 'Acum');
  await page.getByRole('button', { name: 'Ajutor discret' }).click();
  await page.getByRole('button', { name: /Am nevoie de medic/ }).click();
  await expect(page.getByRole('switch', { name: /Trimite și zona mea \(Main Stage\)/ })).toBeChecked();
  await page.getByRole('button', { name: 'Trimite cererea' }).click();

  await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();
  await expect(page.getByRole('timer')).toBeAttached();
  await expect(page.getByText(/Estimare ~\d+ min \(interval /)).toBeVisible();
});

test('scenariul 3: cererea de ajutor e privată și are ETA cu interval coerent', async ({ request }) => {
  const res = await request.post(`${API}/api/help`, { data: { zone_id: 'main_stage', kind: 'medical', note: 'NOTA-PRIVATA-7731' } });
  expect(res.ok()).toBeTruthy();
  const help = (await res.json()) as HelpOut;
  expect(help.eta_minutes).not.toBeNull();
  expect(help.eta_low).toBeLessThanOrEqual(help.eta_minutes ?? -1);
  expect(help.eta_high).toBeGreaterThanOrEqual(help.eta_minutes ?? Number.POSITIVE_INFINITY);

  // Invizibil în starea și incidentele publice.
  const publicState = JSON.stringify(await getJson<unknown>(request, '/api/state'));
  const publicIncidents = JSON.stringify(await getJson<unknown>(request, '/api/incidents'));
  for (const body of [publicState, publicIncidents]) {
    expect(body).not.toContain('NOTA-PRIVATA-7731');
    expect(body).not.toContain('Cerere de ajutor');
  }

  // Vizibilă pentru echipa de ajutor.
  const adminHelp = await getJson<HelpList>(request, '/api/admin/help');
  expect(adminHelp.items.find((h) => h.id === help.request_id)?.note).toBe('NOTA-PRIVATA-7731');
});

test('scenariul 3: stream-ul public nu transmite cererile de ajutor', async ({ request }) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  const streamRes = await fetch(`${API}/api/stream`, { signal: controller.signal });
  expect(streamRes.ok).toBeTruthy();
  const reader = streamRes.body?.getReader();
  expect(reader).toBeDefined();
  const decoder = new TextDecoder();
  let received = '';

  const helpRes = await request.post(`${API}/api/help`, { data: { zone_id: 'main_stage', kind: 'medical', note: 'NOTA-PRIVATA-7731' } });
  expect(helpRes.ok()).toBeTruthy();
  // Marcaj public: după cerere trimitem un incident public și așteptăm să sosească pe stream.
  expect((await request.post(`${API}/api/admin/scenarios/weather-alert`)).ok()).toBeTruthy();

  try {
    while (!received.includes('ALERTĂ METEO')) {
      const chunk = await reader?.read();
      if (!chunk || chunk.done) break;
      received += decoder.decode(chunk.value, { stream: true });
    }
  } catch {
    // Abort-ul de timeout: aserțiunea de mai jos raportează ce lipsește.
  } finally {
    clearTimeout(timer);
    controller.abort();
  }

  expect(received, 'stream-ul public n-a livrat markerul așteptat').toContain('ALERTĂ METEO');
  expect(received).not.toContain('NOTA-PRIVATA-7731');
  expect(received).not.toContain('Cerere de ajutor');
});

test('scenariul 3: triaj cu deduplicare (două raportări similare în 10 min → un singur incident)', async ({ request }) => {
  const first = await request.post(`${API}/api/admin/triage`, {
    data: { text: 'Persoană leșinată lângă scenă, nu răspunde', reporter: 'staff', zone_id: 'main_stage' },
  });
  expect(first.ok()).toBeTruthy();
  const second = await request.post(`${API}/api/admin/triage`, {
    data: { text: 'Încă o persoană leșinată în fața scenei Main Stage', reporter: 'staff', zone_id: 'main_stage' },
  });
  expect(second.ok()).toBeTruthy();
  const t1 = (await first.json()) as TriageOut;
  const t2 = (await second.json()) as TriageOut;
  expect(t1.merged).toBe(false);
  expect(t2.merged).toBe(true);
  expect(t2.incident.id).toBe(t1.incident.id);

  const state = await getJson<StateOut>(request, '/api/admin/state');
  const triaged = state.incidents.filter((i) => i.source === 'triage' && i.affected_zone_id === 'main_stage');
  expect(triaged).toHaveLength(1);
  expect(triaged[0].triage?.reports).toBe(2);
});

test('scenariul 3: raportul rapid din staff este deduplicat ca triaj', async ({ request }) => {
  const report = (clientId: string, text: string) =>
    request.post(`${API}/api/staff/report`, { data: { text, zone_id: 'techno_tent', template: 'alta', client_id: clientId } });
  expect((await report('staff-e2e-0001', 'Persoană leșinată lângă Techno Tent')).ok()).toBeTruthy();
  expect((await report('staff-e2e-0002', 'Încă o persoană leșinată la Techno Tent')).ok()).toBeTruthy();

  const state = await getJson<StateOut>(request, '/api/admin/state');
  const triaged = state.incidents.filter((i) => i.source === 'triage' && i.affected_zone_id === 'techno_tent');
  expect(triaged).toHaveLength(1);
});

// ─────────────────────────── Scenariul 4 ───────────────────────────
test('scenariul 4: simularea cu același seed dă același rezultat', async ({ request }) => {
  const body = { seed: 42, duration_min: 150, start: 'saturated' };
  const run = async (): Promise<SimulateOut> => {
    const res = await request.post(`${API}/api/admin/simulate`, { data: body });
    expect(res.ok()).toBeTruthy();
    return (await res.json()) as SimulateOut;
  };
  const a = await run();
  const b = await run();
  expect(a).toEqual(b);
  expect(a.without).toBeDefined();
  expect(a.with).toBeDefined();
  expect(a.delta).toBeDefined();
  expect(a.assumptions).toBeDefined();
});

test('scenariul 4: raportul Markdown se descarcă din API și din panou', async ({ page, browser, request }) => {
  const api = await request.get(`${API}/api/admin/report?format=md`);
  expect(api.ok()).toBeTruthy();
  expect(api.headers()['content-type']).toContain('text/markdown');
  expect(api.headers()['content-disposition']).toContain('raport-pulsestage.md');
  expect(await api.text()).toMatch(/^#/);

  await openParticipant(page);
  const admin = await openAdmin(browser);
  try {
    await admin.page.getByRole('tab', { name: 'Rapoarte' }).click();
    const [download] = await Promise.all([
      admin.page.waitForEvent('download'),
      admin.page.getByRole('button', { name: 'Descarcă Raport Markdown' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('raport-pulsestage.md');
  } finally {
    await admin.close();
  }
});
