# BASELINE (Valul 0) · 2026-12-13

Baza: `main` importat din `pulsestage-ai-main.zip` (repo local, fără `origin`; ramura `imbunatatiri-ops` nu e disponibilă). `upgrade/v2` creată din `main`.
Mediu: Windows 11, Python 3.15.3 (`py`), Node + `npm.cmd`, OpenSpec 2.4.1. `gh` lipsește → PR-ul final îl deschide utilizatorul.

## Porți de calitate pe bază
| Poartă | Rezultat |
|---|---|
| `py -m pytest -q` | 0 teste (nu există `backend/tests/`) |
| `npx tsc -b` | verde |
| `npm.cmd run build` | verde · JS 245,6 kB (78,1 kB gzip), CSS 11 kB (3 kB gzip) |
| `npm.cmd run lint` (oxlint) | verde, 1 warning existent (`FestivalMap.tsx:71 set-state-in-effect`) |
| Playwright | nu există |
| `openspec validate --all --strict` | 18/18 valid |
| `/api/health` | 200 `{"ok":true,"llm_configured":false}` |

## Ce există deja
- Backend: un singur `backend/main.py` (614 linii), stare în memorie din `data/*.json`; rute `/api/state`, `/api/zones`, `/api/lineup`, `/api/incidents`, `/api/chat`, `/api/health`, `/api/admin/zones/{id}`, `/api/admin/scenarios/{saturate-main,weather-alert,headliner-delay}`, `/api/admin/incidents`, `/api/admin/simulator/tick`, `/api/admin/reset`, `/admin` (servește `admin_panel.html`), `/vendor`.
- Fără autentificare admin, fără rate limit, fără SQLite, fără motor ops (`ops.py`/`sim.py` nu există), fără teste.
- Frontend: `App.tsx` + `components/FestivalMap.tsx` + `lib/api.ts` + `data/festivalMap.ts`; fără design system, fără PWA, fără Playwright.

## Ce e deja îndeplinit din change-uri
Nimic bifabil integral. `harden-backend-structure` 1.4 (mutarea `ops.py`/`sim.py`) nu se aplică: fișierele nu există; `services/` se creează direct de `add-ops-engine`.
