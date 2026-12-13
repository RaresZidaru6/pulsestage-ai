# Tasks: rebuild-organizer-dashboard

## 1. Infrastructură
- [ ] 1.1 Multi-page Vite (`admin.html`, `staff.html`); backend: `/admin` → build nou, `/admin/legacy` → `admin_panel.html`
- [x] 1.2 Ecran de login cu PIN, client API admin cu token, `useLiveState({ audience: 'admin' })`

## 2. Layout și panouri
- [x] 2.1 Bara de sus: ceas, +5/+15/auto, surse de date (chip-uri cu stare), acuratețe MAE, rată de respectare, conexiune
- [x] 2.2 Harta heat a zonelor (SVG; culori din tokens; clic = sheet cu detalii și istoric)
- [ ] 2.3 Grila de prognoză cu ForecastBand (60 min, interval, prag critic, „DEPĂȘIT”)
- [x] 2.4 Coada de recomandări: animații de intrare/ieșire, priorități, pași de playbook, anunț editabil, Aprobă/Respinge
- [x] 2.5 Tab-uri: Decision Log (timeline), Incidente + Triaj (+ voce prin Web Speech API ro-RO, dacă e suportat), Cereri de ajutor, Simulare, Rapoarte (rezumat de tură, raport, export)
- [x] 2.6 Controalele legacy: slider-e de ocupare, închidere/deschidere zone, lineup cu întârzieri, incident manual, scenarii (paritate)

## 3. Productivitate
- [x] 3.1 Scurtături de tastatură + overlay `?`
- [x] 3.2 Command palette `Ctrl+K`
- [x] 3.3 Notificări desktop pentru recomandările critice

## 4. Verificare
- [ ] 4.1 Paritate: fiecare acțiune din `admin_panel.html` există și aici (listă bifată în PR)
  - [x] Resetare (`resetAllData`) → Controale › Resetare, confirmare în doi pași
  - [x] Scenariu Main Stage saturat, alertă meteo, întârziere headliner → Controale › Scenarii (și paleta Ctrl+K)
  - [x] Slider ocupare pe zonă (`handleZoneCapacityChange`) → Controale › Ocupare pe zone
  - [x] Închide/deschide zonă (`toggleZoneStatus`) → Controale › Ocupare pe zone
  - [x] Formular incident (tip, zonă, titlu, descriere; severitate adăugată) → Controale › Incident manual
  - [x] Simulator automat (tick la 10 s, date simulate etichetate) → Controale › Simulator de ocupare
  - [ ] Toggle Delay per artist: în legacy e doar local (nu trimite la backend); nu există endpoint de program per artist. Neparitate, de decis
  - [ ] Ștergerea unui incident din listă: în legacy e doar locală; nu există endpoint de ștergere. Neparitate, de decis
  - [x] Vizualizare JSON brută → Rapoarte › export JSON (acoperire parțială, fără vizualizare brută)
- [ ] 4.2 E2E: scenariul 1 doar din tastatură
- [ ] 4.3 Ecran 1366×768 fără scroll orizontal; 1440×900 fără scroll pe zona principală
