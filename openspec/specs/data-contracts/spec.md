# data-contracts Specification

## Purpose
Contractele JSON dintre backend, aplicația participantului, panoul organizatorului și interfața de staff. Sunt **înghețate**: se pot doar adăuga câmpuri opționale. Orice redenumire sau ștergere e o schimbare care rupe compatibilitatea și cere aprobarea utilizatorului.

## Requirements

### Requirement: Contracte înghețate, extinse doar aditiv
Sistemul SHALL păstra numele, tipurile și semnificația câmpurilor de mai jos. Câmpurile noi MUST fi opționale pentru consumatorii existenți.

#### Scenario: Câmp nou adăugat
- **WHEN** un change adaugă un câmp la `Zone`
- **THEN** clienții vechi funcționează în continuare, iar testul de contract (`backend/tests/test_contracts.py`) trece

#### Scenario: Câmp eliminat
- **WHEN** un change ar elimina sau redenumi un câmp existent
- **THEN** orchestratorul oprește change-ul și întreabă utilizatorul

### Requirement: Zone
Sistemul SHALL expune zonele cu forma:
```json
{
  "id": "main_stage", "name": "Main Stage", "type": "stage|food|bar|service|gate",
  "capacity_percent": 68, "max_capacity_people": 15000, "wait_time_minutes": 4,
  "status": "open|crowded|closed", "coordinates": {"x": 500, "y": 150},
  "is_outdoor": true, "amenities": ["..."],
  "area_m2": 4700, "map_label": "Scena A", "staff": {"security": 14, "medical": 2},
  "service_rate_per_min": null
}
```
Câmpurile de la `area_m2` încolo sunt opționale (adăugate în v2).

#### Scenario: Densitate calculabilă
- **WHEN** o zonă are `area_m2`
- **THEN** densitatea = `max_capacity_people × capacity_percent / 100 / area_m2` (pers/m²)

### Requirement: Artist (slot din lineup)
```json
{ "id": "art_03", "name": "SOLARIS", "stage_id": "main_stage", "stage_name": "Main Stage", "genre": "...",
  "start_time": "22:00", "end_time": "00:00", "status": "on_time|delayed_15m|delayed_30m|cancelled",
  "delay_minutes": 0, "is_headliner": true, "vibe_tags": ["..."], "crowd_draw_index": 0.98, "short_bio": "..." }
```
`start_time`/`end_time` SHALL rămâne ora **contractată**; întârzierea se exprimă DOAR prin `delay_minutes`.

#### Scenario: Întârziere de headliner
- **WHEN** organizatorul aplică „Headliner Delay +30”
- **THEN** `start_time` rămâne „22:00”, `delay_minutes` devine 30, iar aplicația afișează 22:30 (nu 23:00)

### Requirement: Incident
```json
{ "id": "inc_101", "type": "schedule_change|weather_alert|crowd_advisory|lost_and_found|medical|security|fire|crowd|lost_child|facility|help_request|redirect|other",
  "severity": "info|warning|critical", "title": "...", "description": "...", "affected_zone_id": "techno_tent",
  "timestamp": "ISO-8601", "resolved": false,
  "private": false, "source": "admin|decision|triage|help|scenario", "rec_id": null,
  "triage": { "keywords": [], "reporter": "staff", "reports": 1, "suggested_actions": [], "dispatch": null } }
```
Incidentele cu `private: true` MUST NOT apărea în `/api/state`, `/api/incidents`, în tool-urile LLM-ului public sau în stream-ul public.

#### Scenario: Cerere de ajutor
- **WHEN** un participant trimite o cerere discretă
- **THEN** incidentul are `private: true` și apare doar în `/api/admin/state`

### Requirement: Plan (anonim)
```json
{ "client_id": "uuid-local-fara-date-personale", "slot_ids": ["art_03", "art_07"], "zone_id": "bar_central" }
```
Agregatul public (`/api/plans/summary`) SHALL ascunde grupurile sub 5 planuri.

#### Scenario: Prag de anonimizare
- **WHEN** doar 4 planuri conțin `art_03`
- **THEN** `by_artist` nu conține `art_03`, iar `hidden_groups` ≥ 1

### Requirement: ZoneForecast
```json
{ "zone_id": "main_stage", "name": "Main Stage", "map_label": "Scena A", "type": "stage", "status": "open",
  "now_pct": 68, "people": 10200, "density": 2.17, "level": "ok|warning|critical|closed",
  "time_to_critical_min": 35, "wait_time_minutes": 4, "staff": {"security": 14},
  "trend": [61, 64, 68], "updated_at": "ISO-8601",
  "forecast": [ { "horizon_min": 15, "at": "20:30", "pct": 74.7, "low": 63.9, "high": 85.5,
                  "density": 2.38, "level": "ok", "sources": ["program + atractivitate artiști", "..."] } ] }
```
Orizonturile SHALL fi exact `[15, 30, 60]`, iar `low ≤ pct ≤ high`.

