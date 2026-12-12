# Planul PulseStage v2 pentru Claude Code: cum îl folosești

## Ce conține
| Fișier / folder | Rol |
|---|---|
| `CLAUDE.md` | Instrucțiunile permanente pentru Claude Code: proiectul, principiile, modul orchestrator + subagenți, când întreabă, convenții |
| `.claude/agents/*.md` | 9 subagenți, toți `model: sonnet`: backend, db, frontend, ux-motion, dashboard, qa, integrator, docs, reviewer |
| `.claude/commands/orchestrate.md` | Comanda `/orchestrate`, care pornește sau continuă lucrul |
| `openspec/config.yaml`, `openspec/project.md` | Contextul proiectului pentru OpenSpec |
| `openspec/specs/` | Specificațiile de bază (sursa de adevăr): contracte de date, aplicația participantului, operațiuni, prognoză, siguranță, reziliență |
| `openspec/changes/` | 12 change-uri cu proposal, design, tasks și delta de specificații |
| `openspec/ROADMAP.md` | Ordinea pe valuri, dependențele, cine face ce, ce se taie dacă nu e timp |
| `openspec/IDEAS.md` | Ideile noi pe care Claude Code ți le propune înainte să le implementeze |
| `KICKOFF.md` | Promptul de lipit în Claude Code |

## Pași
1. Copiază tot conținutul arhivei **în rădăcina repository-ului** `pulsestage-ai` (lângă `backend/`, `Frontend/`, `data/`).
2. (Opțional) Instalează OpenSpec: `npm install -g @fission-ai/openspec@latest`. Fișierele sunt deja scrise, deci nu rula `openspec init` peste ele; dacă vrei comenzile `/opsx:*`, rulează `openspec update`.
3. Fă commit cu planul: `git add CLAUDE.md .claude openspec KICKOFF.md PLAN-README.md` și `git commit -m "docs: plan upgrade v2"`.
4. Pornește Claude Code în folderul repository-ului, alege Opus (`/model opus`) și lipește promptul din `KICKOFF.md` (sau scrie `/orchestrate`).
5. Răspunde la întrebările despre idei când apar. În rest lucrează singur, val după val, și la final deschide un PR.

## Cele 12 change-uri, pe scurt
| Val | Change | Ce aduce |
|---|---|---|
| 1 | `harden-backend-structure` | Backend modular, PIN pentru admin, rate limit, erori unitare, LLM cu timeout, anti prompt injection |
| 1 | `add-persistence-sqlite` | SQLite (SQLModel): starea supraviețuiește repornirii, jurnal de evenimente, retenție, export |
| 1 | `design-system-motion` | Tokens Day/Night, fonturi locale, Motion for React, 15+ componente animate, ilustrații SVG proprii |
| 1–3 | `quality-e2e-a11y` | Playwright pentru cele 4 scenarii demo, axe, offline, buget de bundle, capturi |
| 2 | `add-ops-engine` | Prognoză, alocare, recomandări, decizii, triaj, ajutor, rapoarte + recalibrarea ratei de respectare + contoare staff |
| 2 | `add-realtime-sse` | Notificări instant (SSE) cu fallback la polling |
| 2 | `modernize-participant-ux` | Tab nou „Acum”, onboarding cu consimțământ, hartă cu rute animate, bottom sheets, toasts animate, skeleton-uri |
| 2 | `rebuild-organizer-dashboard` | Centru de comandă pe un ecran, hartă heat, benzi de prognoză, scurtături de tastatură, Ctrl+K (legacy păstrat) |
| 2 | `add-staff-app` | Contoare +/−, raportare cu voce, sarcini din decizii, coadă offline |
| 3 | `pwa-offline-resilience` | PWA instalabilă, pornire offline, nimic privat în cache, ajutor în coadă |
| 3 | `add-simulation-replay` | Replay animat „fără vs cu” pe două hărți, sensibilitatea la adopție |
| 3 | `demo-readiness` | `start.ps1`, `npm run demo`, ecran QR pentru juriu, autopilot pentru scenarii, pitch outline |
