# Proposal: add-web-push (IDEAS #4, aprobat 2026-12-13)

## Why
Alertele aprobate ar trebui să ajungă și cu aplicația închisă.

## What Changes
- Web Push cu VAPID (chei generate local la prima pornire în `backend/var/`, fără serviciu plătit), librăria open-source `pywebpush`.
- `GET /api/push/key`, `POST /api/push/subscribe`, `DELETE /api/push/subscribe`; abonamentele sunt anonime, cu retenție.
- Trimitere doar pentru anunțuri publice aprobate de un om; niciodată pentru evenimente private.
- Opt-in explicit în aplicație; feature flag `PUSH_ENABLED`. Pe telefon cere HTTPS: documentat în DEMO.md (tunel), iar demo-ul NU depinde de push.

## Ce NU se schimbă
Principiile §3; SSE și polling rămân canalele principale.

## Contracte
Endpoint-uri noi, doar adăugări.

## Impact
backend-engineer: `routers/push.py`, `services/push.py`; db-engineer: tabela `push_subscriptions`; frontend-engineer: SW push handler + opt-in.
