# Tasks: add-ble-sim-source

## 1. Backend (backend-engineer)
- [x] 1.1 `services/sources/ble_sim.py`: zgomot determinist, întârziere, 2 zone
- [x] 1.2 Fuziune ponderată în prognoză + raportare în `sources`; excludere după 5 min fără date

## 2. Date și UI
- [ ] 2.1 (db-engineer) câmp aditiv `sources` în `data/zones.json` pentru 2 zone
- [ ] 2.2 (admin-dashboard-engineer) chip de sursă „BLE (simulat)” cu stare

## 3. Verificare
- [ ] 3.1 `cd backend; py -m pytest -q` verde, inclusiv determinism și sursă căzută
