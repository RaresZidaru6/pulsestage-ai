# Tasks: quality-e2e-a11y

## 1. Bază (Valul 1)
- [ ] 1.1 Instalează Playwright + chromium; config cu `webServer` (backend + Vite) și proiectele mobile/desktop
- [ ] 1.2 Teste pentru comportamentul actual: încărcare fără erori în consolă, chat cu fallback, căutare pe hartă, suprapuneri în program, scenariu admin → alertă la participant în ≤ 5 s
- [ ] 1.3 `scripts/check-all.ps1` (pytest, tsc, build, lint, playwright, openspec validate)

## 2. Scenariile demo (Valul 3)
- [ ] 2.1 Scenariul 1: saturare → recomandări → aprobare → notificare → Decision Log
- [ ] 2.2 Scenariul 2: meteo + întârziere headliner → alertă personală cu ora corectă
- [ ] 2.3 Scenariul 3: ajutor discret (invizibil public) + triaj cu deduplicare + ETA
- [ ] 2.4 Scenariul 4: simulare deterministă + raport descărcat

## 3. Accesibilitate și offline
- [ ] 3.1 axe pe aplicație (3 tab-uri), dashboard și staff: 0 încălcări serious/critical
- [ ] 3.2 Navigare doar din tastatură în dashboard (Aprobă/Respinge)
- [ ] 3.3 Offline: după o încărcare, contextul devine offline → antetul arată vechimea, harta și programul funcționează

## 4. Performanță și capturi
- [ ] 4.1 Buget: bundle participant < 250 kB gzip; test care pică peste buget
- [ ] 4.2 Capturi de ecran (Day/Night, mobil/desktop) salvate în `docs/screenshots/` pentru PR

## 5. Verificare
- [ ] 5.1 `npx playwright test` verde de 3 ori la rând (fără teste instabile)
