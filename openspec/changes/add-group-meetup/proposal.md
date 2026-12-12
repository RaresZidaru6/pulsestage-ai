# Proposal: add-group-meetup (IDEAS #2, aprobat 2026-12-13)

## Why
Prietenii se pierd în mulțime. Un cod de grup și un punct de întâlnire liber, propus de alocarea pe capacitate, sunt un stimulent de adopție fără locație continuă.

## What Changes
- `POST /api/groups` → cod de 6 caractere (fără litere ambigue); `POST /api/groups/{code}/members {client_id, zone_id}`; `GET /api/groups/{code}` → membrii ca zone (fără nume), punct de întâlnire propus.
- Punctul de întâlnire = zona nesaturată cu cel mai mic cost total de traseu din graful `links`, excluzând zonele critice (reguli deterministe).
- Grupurile expiră după 12 h (retenție); maxim 12 membri; rate limit.
- UI: sheet „Grupul meu” (creează / intră cu cod / alege zona / vezi punctul propus).

## Ce NU se schimbă
Fără GPS, fără conturi, fără nume. Principiile §3 rămân.

## Contracte
Endpoint-uri noi; nu atinge contractele existente.

## Impact
backend-engineer: `routers/groups.py`, `services/groups.py`; db-engineer: tabela `groups`; frontend-engineer + ux-motion-designer: sheet-ul.
