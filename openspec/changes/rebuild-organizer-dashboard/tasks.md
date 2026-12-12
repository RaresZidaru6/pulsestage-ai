# Tasks: rebuild-organizer-dashboard

## 1. Infrastructură
- [ ] 1.1 Multi-page Vite (`admin.html`, `staff.html`); backend: `/admin` → build nou, `/admin/legacy` → `admin_panel.html`
- [ ] 1.2 Ecran de login cu PIN, client API admin cu token, `useLiveState({ audience: 'admin' })`

## 2. Layout și panouri
- [ ] 2.1 Bara de sus: ceas, +5/+15/auto, surse de date (chip-uri cu stare), acuratețe MAE, rată de respectare, conexiune
- [ ] 2.2 Harta heat a zonelor (SVG; culori din tokens; clic = sheet cu detalii și istoric)
- [ ] 2.3 Grila de prognoză cu ForecastBand (60 min, interval, prag critic, „DEPĂȘIT”)
- [ ] 2.4 Coada de recomandări: animații de intrare/ieșire, priorități, pași de playbook, anunț editabil, Aprobă/Respinge
- [ ] 2.5 Tab-uri: Decision Log (timeline), Incidente + Triaj (+ voce prin Web Speech API ro-RO, dacă e suportat), Cereri de ajutor, Simulare, Rapoarte (rezumat de tură, raport, export)
- [ ] 2.6 Controalele legacy: slider-e de ocupare, închidere/deschidere zone, lineup cu întârzieri, incident manual, scenarii (paritate)

## 3. Productivitate
- [ ] 3.1 Scurtături de tastatură + overlay `?`
- [ ] 3.2 Command palette `Ctrl+K`
- [ ] 3.3 Notificări desktop pentru recomandările critice

## 4. Verificare
- [ ] 4.1 Paritate: fiecare acțiune din `admin_panel.html` există și aici (listă bifată în PR)
- [ ] 4.2 E2E: scenariul 1 doar din tastatură
- [ ] 4.3 Ecran 1366×768 fără scroll orizontal; 1440×900 fără scroll pe zona principală
