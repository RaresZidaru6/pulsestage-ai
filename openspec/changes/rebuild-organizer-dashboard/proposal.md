# Proposal: rebuild-organizer-dashboard

## Why
`admin_panel.html` compilează JSX în browser cu Babel (lent, fără tipuri, greu de întreținut) și a crescut într-o pagină foarte lungă. Organizatorul are nevoie de un **centru de comandă** pe un singur ecran: unde e problema, ce propune sistemul, aprob, gata. Valoarea principală de business (pitch F) e economia de timp, deci decizia trebuie să ia secunde.

## What Changes
- Aplicație nouă React + TS în același proiect Vite (multi-page): `Frontend/admin.html` → `src/admin/main.tsx`. Temă Night implicită (camere de control întunecate), design system comun.
- Servită de FastAPI la `/admin` (din `Frontend/dist`, după `npm run build`). **Panoul vechi rămâne** la `/admin/legacy`. În dev: `http://localhost:5173/admin.html`.
- Layout pe un ecran (1440×900): bara de sus (ceas, controlul timpului, surse de date, acuratețe, rată de respectare, conexiune live); stânga, **harta heat** a zonelor (culoare = densitate, contur care pulsează = alertă, clic = detalii); centru, **grilă de prognoză** cu `ForecastBand` pe zonă (acum + 60 min, banda intervalului, linia pragului critic); dreapta, **coada de recomandări** (carduri animate, notificare editabilă, Aprobă/Respinge); jos, **tab-uri**: Decision Log (timeline), Incidente + Triaj (text și voce), Cereri de ajutor, Simulare, Rapoarte.
- **Scurtături de tastatură**: `J/K` navigare în coadă, `A` aprobă, `R` respinge, `E` editează anunțul, `T` focus pe triaj, `Space` +5 min, `?` ajutor.
- **Command palette** (`Ctrl+K`): scenarii demo, salt la zonă, reset, export.
- Login cu PIN (din `harden-backend-structure`).
- Grafice în SVG propriu (Sparkline, ForecastBand), fără librării grele.
- Notificare desktop (Notification API, cu permisiune) pentru recomandările critice.

## Ce NU se schimbă
Panoul legacy rămâne funcțional. Toate funcțiile lui există și în noul dashboard (paritate).

## Impact
`Frontend/admin.html`, `Frontend/src/admin/**`, `vite.config.ts` (input multi-page; modificat de frontend-engineer la cererea orchestratorului), rută backend `/admin` (backend-engineer: servește build-ul dacă există, altfel legacy).
