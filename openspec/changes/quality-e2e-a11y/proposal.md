# Proposal: quality-e2e-a11y

## Why
Demo-ul trebuie să meargă de 3 ori la rând fără surprize. Azi testele acoperă doar backend-ul. Avem nevoie de teste e2e pentru cele 4 scenarii, verificări de accesibilitate și un buget de performanță, rulate automat după fiecare val.

## What Changes
- Playwright (`Frontend/e2e/`, `Frontend/playwright.config.ts`) cu `webServer` care pornește backend-ul (`STORAGE=memory`, fără cheie LLM) și Vite. Proiecte: `mobile` (390×844, touch) și `desktop` (1440×900).
- **Secțiunea 1 (Valul 1)**: teste pentru comportamentul actual (încărcare, chat cu fallback, hartă, program cu suprapuneri, alertă din admin → participant).
- **Secțiunile 2–4 (Valul 3)**: cele 4 scenarii din `DEMO.md`, accesibilitate cu `@axe-core/playwright` (zero încălcări `serious`/`critical`), offline (context offline → ultima stare + vechime), buget de performanță (bundle și timp de interacțiune), capturi de ecran pentru PR.
- Script `scripts/check-all.ps1` care rulează toate porțile.

## Ce NU se schimbă
Codul aplicației (doar teste și configurări).

## Impact
Dev-dependențe: `@playwright/test`, `@axe-core/playwright`. Fișiere: `Frontend/e2e/**`, `Frontend/playwright.config.ts`, `backend/tests/**`, `scripts/check-all.ps1`.

## Notă de implementare (Valul 1)
Playwright trăiește într-un pachet npm separat, `Frontend/e2e/` (propriul `package.json`, `playwright.config.ts`), ca să nu intre în conflict cu `Frontend/package.json` și să rămână în afara `tsc -b`/lint-ul aplicației. Testele folosesc backend pe 8101 și Vite pe 5273 (`PULSESTAGE_API_PORT` în `vite.config.ts`).
