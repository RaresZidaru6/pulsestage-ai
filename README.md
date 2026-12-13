# PulseStage AI

Transformă dorințele participanților la festival în **prognoză de aglomerație** și în **decizii operaționale** pentru organizator, cu **aprobare om-în-buclă**.

Proiect pentru **Hackstage București 2026**, track **LIVE & FESTIVALS**. Demo live cu date simulate. Pentru prezentare pas cu pas, vezi [DEMO.md](DEMO.md).

Bucla pe care o demonstrăm:

```
participant → plan (anonim) → agregat → prognoză → recomandare → APROBARE organizator → notificare participanți → impact măsurat
```

## Ce face

**Participant** (aplicație web, mobile-first, `http://IP:5173`)
- **Acum**: alerte active, zona cea mai liberă, recomandarea de alocare pe capacitate.
- **Hartă**: aglomerația pe zone, cu prognoză la +15, +30 și +60 de minute, cu interval și vechime.
- **Program**: lineup-ul cu întârzieri și anulări. Avertizează la suprapuneri.
- **Ajutor discret**: cerere privată către echipa de ajutor, cu cod și ETA.
- **Asistent AI**: răspunde în română din starea live. Fără cheie API, răspunde determinist.

**Organizator** (`/admin`)
- **Recomandări de aprobat**: coadă ordonată după prioritate, cu pași de playbook și anunț editabil. Aprobă sau respinge din clic sau cu tastele A, R, J, K.
- **Aglomerație pe zone** și **prognoză** cu intervale.
- **Ceasul festivalului**, scenarii demo (din paleta Ctrl+K) și comenzi rapide (Ctrl+K, ?).
- Panoul vechi rămâne disponibil la `/admin/legacy`.

**Staff** (`/staff`, telefon): raport rapid, triaj cu deduplicare, sarcini din deciziile aprobate.

## Arhitectură

```
Aplicație participant (Vite :5173) ──/api──► Backend FastAPI (:8001) ◄── Panou organizator (/admin)
                                                  │                  ◄── Staff (/staff)
                                                  ├─ stare în SQLite (implicit) sau în memorie
                                                  ├─ motor operațional: prognoză, densitate, alocare, recomandări, Decision Log
                                                  └─ Gemini (function calling) cu fallback determinist
```

Există **un singur backend**. Starea lui este sursa de adevăr pentru aplicația participantului, pentru panou și pentru staff. Regulile decid (prag, recomandare, alocare). LLM-ul doar formulează.

Structura proiectului:

| Folder | Conținut |
|---|---|
| `backend/` | API FastAPI: `app/` (fabrica, setări, securitate), `routers/`, `services/` (motor operațional, LLM, staff), `db/` (SQLite), `tests/` |
| `Frontend/` | aplicația participantului (`src/screens`, `src/lib`), panoul (`src/admin`), staff (`src/staff`); intrări `index.html`, `admin.html`, `staff.html` |
| `data/` | date seed JSON (zone, program, incidente) |
| `admin_panel.html` | panoul vechi, servit la `/admin/legacy` |
| `vendor/` | librării locale pentru panoul vechi (fără CDN) |
| `scripts/` | pornire (`start.ps1`, `start.sh`), `demo.mjs`, verificări (`check-all.ps1`) |
| `openspec/` | specificații și planul upgrade-ului (`ROADMAP.md`) |
| `docs/` | structura prezentării (`pitch-outline.md`) |

## Pornire rapidă (Windows)

Cerințe: **Python 3.12+** (cu launcherul `py`) și **Node.js LTS** (cu `npm`). Deschide un terminal nou după instalare.

Din rădăcina repo-ului:

```powershell
npm.cmd run demo
```

Scriptul instalează dependențele, construiește aplicația și pornește backend-ul și aplicația. La final afișează adresele, inclusiv IP-ul din LAN pentru telefon. Oprește serverele cu **Ctrl+C**.

Opțiuni:

```powershell
npm.cmd run demo -- -Dev          # Vite în modul dezvoltare (reîncărcare la modificări)
powershell -ExecutionPolicy Bypass -File scripts\start.ps1 -CheckOnly   # doar verificări
```

Pe Linux sau macOS: `sh scripts/start.sh` (sau `sh scripts/start.sh --dev`).

Pornire manuală, dacă vrei să vezi fiecare pas (în două terminale):

```powershell
# Terminal 1: backend
cd backend
py -m pip install -r requirements.txt
py -m uvicorn main:app --port 8001 --host 0.0.0.0

# Terminal 2: aplicație
cd Frontend
npm.cmd install
npm.cmd run build
npm.cmd run preview -- --host 0.0.0.0 --port 5173
```

