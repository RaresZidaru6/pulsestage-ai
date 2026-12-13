# Tasks: demo-readiness

## 1. Pornire (docs-demo-writer)
- [ ] 1.1 `scripts/start.ps1` (testat pe Windows PowerShell 5.1 și 7; folosește `py` și `npm.cmd`), `scripts/start.sh`
  - Stare: `start.ps1` testat cap-coadă pe PowerShell 5.1 (build, backend, aplicație, oprire); PowerShell 7 nu e instalat pe mașina de test. `start.sh` doar sintaxă și `--check` (Git Bash, fără python3 real).
- [x] 1.2 `package.json` în rădăcină cu `npm run demo` și `npm run check` (porțile de calitate). `demo` apelează `scripts/demo.mjs` (fără `concurrently`, ca să nu adaug dependențe)
- [x] 1.3 Afișarea IP-ului din LAN și a URL-urilor la pornire (verificat la `-CheckOnly` și la pornirea completă)

## 2. Prezentare (admin-dashboard-engineer)
- [x] 2.1 Ecranul `/present` cu QR generat local, stare live și ultima decizie
  - Stare: QR cu `qrcode-generator` 2.0.4 (MIT, local). URL-ul QR = originea paginii deschise: deschide `/present` de pe IP-ul LAN ca telefoanele să ajungă. „Ultima decizie” vine din `/api/admin/decisions`; fără token de organizator apare un mesaj (decizia e eveniment `admin`).
- [x] 2.2 Autopilot cu cele 4 scenarii și subtitluri; aprobarea rămâne manuală (buton „Continuă” după pașii cu recomandări)
- [x] 2.3 Reset complet (server + link de reset în aplicație): „Reset demo” cu confirmare, apelează `POST /api/admin/reset`

## 3. Documentație (docs-demo-writer)
- [x] 3.1 `README.md` și `DEMO.md` actualizate (doar textul; capturile lipsesc încă, `docs/screenshots/` nu există, README are TODO explicit)
- [x] 3.2 `docs/pitch-outline.md` + slide-ul de limite oneste (surse, adopție, acuratețe optimistă în demo, praguri orientative, harta)
- [x] 3.3 Checklist de prezentare (în `DEMO.md`, secțiunea 1)

## 4. Verificare
- [ ] 4.1 Pe o mașină curată: clone → `scripts/start.ps1` → demo funcțional în < 5 min
- [ ] 4.2 Repetarea completă a celor 4 scenarii ghidată de autopilot, de 3 ori
