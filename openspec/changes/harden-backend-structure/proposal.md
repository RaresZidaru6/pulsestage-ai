# Proposal: harden-backend-structure

## Why
`backend/main.py` a crescut organic: stare globală, endpoint-uri publice și de admin amestecate, niciun fel de autentificare pentru acțiunile organizatorului, niciun rate limit la `/api/help` și `/api/chat`, apeluri LLM fără timeout. Pentru un demo în fața juriului (și pentru credibilitate tehnică) backend-ul trebuie să fie modular, protejat și ușor de testat.

## What Changes
- Restructurare în pachete: `app/` (factory, settings, logging), `routers/` (`public`, `admin`, `staff`, `ops`, `stream`), `services/` (`llm`, `ops`, `sim`), `schemas/` (Pydantic, oglinda contractelor).
- `main.py` rămâne punctul de intrare (`uvicorn main:app`), ca toate comenzile existente să meargă.
- Configurare cu `pydantic-settings` (`.env`): `GEMINI_API_KEY`, `GEMINI_MODEL`, `ADMIN_PIN`, `STORAGE=memory|sqlite`, `CORS_ORIGINS`, `RETENTION_HOURS`.
- Protecție admin: `POST /api/admin/login {pin}` → token semnat (HMAC, expirare 12 h). Rutele `/api/admin/*` și `/api/staff/*` cer `Authorization: Bearer`. `ADMIN_PIN` gol = mod demo deschis, cu un banner în UI.
- Rate limit în memorie (token bucket per IP): `/api/help` 5/min, `/api/chat` 20/min, `/api/allocate` 60/min.
- Format unic de eroare `{ "error": { "code", "message", "request_id" } }`, header `X-Request-ID`, log JSON structurat.
- LLM: timeout de 12 s, un retry, validare de schemă, fallback determinist garantat. Promptul de sistem separă datele de instrucțiuni (anti prompt injection: mesajul utilizatorului nu poate declanșa tool-uri de admin).
- Endpoint `GET /api/ready` (verifică datele și storage-ul).
- OpenAPI: tag-uri, exemple, descrieri în română.

## Ce NU se schimbă
Contractele JSON și căile endpoint-urilor existente, fallback-ul de chat, servirea `/admin`. Ideea produsului.

## Impact
Fișiere: `backend/**` (fără `backend/db/**`). Clienții (aplicația, panoul legacy) trebuie să trimită token-ul la admin; panoul legacy primește un mic ecran de PIN (pachet separat, deținut de admin-dashboard-engineer). Contracte: neschimbate, se adaugă doar `error` și `/api/admin/login`.
