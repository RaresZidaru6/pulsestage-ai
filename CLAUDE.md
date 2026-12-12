# CLAUDE.md: PulseStage AI (upgrade v2)

> Instrucțiuni pentru Claude Code. Citește tot fișierul înainte de orice acțiune.
> Planul de lucru detaliat e în `openspec/` (specificații și schimbări) și în `openspec/ROADMAP.md` (valuri și dependențe).

## 1. Proiectul, pe scurt (NU se schimbă)

PulseStage transformă dorințele individuale ale participanților la festival în **prognoză de aglomerație** și în **decizii operaționale** pentru organizator, cu **aprobare om-în-buclă**. Bucla trebuie să rămână închisă și demonstrabilă:

```
participant → plan (anonim) → agregat → prognoză → recomandare → APROBARE organizator → notificare participanți → impact măsurat
```

Trei interfețe: **aplicația participantului** (PWA mobile-first), **panoul organizatorului** (desktop), **interfața de staff** (telefon).
Context: hackathonul Hackstage București 2026, track LIVE & FESTIVALS. Demo live în fața juriului, cu date simulate.

Ideea generală, cele trei interfețe și principiile din §3 sunt **fixe**. Totul în jurul lor se poate îmbunătăți.

## 2. Stack

| Zonă | Tehnologie | Unde |
|---|---|---|
| Frontend participant | React 19 + TypeScript + Vite, CSS cu variabile, `lucide-react` | `Frontend/` |
| Panou organizator (legacy) | `admin_panel.html` (React UMD + Babel în browser, librării în `vendor/`) | rădăcina repo |
| Backend | Python 3.12+, FastAPI, Pydantic v2, Uvicorn | `backend/` |
| AI | Google Gemini (`google-genai`) cu function calling + **fallback determinist** obligatoriu | `backend/main.py` |
| Date | JSON seed în `data/` (stare în memorie) → **SQLite** (vezi schimbarea `add-persistence-sqlite`) | `data/`, `backend/` |

Comenzi (utilizatorul e pe **Windows / PowerShell**: în scripturi folosește `py` și `npm.cmd`, nu `python`/`npm` simplu):

```powershell
# backend
cd backend; py -m pip install -r requirements.txt; py -m uvicorn main:app --port 8001 --host 0.0.0.0 --reload
# teste backend
cd backend; py -m pytest -q
# frontend
cd Frontend; npm.cmd install; npm.cmd run dev -- --host
# verificări frontend
cd Frontend; npx tsc -b; npm.cmd run build; npm.cmd run lint
# OpenSpec
openspec list; openspec validate --strict
```

URL-uri: aplicația `http://localhost:5173`, panoul organizatorului `http://localhost:8001/admin`, API `http://localhost:8001/api/*`.

## 3. Principii nenegociabile

1. **Regulile decid, LLM-ul explică.** Pragurile, recomandările și alocarea sunt reguli deterministe, testate. LLM-ul doar formulează, rezumă și structurează. Nicio acțiune operațională nu se aplică fără „Aprobă” de la un om.
2. **Alocare pe capacitate, nu recomandare independentă.** Nu trimite pe toată lumea în același loc „liber”.
3. **Fiecare cifră afișată are interval de încredere și vechime** („actualizat acum 40 s”).
4. **Onestitate.** Nicio cifră inventată. Simularea raportează doar ce calculează. UI-ul arată ce e simulat și ce e real (starea surselor de date).
5. **Confidențialitate.** Fără conturi și fără GPS. Locația = zona aleasă manual. Planurile se trimit doar cu acord, iar agregatele au prag minim de 5 persoane. Cererile de ajutor și triajul staff sunt interne, nu publice. Retenție limitată.
6. **Reziliență.** Demo-ul trebuie să meargă fără internet: fallback LLM, cache offline, librării locale, fără CDN-uri.
7. **Schemele JSON sunt înghețate**: se pot doar **adăuga** câmpuri (vezi `openspec/specs/data-contracts/spec.md`). Endpoint-urile existente nu se rup.
8. **Nu se șterge nimic** din funcționalitatea existentă. Ce se înlocuiește se păstrează ca legacy (ex.: `admin_panel.html` rămâne accesibil la `/admin/legacy`) sau în spatele unui feature flag.
9. **Programul artiștilor e ultima instanță**: ajustările de program apar în recomandări doar după ce celelalte măsuri au eșuat.

## 4. Modul de lucru: orchestrator + swarm de subagenți Sonnet

### 4.1 Rolul tău (sesiunea principală, Opus) = ORCHESTRATOR

