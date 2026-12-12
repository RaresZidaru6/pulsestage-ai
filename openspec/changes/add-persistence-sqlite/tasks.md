# Tasks: add-persistence-sqlite

## 1. Modele și conexiune
- [x] 1.1 `db/engine.py` (SQLite, WAL, cale din setări), `db/models.py` (tabelele din design)
- [x] 1.2 `db/migrations/` cu runner simplu pe `meta.schema_version`; migrația 001 = schema inițială

## 2. Repository
- [x] 2.1 `db/store.py`: `SqliteStore` care implementează `StateStore` (citire stare, zone, incidente, lineup, planuri, recomandări, decizii, evenimente)
- [x] 2.2 Teste unitare pe SQLite temporar (`tmp_path`), inclusiv tranzacția de reset

## 3. Seed, retenție, export
- [x] 3.1 Seed din `data/zones.json`, `lineup.json`, `incidents.json` (idempotent)
- [x] 3.2 Job de retenție + test cu ceas fals
- [ ] 3.3 `GET /api/admin/export` (fără planuri individuale și fără cereri de ajutor) (funcție `build_export` gata în `db/export.py`, ruta în Valul 2)

## 4. Conectare (Valul 2, împreună cu integratorul)
- [ ] 4.1 `STORAGE=sqlite` implicit; `memory` rămâne fallback; selecția în `app/factory.py`
- [ ] 4.2 Motorul ops scrie în `forecast_log`, `recommendations`, `decisions`, `events`
- [ ] 4.3 Repornirea serverului păstrează incidentele, deciziile și ceasul; test e2e

## 5. Verificare
- [ ] 5.1 `py -m pytest -q` verde cu `STORAGE=sqlite` și cu `STORAGE=memory`
- [ ] 5.2 Reset din admin → starea revine la seed în < 1 s
