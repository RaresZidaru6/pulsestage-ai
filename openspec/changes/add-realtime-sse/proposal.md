# Proposal: add-realtime-sse

## Why
Polling-ul la 3,5 s face ca o decizie aprobată să ajungă la participant în 0–3,5 s și generează trafic inutil. Cu Server-Sent Events, notificarea apare instant, ceea ce la demo arată spectaculos („aprob → telefonul vibrează”). Polling-ul rămâne ca fallback.

## What Changes
- `GET /api/stream?audience=public` și `GET /api/admin/stream` (token): `text/event-stream`, evenimente conform `StreamEvent`, heartbeat la 15 s, suport `Last-Event-ID` (replay din tabela `events`).
- Implementare cu `StreamingResponse` din Starlette (sau `sse-starlette`, dacă e compatibilă cu versiunea FastAPI din repo; se verifică).
- Client `Frontend/src/lib/realtime.ts`: `EventSource` cu backoff exponențial (1 → 30 s), revenire automată la polling după 3 eșecuri și înapoi la SSE când revine; un hook `useLiveState()` folosit de aplicație și de dashboard.
- Emiterea evenimentelor din motor: `zone.updated`, `incident.published`, `forecast.updated` (throttle 2 s), `recommendation.created`, `decision.made`, `clock.tick`, `help.created` (doar admin).

## Ce NU se schimbă
`/api/state` rămâne (folosit la încărcarea inițială și ca fallback).

## Impact
Backend: `routers/stream.py`, emiterea din `services/ops.py`. Frontend: `src/lib/realtime.ts`, `src/hooks/useLiveState.ts`. Vite proxy: verifică buffering-ul pentru SSE.