#### Scenario: Interval valid
- **WHEN** se cere `/api/forecast`
- **THEN** fiecare punct respectă `0 ≤ low ≤ pct ≤ high ≤ 110`

### Requirement: Recommendation
Fiecare recomandare SHALL avea forma de mai jos, iar `data_used` SHALL conține datele exacte pe baza cărora a fost generată.
```json
{ "id": "rec_0007", "zone_id": "main_stage", "zone": "Main Stage",
  "type": "redirect|staff|open_gate|open_counter|playbook|schedule",
  "priority": "critical|high|medium|low", "title": "...", "reason": "...",
  "data_used": { "now_pct": 95, "density_now": 3.03, "forecast_15": 88, "forecast_30": 84.6,
                 "interval_30": [72, 97], "time_to_critical_min": 0, "clock": "20:15" },
  "proposed_announcement": "text editabil sau null", "action": { "kind": "...", "delta_pct": -14, "duration_min": 30 },
  "last_resort": false, "status": "pending|approved|rejected",
  "created_at": "ISO-8601", "created_clock": "20:15", "decided_at": null, "decided_by": null, "reaction_seconds": null }
```

#### Scenario: Ultimă instanță
- **WHEN** o recomandare are `type: schedule`
- **THEN** `last_resort` e `true` și ea există doar după un playbook aprobat de ≥ 10 min, cu densitatea încă critică

### Requirement: DecisionLog
```json
{ "id": "dec_0003", "rec_id": "rec_0007", "decision": "approved|rejected", "by": "organizator", "note": "",
  "clock": "20:20", "at": "ISO-8601", "title": "...", "zone_id": "main_stage", "reason": "...",
  "data_used": { }, "applied": ["notificare trimisă participanților"], "reaction_seconds": 42 }
```
Decision Log-ul SHALL fi append-only.

#### Scenario: Audit
- **WHEN** o recomandare e aprobată
- **THEN** apare o intrare cu `data_used` complet și cu efectele aplicate

### Requirement: StreamEvent (SSE)
Evenimentele din stream SHALL avea forma de mai jos, cu `id` strict crescător și audiența marcată.
```json
{ "id": "evt_000123", "type": "zone.updated|incident.published|forecast.updated|recommendation.created|decision.made|clock.tick|help.created",
  "audience": "public|admin", "at": "ISO-8601", "data": { } }
```

#### Scenario: Audiență
- **WHEN** se emite `help.created`
- **THEN** evenimentul ajunge doar la abonații `audience=admin`

## Adăugiri v2 (aditive, opționale)

Toate câmpurile de mai jos sunt noi și opționale; clienții vechi nu se schimbă.

- `ZoneForecast` (`/api/forecast`): `now_low`, `now_high` (interval pentru `now_pct`, aceeași logică de lărgire ca la prognoză), `critical_pct` (pragul critic al zonei, în %), `wait_low`, `wait_high` (interval pentru `wait_time_minutes`; `null` dacă zona nu are așteptare).
- `ForecastOut`: `sources` (listă, implicit `[]`), cu surse suplimentare ex. `{"id":"ble_sim","kind":"ble_sim","simulated":true,"status":"activ|parțial|inactiv",...}`.
- `DataSource` (`/api/admin/ops`): `kind` acceptă și `"ble_sim"`; câmp nou `simulated` (opțional).
- `POST /api/help`: `zone_id` devine **opțional** (fără el cererea e „zonă nepartajată": fără dispecerat, fără ETA, incident privat). Răspunsul are `eta_low`, `eta_high` (interval ETA, `null` fără estimare) alături de `eta_minutes`; `zone_id` și `zone` pot fi `null`.
- `POST /api/admin/simulate`: `include_timeline` (implicit `false`). Dacă e `true`, răspunsul are `timeline: {"without": [...], "with": [...]}`, un pas la 5 min: `{clock_min, clock, zones: {zone_id: pct}, decisions: [...]}`.
- `POST /api/admin/simulate` (parametri opționali, implicit = comportamentul anterior): `penetration` (0..1, implicit `1.0`; redirecționarea reală = rată reală × penetrare), `compliance` (0..1 sau `null`; `null` = rata ascunsă din seed), `explorer_compliance_uplift` (0..0,3, implicit `0`; IPOTEZĂ, adăugată ratei reale).
- `POST /api/admin/simulate`: răspunsul are `params: {penetration, compliance, explorer_compliance_uplift, assumptions: [...]}`. `without`, `with`, `delta`, `assumptions` sunt opționale (lipsesc în modul `penetrations`).
- `POST /api/admin/simulate`: `penetrations` (listă 1..5 de valori 0..1; nu se combină cu `include_timeline`). Răspuns: `{seed, start_clock, duration_min, params, assumptions, penetration_sweep: [{penetration, minutes_critical_without, minutes_critical_with, effect_minutes_critical, effect_person_minutes_over_critical}]}`, fără timeline și fără `without/with/delta`. Determinist (aceeași sămânță).
