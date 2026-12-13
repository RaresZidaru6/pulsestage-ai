# Tasks: add-staff-app

## 1. Backend (backend-engineer, felie mică)
- [ ] 1.1 `POST /api/staff/counts {zone_id, delta | pct}`, `POST /api/staff/report {text, zone_id, template}`, `GET /api/staff/tasks?zone_id&role`, `POST /api/staff/tasks/{id}/ack`
- [ ] 1.2 Sarcini generate din deciziile aprobate de tip `staff`, `playbook`, `open_gate`, `open_counter`

## 2. Aplicația (admin-dashboard-engineer)
- [x] 2.1 Login PIN + zonă + rol, reținute local
- [x] 2.2 Contorul (+/−, estimare rapidă) cu feedback animat și haptic
- [x] 2.3 Raportare: șabloane, text, dictare vocală (cu fallback la text)
- [x] 2.4 Sarcinile mele + Confirm
- [x] 2.5 Coadă offline în IndexedDB + sincronizare + indicator

## 3. Verificare
- [ ] 3.1 E2E: o decizie aprobată „mută 4 agenți” apare ca sarcină; Confirm o marchează în Decision Log
- [ ] 3.2 Offline: 3 rapoarte trimise fără rețea ajung la server după reconectare, fără duplicate
