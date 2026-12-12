# ROADMAP upgrade v2: valuri, dependențe, proprietari

Orchestratorul (Opus) urmează valurile în ordine. În interiorul unui val, pachetele rulează **în paralel**, fiecare în worktree propriu.
Nu începe valul următor până nu trec porțile de calitate (CLAUDE.md §4.5).

## Valul 0: Pregătire (doar orchestratorul, fără cod) · ~20 min

1. `git fetch --all`. Dacă există `origin/imbunatatiri-ops`, creează `upgrade/v2` din ea; altfel din `main`.
2. Rulează porțile de calitate pe bază și notează rezultatul în `openspec/BASELINE.md` (ce trece, ce pică, ce există deja din fiecare change).
3. Instalează OpenSpec dacă lipsește (`npm install -g @fission-ai/openspec@latest`) și rulează `openspec validate --strict`.
4. Pentru fiecare change de mai jos, marchează în `tasks.md` ce e **deja îndeplinit** de cod (ca să nu fie refăcut).
5. **O singură rundă de întrebări** către utilizator (`AskUserQuestion`) cu ideile din `IDEAS.md` marcate „Valul 0”. Nu aștepta răspunsul ca să pornești Valul 1: ideile aprobate intră în valul potrivit.

## Valul 1: Fundații (paralel, 4 pachete) · ~2 h

| Change | Agent | Depinde de |
|---|---|---|
| `harden-backend-structure` | backend-engineer | — |
| `add-persistence-sqlite` (secțiunile 1–3: modele, repository, seed) | db-engineer | contractele din `specs/data-contracts` |
| `design-system-motion` | ux-motion-designer | — |
| `quality-e2e-a11y` (secțiunea 1: Playwright + teste pentru comportamentul actual) | qa-engineer | — |

Ordinea de integrare: harden → persistence → design-system → qa.

## Valul 2: Funcționalități (paralel, 5–6 pachete) · ~3–4 h

| Change | Agent(i) | Depinde de |
|---|---|---|
| `add-ops-engine` (sari peste ce există deja) | backend-engineer | harden |
| `add-persistence-sqlite` (secțiunea 4: conectare la API) | db-engineer + integrator | harden, persistence 1–3 |
| `add-realtime-sse` | backend-engineer (server), frontend-engineer (client) | harden |
| `modernize-participant-ux` | ux-motion-designer (vizual) + frontend-engineer (logică) | design-system |
| `rebuild-organizer-dashboard` | admin-dashboard-engineer | design-system, contractele ops |
| `add-staff-app` | a doua instanță de admin-dashboard-engineer | design-system |

Integrare: ops → persistence-4 → sse → participant-ux → dashboard → staff. După integrare: `reviewer` pe tot diff-ul valului.

## Valul 2b: Idei aprobate (după integrarea Valului 2)

| Change | Agent(i) | Depinde de |
|---|---|---|
| `add-vector-map` | ux-motion-designer + frontend-engineer | design-system (poate rula în Valul 2, împreună cu participant-ux) |
| `add-voice-assistant` | frontend-engineer + ux-motion-designer | participant-ux |
| `add-ble-sim-source` | backend-engineer (+ db, dashboard) | ops |
| `add-group-meetup` | backend-engineer + db-engineer + frontend/ux | ops (graf), persistence-4 |
| `add-virtual-queue` | backend-engineer + db-engineer + frontend/ux + dashboard (staff) | sse, staff |

Valul 3 primește în plus: `add-web-push` (după pwa), `add-i18n-en`, `add-explorer-badge`.
Reguli de tăiere: ideile aprobate se taie înaintea change-urilor originale, în ordinea: web-push → explorer-badge → i18n → virtual-queue → group-meetup.

