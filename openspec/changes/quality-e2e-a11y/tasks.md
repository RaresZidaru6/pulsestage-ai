# Tasks: quality-e2e-a11y

## 1. Bază (Valul 1)
- [x] 1.1 Instalează Playwright + chromium; config cu `webServer` (backend + Vite) și proiectele mobile/desktop
- [x] 1.2 Teste pentru comportamentul actual: încărcare fără erori în consolă, chat cu fallback, căutare pe hartă, suprapuneri în program, scenariu admin → alertă la participant în ≤ 5 s
- [x] 1.3 `scripts/check-all.ps1` (pytest, tsc, build, lint, playwright, openspec validate)

## 2. Scenariile demo (Valul 3)
- [x] 2.1 Scenariul 1: saturare → recomandări → aprobare → notificare → Decision Log (scenarii.spec.ts; ceasul și scenariul prin API, aprobare cu clic în dashboard; verificat 3×)
- [ ] 2.2 Scenariul 2: meteo + întârziere headliner → alertă personală cu ora corectă (PARȚIAL: alertele generale și ora 22:30 în Program sunt testate; alerta personală e test.fixme, nu există în aplicație; ora „contractată” afișată 22:30 în loc de 22:00 e test.fixme separat)
- [x] 2.3 Scenariul 3: ajutor discret (invizibil public) + triaj cu deduplicare + ETA (UI + API + stream public + triaj și raport staff)
- [x] 2.4 Scenariul 4: simulare deterministă + raport descărcat (API și tab Rapoarte)

## 3. Accesibilitate și offline
- [ ] 3.1 axe pe aplicație (4 tab-uri), dashboard și staff: 0 încălcări serious/critical (NEÎNDEPLINIT: a11y.spec.ts fixează încălcările cunoscute pe regulă: participant color-contrast+list, dashboard color-contrast, staff color-contrast; de reparat în UI)
- [x] 3.2 Navigare doar din tastatură în dashboard (J/K, A, R) (a11y.spec.ts)
- [x] 3.3 Offline: după o încărcare, contextul devine offline → antetul arată vechimea, harta și programul funcționează (acoperit de offline.spec.ts, verde)

## 4. Performanță și capturi
- [x] 4.1 Buget: bundle participant < 250 kB gzip; test care pică peste buget (budget.spec.ts: 157 761 B gzip, buget 250 000 B)
- [x] 4.2 Capturi de ecran (Day/Night, mobil/desktop) salvate în `docs/screenshots/` pentru PR (screenshots.spec.ts, 6 PNG, ~0,6 MB)

## 5. Verificare
- [x] 5.1 `npx playwright test` verde de 3 ori la rând (fără teste instabile): --repeat-each=3, 165 passed, 27 skipped (fixme/proiect), 0 failed