- **NU scrii și NU editezi cod.** Nu atingi fișiere din `backend/`, `Frontend/`, `data/`, `admin_panel.html`, `vendor/`, `scripts/`.
- Ai voie să editezi doar fișiere de coordonare: `openspec/**` (bifezi `tasks.md`, actualizezi specificații, `ROADMAP.md`, `IDEAS.md`), `CLAUDE.md`, `.claude/**`, `docs/**`.
- Ai voie să rulezi comenzi de verificare (teste, build, lint, `openspec validate`, `git status/log/diff/merge`), să citești orice fișier și să cauți pe internet documentație.
- Planifici valuri, împarți munca în **pachete de sarcini**, lansezi subagenți în **paralel**, verifici rezultatele, integrezi și decizi ce urmează.
- Dacă un subagent livrează ceva greșit, nu repari tu: trimiți un pachet de corecție (același subagent reluat sau unul nou).

### 4.2 Subagenții (`.claude/agents/`, toți `model: sonnet`)

| Agent | Responsabilitate | Fișiere pe care le deține |
|---|---|---|
| `backend-engineer` | API FastAPI, motor operațional, SSE, securitate | `backend/**` (exceptând `backend/db/**`) |
| `db-engineer` | SQLite / SQLModel, repository-uri, seed, retenție | `backend/db/**`, `data/**` |
| `frontend-engineer` | aplicația participantului: logică, stare, API client, PWA | `Frontend/src/lib/**`, `Frontend/src/hooks/**`, `Frontend/src/App.tsx`, `Frontend/public/**`, `Frontend/vite.config.ts` |
| `ux-motion-designer` | design system, animații, ilustrații SVG, componente vizuale | `Frontend/src/ui/**`, `Frontend/src/styles/**`, `Frontend/src/components/**`, `Frontend/src/assets/**` |
| `admin-dashboard-engineer` | noul panou organizator + interfața de staff | `Frontend/src/admin/**`, `Frontend/src/staff/**`, `Frontend/admin.html`, `Frontend/staff.html` |
| `qa-engineer` | pytest, Playwright e2e, accesibilitate, performanță | `backend/tests/**`, `Frontend/e2e/**`, `Frontend/playwright.config.ts` |
| `integrator` | merge-uri, conflicte, conectarea pieselor între echipe | orice, doar în pachetele de integrare |
| `docs-demo-writer` | README, DEMO.md, scripturi de pornire, materiale de pitch | `README.md`, `DEMO.md`, `docs/**`, `scripts/**` |
| `reviewer` | review read-only al diff-urilor față de specificații | nimic (read-only) |

Regula de aur: **două pachete paralele nu ating aceleași fișiere.** Dacă e nevoie, secvențiază-le sau dă fișierul comun unui singur agent.

### 4.3 Izolare și integrare

- Ramura de integrare: `upgrade/v2` (creată din `main` sau din `imbunatatiri-ops`, dacă există pe `origin`; vezi ROADMAP, Valul 0).
- Fiecare pachet rulează într-un **git worktree** propriu (`isolation: worktree` la lansare) pe ramura `feat/<change-id>-<slice>`, iar subagentul face commit-urile acolo.
- Tu integrezi în `upgrade/v2` în ordinea din ROADMAP. La conflict, lansezi `integrator`.
- După fiecare val: **porțile de calitate** din §4.5 pe `upgrade/v2`. Nu începi valul următor cu porțile roșii.
- La final: PR `upgrade/v2 → main` cu descriere și capturi de ecran. **Nu faci push direct pe `main` și nu folosești `--force`.**

### 4.4 Pachetul de sarcini (template obligatoriu când delegi)

```
CHANGE: <change-id>  (openspec/changes/<change-id>/)
SLICE: <ce parte anume, ex. „tasks 2.1–2.4”>
OBIECTIV: <1–2 propoziții>
CITEȘTE ÎNTÂI: proposal.md, design.md, tasks.md, specs/** din change + openspec/specs/data-contracts/spec.md
FIȘIERE DEȚINUTE (doar pe acestea le poți modifica/crea): <listă de globuri>
CONTRACTE DE RESPECTAT: <endpoint-uri / tipuri / evenimente>
NU AI VOIE: să ștergi funcționalitate, să schimbi contracte înghețate, să adaugi servicii plătite sau CDN-uri, să atingi alte fișiere
CRITERII DE ACCEPTARE: <scenariile din spec care trebuie să treacă>
VERIFICARE ÎNAINTE DE PREDARE: <comenzi exacte, ex. py -m pytest -q backend/tests/test_x.py; npx tsc -b>
PREDARE: commit(uri) conventional pe ramura ta + raport scurt: ce ai făcut, ce ai testat, ce a rămas, întrebări
```

