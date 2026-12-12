# Tasks: add-ops-engine

## 1. Prognoză și densitate
- [x] 1.1 Ceas festival + `POST /api/admin/clock`; evoluție simulată deterministă
- [x] 1.2 `forecast_zone` (țintă din program + prior + intenții ≥ 5 + efecte + bias), interval, surse; `GET /api/forecast` public și `GET /api/admin/ops`
- [x] 1.3 Densitate, praguri din `data/zones.json`, `time_to_critical`

## 2. Calibrare
- [x] 2.1 `forecast_log` + MAE + bias pe zonă (±10 p.p.)
- [x] 2.2 Recalibrarea `compliance_rate` din efectul observat al redirecționărilor (nou)
- [x] 2.3 Fuziunea contoarelor staff (nou; depinde de endpoint-ul din `add-staff-app`, aici doar interfața și testul cu date false) (interfața fuse_staff_count + test cu date false; endpoint-ul de contoare vine din add-staff-app)

## 3. Alocare și rute
- [x] 3.1 `/api/allocate` cu fereastră de 15 min și excluderea zonelor critice; test „400 de cereri → ambele food court-uri”
- [x] 3.2 Graful zonelor din `data/zones.json` (`links`), rută publică fără coridor, dispecerat crowd-aware

## 4. Recomandări și decizii
- [x] 4.1 Regulile (redirect, staff, open_gate, open_counter, playbook, schedule doar după playbook aprobat ≥ 10 min) + deduplicare
- [x] 4.2 Aprobare/respingere, efecte, notificare publică, Decision Log cu `reaction_seconds`
- [x] 4.3 Scenariul `medical-incident`

## 5. Triaj, ajutor, rapoarte
- [x] 5.1 Triaj cu reguli de cuvinte cheie (fără diacritice), detectarea zonei din alias-uri, deduplicare 10 min
- [x] 5.2 `/api/help` privat + ETA; incidentele private filtrate din toate canalele publice
- [x] 5.3 Rezumat de tură și raport (JSON + `.md`)
- [x] 5.4 Dacă ideea #7 din IDEAS e aprobată: LLM redactează anunțurile și rezumatul, cu fallback pe șabloane

## 6. Verificare
- [x] 6.1 `py -m pytest -q`: teste pentru fiecare regulă, deduplicare, k-anonimitate, determinismul simulării, întârzierea neaplicată de două ori
