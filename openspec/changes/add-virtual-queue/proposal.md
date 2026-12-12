# Proposal: add-virtual-queue (IDEAS #3, aprobat 2026-12-13)

## Why
Cozile fizice la food court sunt o sursă majoră de aglomerație. Un bon digital („te anunțăm când e rândul tău”) mută oamenii din coadă în zone mai libere.

## What Changes
- `POST /api/queue/{zone_id}/tickets` → bon anonim (număr + token secret local); `GET /api/queue/tickets/{token}` → poziție și ETA cu interval; staff: `POST /api/staff/queue/{zone_id}/advance`.
- Doar pentru zonele de tip food; ETA din rata de servire observată (determinist, cu interval).
- Eveniment SSE `queue.called` care conține doar numărul bonului (fără token).
- UI: card de bon în tab-ul „Acum” + toast la chemare; staff: buton „Următorul”.

## Ce NU se schimbă
Principiile §3; fără conturi. Coada fizică rămâne posibilă.

## Contracte
Endpoint-uri și un tip de eveniment noi; doar adăugări.

## Impact
backend-engineer: `routers/queue.py`, `services/queue.py`; db-engineer: tabela `queue_tickets`; frontend-engineer, ux-motion-designer, admin-dashboard-engineer (buton staff).
