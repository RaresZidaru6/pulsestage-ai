# Tasks: demo-readiness

## 1. Pornire (docs-demo-writer)
- [ ] 1.1 `scripts/start.ps1` (testat pe Windows PowerShell 5.1 și 7; folosește `py` și `npm.cmd`), `scripts/start.sh`
- [ ] 1.2 `package.json` în rădăcină cu `npm run demo` (concurrently) și `npm run check` (porțile de calitate)
- [ ] 1.3 Afișarea IP-ului din LAN și a URL-urilor la pornire

## 2. Prezentare (admin-dashboard-engineer)
- [ ] 2.1 Ecranul `/present` cu QR generat local, stare live și ultima decizie
- [ ] 2.2 Autopilot cu cele 4 scenarii și subtitluri; aprobarea rămâne manuală
- [ ] 2.3 Reset complet (server + link de reset în aplicație)

## 3. Documentație (docs-demo-writer)
- [ ] 3.1 `README.md` și `DEMO.md` actualizate, cu capturi din `docs/screenshots/`
- [ ] 3.2 `docs/pitch-outline.md` + slide-ul de limite oneste (surse, adopție, acuratețe optimistă în demo, praguri orientative, harta)
- [ ] 3.3 Checklist de prezentare

## 4. Verificare
- [ ] 4.1 Pe o mașină curată: clone → `scripts/start.ps1` → demo funcțional în < 5 min
- [ ] 4.2 Repetarea completă a celor 4 scenarii ghidată de autopilot, de 3 ori
