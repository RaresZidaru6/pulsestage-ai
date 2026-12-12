# Proposal: demo-readiness

## Why
Un demo bun se pierde prin 3 minute de pornit terminale și o eroare de PATH pe Windows. Ne trebuie: o comandă de pornire, un mod demo ghidat, acces prin QR pentru juriu și documentație de prezentare.

## What Changes
- **Pornire cu o comandă**: `scripts/start.ps1` (Windows) și `scripts/start.sh`. Verifică Python/Node, instalează dependențele dacă lipsesc, pornește backend și frontend (`--host`), afișează IP-ul din LAN și URL-urile. Plus `package.json` în rădăcină cu `npm run demo` (`concurrently`).
- **Ecran pentru juriu** `/present` (în dashboard): QR mare către aplicație (generat local, librăria `qrcode`), starea live, ultima decizie, contorul „participanți conectați” (din SSE).
- **Autopilot demo** în dashboard: rulează pas cu pas cele 4 scenarii din `DEMO.md` (butoane „Pasul următor”), cu subtitluri scurte pentru prezentator, fără să înlocuiască aprobarea umană (aprobarea rămâne click-ul prezentatorului).
- **Reset de demo** complet: stare, ceas, plan local pe telefon (link „resetează aplicația” în setări).
- `DEMO.md` actualizat pentru noul UI, `docs/pitch-outline.md` (structura de slide-uri: problemă, buclă, demo, rezultat măsurat, limite oneste, roadmap) și `README.md` actualizat (arhitectură, comenzi, capturi).
- Checklist de prezentare: hotspot, luminozitate, notificări oprite, înregistrare video de rezervă.

## Ce NU se schimbă
Funcționalitatea; doar pornirea, prezentarea și documentația.

## Impact
`scripts/**`, `package.json` (rădăcină), `README.md`, `DEMO.md`, `docs/**`, plus o felie în dashboard (`src/admin/present/**`, `src/admin/autopilot/**`, deținută de admin-dashboard-engineer).
