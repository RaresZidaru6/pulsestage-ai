# Design: add-persistence-sqlite

## Model de date (simplificat)
| Tabel | Chei / câmpuri principale | Note |
|---|---|---|
| zones | id PK, name, type, capacity_percent, status, wait_time_minutes, max_capacity_people, area_m2, map_label, staff JSON, extra JSON | `extra` păstrează câmpurile adăugate în viitor fără migrații |
| zone_snapshots | id, zone_id FK, clock_min, pct, density, at | istoric pentru grafice și pentru prior |
| artists | id PK, stage_id, start_time, end_time, status, delay_minutes, crowd_draw_index, extra JSON | |
| incidents | id PK, type, severity, title, description, affected_zone_id, private bool, resolved bool, source, rec_id, triage JSON, timestamp | |
| plans | client_id PK, slot_ids JSON, zone_id, updated_at | retenție |
| recommendations | id PK, zone_id, type, priority, status, payload JSON, created_at, decided_at | |
| decisions | id PK, rec_id, decision, by, clock, payload JSON, at | append-only |
| help_requests | id PK, kind, zone_id, note, status, at | retenție, privat |
| forecast_log | id, zone_id, made_clock, target_clock, pred, actual, error | calibrare |
| events | id INTEGER PK AUTOINCREMENT, type, audience, data JSON, at | append-only, sursă pentru SSE |
| meta | key PK, value | schema_version, clock |

## Decizii
- **SQLModel + sesiuni sincrone** (FastAPI rulează rutele sync în threadpool): simplu și suficient pentru demo.
- **WAL + `check_same_thread=False`** pentru acces concurent din SSE și API.
- **Coloane JSON `extra`** ca extinderea aditivă a contractelor să nu ceară migrații.
- Fișierul: `backend/var/pulsestage.db` (în `.gitignore`).

## Proprietate fișiere
db-engineer: `backend/db/**`, `data/**`. Secțiunea 4 (conectare) e un pachet comun db-engineer + integrator, după ce `harden-backend-structure` e integrat.