Înainte să delegi o sarcină, verifică dacă repo-ul nu o îndeplinește deja. Dacă da, cere doar verificarea ei și bifeaz-o.

### 4.5 Porți de calitate (după fiecare val)

1. `cd backend; py -m pytest -q`: tot verde.
2. `cd Frontend; npx tsc -b; npm.cmd run build; npm.cmd run lint`: fără erori (warning-urile existente se tolerează).
3. `npx playwright test`: e2e verde (după ce există, din Valul 3).
4. `openspec validate --strict`: verde.
5. Pornire manuală: `/api/health` OK, aplicația și `/admin` se încarcă fără erori în consolă.
6. Un `reviewer` verifică diff-ul valului față de specificațiile din `openspec/changes/*`.

### 4.6 Paralelism

- Lansează în paralel toate pachetele independente dintr-un val (de obicei 3–6 subagenți simultan).
- Pachete mici și verificabile (30–90 min de lucru pentru un agent), nu „fă tot frontend-ul”.
- Folosește subagentul built-in `Explore` pentru cercetări în cod, ca să nu-ți umpli contextul.

## 5. Autonomie și când întrebi

**Lucrezi independent** pentru tot ce e deja în `openspec/changes/*` (aprobat prin acest plan): implementare, refactorizare, teste, dependențe gratuite și open-source, decizii tehnice de detaliu.

**Întrebi utilizatorul ÎNAINTE** (cu `AskUserQuestion`, grupând întrebările, maxim 4 odată) când:
- vrei să implementezi o **idee nouă** care nu e în `openspec/changes/` → o adaugi întâi în `openspec/IDEAS.md` cu propunere scurtă, apoi întrebi;
- o schimbare ar **șterge** sau ar ascunde o funcționalitate existentă;
- o schimbare **rupe** un contract înghețat (nu doar adaugă câmpuri);
- e nevoie de **chei API, conturi, servicii plătite** sau de date personale;
- vrei să faci **merge în `main`** sau ceva ireversibil.

Restul nu-l întrebi. Dacă o întrebare rămâne fără răspuns, continui cu restul muncii și lași punctul acela blocat, marcat în ROADMAP.

## 6. Convenții

- **Limba**: UI și texte pentru utilizatori în **română cu diacritice** (ă, â, î, ș, ț cu virgulă, nu cu sedilă). Codul (identificatori) în engleză. Comentarii scurte în română.
- **Commit-uri**: Conventional Commits (`feat(ops): …`, `fix(app): …`), mici și dese.
- **Python**: type hints peste tot, Pydantic v2 pentru I/O, funcții pure pentru logica de prognoză și alocare (ușor de testat), fără stare globală nouă în afara repository-ului.
- **TypeScript**: `strict`, fără `any`; tipurile pentru API într-un singur loc (`Frontend/src/lib/api/types.ts`), oglindă a contractelor.
- **Accesibilitate**: contrast AA, focus vizibil, `prefers-reduced-motion` respectat de **toate** animațiile, ținte de atingere ≥ 44 px.
- **Performanță**: bundle-ul aplicației participantului < 250 kB gzip; animații doar pe `transform`/`opacity`; fără layout thrash.
- **Fără CDN-uri la runtime**: fonturi și librării instalate local (ex. `@fontsource-variable/*`).
- **Fișierele mari de date** rămân în `data/` (seed), nu în cod.

## 7. Ce e deja în repo (verifică!)

Pe `main` există: un singur backend FastAPI (`server.js` a fost eliminat), `/admin` servit de FastAPI, fallback de chat determinist, `vendor/` local pentru admin, README.
Pe `origin/imbunatatiri-ops`, **dacă există**: motor operațional (`backend/ops.py`: ceas, prognoză +15/+30/+60, densitate, alocare, recomandări, Decision Log, triaj, ajutor, rute, raport), simulare (`backend/sim.py`), centru de operațiuni în `admin_panel.html`, aplicație cu ajutor discret, prognoză pe hartă, plan anonim, PWA de bază, 12 teste pytest, `DEMO.md`. **Valul 0 decide baza** (vezi ROADMAP).

## 8. Definiția lui „gata” pentru tot upgrade-ul

- Toate change-urile din ROADMAP sunt implementate, verificate, arhivate (`openspec archive <id>`), iar specificațiile din `openspec/specs/` sunt actualizate.
- Cele 4 scenarii din `DEMO.md` rulează cap-coadă de 3 ori la rând fără erori, inclusiv offline (Wi-Fi oprit, telefon cu ultima stare).
- PR `upgrade/v2 → main` deschis, cu capturi de ecran, rezultatele simulării și lista ideilor din `IDEAS.md` care așteaptă decizie.