Configurare (opțional): copiază `backend\.env.example` în `backend\.env` și completează ce ai nevoie.
- `GEMINI_API_KEY`: fără ea, chat-ul folosește răspunsul determinist.
- `ADMIN_PIN`: gol = panou deschis (mod demo). Setat = `/api/admin/*` și `/api/staff/*` cer token.
- `STORAGE`: `sqlite` (cum e în cod, implicit) sau `memory`. Fișierul `backend\.env.example` setează `memory`; schimbă-l în `sqlite` dacă vrei starea salvată între reporniri.

## Adrese

| Ce | Adresă |
|---|---|
| Aplicația participantului | `http://localhost:5173` (de pe telefon: `http://IP-LAN:5173`) |
| Panoul organizatorului | `http://localhost:8001/admin` |
| Panoul vechi (rezervă) | `http://localhost:8001/admin/legacy` |
| Interfața de staff | `http://localhost:8001/staff` |
| Documentația API (Swagger) | `http://localhost:8001/docs` |
| Verificare stare | `http://localhost:8001/api/health` |

Interfața de staff și panoul nou se servesc din `Frontend/dist`. Dacă le deschizi fără build, rulează `npm.cmd run build` în `Frontend`.

## API (pe scurt)

Documentația completă, cu scheme și „Try it out”, este la `/docs`.

| Zonă | Exemple |
|---|---|
| Public | `GET /api/state`, `/api/zones`, `/api/lineup`, `/api/incidents`, `/api/forecast`, `/api/route`; `POST /api/chat`, `/api/allocate`, `/api/help`, `/api/plans` |
| Organizator | `GET /api/admin/ops`, `/api/admin/recommendations`, `/api/admin/decisions`, `/api/admin/help`, `/api/admin/report?format=md`; `POST /api/admin/evaluate`, `/api/admin/recommendations/{id}/approve`, `/api/admin/scenarios/*`, `/api/admin/simulate`, `/api/admin/reset` |
| Staff | `POST /api/staff/report`, `POST /api/staff/counts`, `GET /api/staff/tasks` |
| Flux live | `GET /api/stream` (public), `GET /api/admin/stream` (organizator), SSE |

Login cu PIN: `POST /api/admin/login` cu `{"pin": "...", "role": "admin"}` sau `"role": "staff"`. Tokenul expiră după 12 ore.

## Teste și verificări

```powershell
cd backend; py -m pytest -q                      # teste backend
cd ..\Frontend; npx.cmd tsc -b                   # verificare de tipuri
npm.cmd run build                                # build
npm.cmd run lint                                 # lint
cd ..; npm.cmd run check                         # toate porțile (pytest, tsc, build, lint, e2e, openspec)
```

`npm.cmd run check` rulează `scripts/check-all.ps1`. Îl poți rula și cu `-SkipE2E` dacă nu ai instalat Playwright.

## Ce e simulat (sincer)

- **Datele sunt simulate.** Zonele, programul și incidentele vin din `data/*.json`. Ocuparea vine din panou, din simulator sau din scenarii. Nu există senzori, scanări la porți, ticketing sau GPS.
- **Scenariile demo publică direct.** Scenariile saturare, alertă meteo și întârziere publică incidente imediat. Recomandările generate de reguli trec prin aprobare.
- **Prognoza și timpii de așteptare** sunt estimări din formule și din date simulate, nu măsurători.
- **AI-ul nu decide.** Formulează răspunsuri pe baza datelor din tool-uri. Pragurile și recomandările sunt reguli deterministe.
- **Pragurile sunt orientative**, nu validate pe un festival real.
- **Harta** este schematică (desen vectorial al zonelor), nu cartografie.
- **Confidențialitate:** fără conturi și fără GPS. Locația e zona aleasă manual. Planurile se trimit doar cu acord, iar agregatele au prag minim de 5 persoane. Cererile de ajutor și triajul staff sunt private.

## Principii

1. Regulile decid, LLM-ul explică. Nicio acțiune operațională nu se aplică fără aprobare de la un om.
2. Alocare pe capacitate, nu recomandare independentă: publicul nu e trimis în același loc „liber”.
3. Fiecare cifră are vechime și, unde e cazul, interval de încredere.
4. Onestitate: nicio cifră inventată. UI-ul arată ce e simulat.
5. Confidențialitate și retenție limitată.
6. Reziliență: demo-ul merge fără internet, cu fallback determinist și librării locale.

## Capturi de ecran

<!-- TODO: adaugă capturile în docs/screenshots/ (participant, panou, staff) și leagă-le aici.
     Până atunci nu există capturi în repo, deci nu sunt afișate. -->

Capturile nu sunt încă în repo (`docs/screenshots/` lipsește). Se adaugă după ce sunt făcute pe un ecran real.

## Roadmap

Planul complet e în [openspec/ROADMAP.md](openspec/ROADMAP.md). Pe scurt:
- Prognoză pe zone din planurile agregate anonim, cu calibrare continuă.
- Fuziune cu surse reale (scanări la porți, contoare staff).
- Mod offline garantat pentru aplicația participantului (PWA).
- Notificări push (idee neimplementată încă).

## Echipă

<!-- completați numele și rolurile -->
