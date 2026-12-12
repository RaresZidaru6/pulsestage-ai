# Tasks: add-ops-engine

## 1. Prognoză și densitate
- [ ] 1.1 Ceas festival + `POST /api/admin/clock`; evoluție simulată deterministă
- [ ] 1.2 `forecast_zone` (țintă din program + prior + intenții ≥ 5 + efecte + bias), interval, surse; `GET /api/forecast` public și `GET /api/admin/ops`
- [ ] 1.3 Densitate, praguri din `data/zones.json`, `time_to_critical`

## 2. Calibrare
- [ ] 2.1 `forecast_log` + MAE + bias pe zonă (±10 p.p.)
- [ ] 2.2 Recalibrarea `compliance_rate` din efectul observat al redirecționărilor (nou)
- [ ] 2.3 Fuziunea contoarelor staff (nou; depinde de endpoint-ul din `add-staff-app`, aici doar interfața și testul cu date false)

## 3. Alocare și rute
- [ ] 3.1 `/api/allocate` cu fereastră de 15 min și excluderea zonelor critice; test „400 de cereri → ambele food court-uri”
- [ ] 3.2 Graful zonelor din `data/zones.json` (`links`), rută publică fără coridor, dispecerat crowd-aware

## 4. Recomandări și decizii
- [ ] 4.1 Regulile (redirect, staff, open_gate, open_counter, playbook, schedule doar după playbook aprobat ≥ 10 min) + deduplicare
- [ ] 4.2 Aprobare/respingere, efecte, notificare publică, Decision Log cu `reaction_seconds`
- [ ] 4.3 Scenariul `medical-incident`

## 5. Triaj, ajutor, rapoarte
- [ ] 5.1 Triaj cu reguli de cuvinte cheie (fără diacritice), detectarea zonei din alias-uri, deduplicare 10 min
- [ ] 5.2 `/api/help` privat + ETA; incidentele private filtrate din toate canalele publice
- [ ] 5.3 Rezumat de tură și raport (JSON + `.md`)
- [ ] 5.4 Dacă ideea #7 din IDEAS e aprobată: LLM redactează anunțurile și rezumatul, cu fallback pe șabloane

## 6. Verificare
- [ ] 6.1 `py -m pytest -q`: teste pentru fiecare regulă, deduplicare, k-anonimitate, determinismul simulării, întârzierea neaplicată de două ori