## Progres
- Valul 0: gata (2026-12-13). Bază = `main` din zip, fără `imbunatatiri-ops`. Vezi `BASELINE.md`.
- Valul 1: GATA și integrat (harden, SQLite 1–3, design-system, Playwright baza). Porți: pytest 38 verde, tsc/build/lint verzi (≈128 kB gzip total), e2e 10/10.
- Valul 2 (parțial integrat): add-ops-engine INTEGRAT (pytest 81 verde), add-realtime-sse server + client INTEGRATE, voice logic INTEGRAT; view-uri participant + hartă vectorială + MicButton INTEGRATE (încă neimportate în App.tsx; tipurile de props sunt în `Frontend/src/screens/**/*.types.ts`).
- POARTĂ ROȘIE: e2e „căutarea pe hartă” pică pe mobil (3/3): toast-urile `role=alert` din UI-ul vechi acoperă butonul (acum apar alerte reale de la motorul ops la încărcare). Se rezolvă prin integrarea noului AppShell (modernize-participant-ux 1.2 + 3.1) — pachet pentru frontend-engineer după view-uri. Nu se trece la Valul 3 până nu e verde.
- Seed propus de ops (de făcut aditiv de db-engineer în SQLite-4): pe zone `area_m2`, `staff`, `aliases`, `thresholds`, `links:[{to, emergency_corridor}]`; zone noi `food_court_sud`, `gate_main`.
- PUNCT DE OPRIRE 2026-12-13 (cerut de utilizator, pentru trecerea pe Sonnet). Următorul pas recomandat: pachet frontend-engineer (haiku) = containere + AppShell în App.tsx (rezolvă poarta roșie).
- De făcut în continuare (Valul 2 rest): SQLite-4 (STORAGE=sqlite, ops scrie în tabele, `latest_event_id`, ruta export), containere + App.tsx pe view-urile noi, rebuild-organizer-dashboard, add-staff-app; apoi Valul 2b.
- MODEL: de acum subagenții se lansează DOAR cu `model: haiku` (decizia utilizatorului); pachete mai mici și mai explicite.
- De preluat în pachetele următoare:
  - [ ] toast-urile (`role=alert`) acoperă butoanele pe mobil (de evitat în noul UI; test e2e fără `dismissToasts`)
  - [ ] desktop: navigarea veche nu are „Hartă” (noul AppShell trebuie să aibă 4 tab-uri pe orice lățime)
  - [ ] `data-testid` pe toast-uri și sloturi; testul saturate-main să nu depindă de titlul exact
  - [ ] SQLite-4: `latest_event_id()` în store (bus-ul SSE citește acum tot istoricul la pornire)
  - [ ] SSE: heartbeat ca eveniment numit (detectare conexiune moartă)
  - [ ] LazyMotion: chunk-ul de 40 kB se încarcă și înainte de folosire (ok cât timp UI-ul nou îl folosește)

## Valul 3: Reziliență, demo, calitate (paralel, 4 pachete) · ~2 h

| Change | Agent | Depinde de |
|---|---|---|
| `pwa-offline-resilience` | frontend-engineer | participant-ux, sse |
| `add-simulation-replay` | backend-engineer (timeline) + admin-dashboard-engineer (player) | ops, dashboard |
| `demo-readiness` | docs-demo-writer | tot Valul 2 |
| `quality-e2e-a11y` (secțiunile 2–4) | qa-engineer | tot Valul 2 |

## Valul 4: Finalizare (orchestrator) · ~30 min

1. Porți de calitate complete, de 3 ori la rând, plus cele 4 scenarii din `DEMO.md`, inclusiv offline.
2. `openspec archive <id>` pentru fiecare change terminat și actualizarea specificațiilor din `openspec/specs/`.
3. PR `upgrade/v2 → main`: rezumat, capturi de ecran (participant, dashboard, staff), rezultatele simulării, idei în așteptare.

## Reguli de tăiere (dacă nu ajunge timpul)

Taie în ordinea: `add-simulation-replay` → `add-staff-app` (rămân contoarele din dashboard) → secțiunile vizuale opționale din `modernize-participant-ux` (marcate „opțional”) → SSE (rămâne polling).
**Nu tăia niciodată**: bucla prognoză → recomandare → aprobare → notificare, fallback-ul offline și onestitatea cifrelor.

## Stare la 2026-12-13 (oprit din lipsă de usage; ultimul commit pe `upgrade/v2`)
INTEGRAT: harden, SQLite (core, neconectat), SSE server+client, design-system, ops-engine, view-uri participant + hartă vectorială, QA baza, **staff backend** (`/api/staff/*`, 91 teste pytest).
NEINTEGRAT (lucru parțial, oprit; rămâne pe ramuri/worktree-uri locale în `.claude/worktrees/`):
- `feat/participant-containers` — nimic util (nepornit); App.tsx încă pe UI-ul vechi → e2e „căutarea pe hartă” (mobil) rămâne roșu.
- `feat/sqlite-wiring` — modificări necomitate (STORAGE=sqlite, seed zone nou, export); de reluat.
- `feat/dashboard-core` — doar început (servirea /admin); de reluat.
- `staff-app` frontend (`Frontend/staff.html`, `src/staff/`) — nefăcut.
NEÎNCEPUT: Valul 2b (ble, groups, queue), Valul 3 (pwa, replay, push, i18n, badge, demo, e2e complet), Valul 4.
Reluare: `/orchestrate continuă`, subagenți doar `model: haiku`.
