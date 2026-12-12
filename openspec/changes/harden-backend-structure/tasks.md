# Tasks: harden-backend-structure

## 1. Structură
- [ ] 1.1 Creează `app/factory.py`, `app/settings.py`; `main.py` devine subțire; toate testele existente trec
- [ ] 1.2 Mută endpoint-urile în `routers/public.py` și `routers/admin.py` fără să schimbi căile
- [ ] 1.3 Definește `app/store.py` cu protocolul `StateStore` și `MemoryStore`; elimină accesul direct la `STATE` din routere
- [ ] 1.4 Mută `ops.py`/`sim.py` în `services/`, păstrând re-exporturile

## 2. Schemas
- [ ] 2.1 Modele Pydantic pentru Zone, Artist, Incident, Plan, ZoneForecast, Recommendation, DecisionLog, StreamEvent (conform `data-contracts`)
- [ ] 2.2 `response_model` pe toate rutele publice; test de contract `tests/test_contracts.py` (snapshot pe câmpurile obligatorii)

## 3. Securitate
- [ ] 3.1 `POST /api/admin/login`, token HMAC cu expirare, dependency `require_admin`
- [ ] 3.2 Mod demo: `ADMIN_PIN` gol = fără autentificare + `GET /api/health` raportează `admin_auth: false`
- [ ] 3.3 Rate limit pe `/api/help`, `/api/chat`, `/api/allocate`; răspuns 429 în formatul unic
- [ ] 3.4 CORS din setări (implicit: localhost și IP-urile din LAN)

## 4. Robustețe
- [ ] 4.1 Format unic de eroare + `X-Request-ID` + log JSON
- [ ] 4.2 LLM: timeout 12 s, 1 retry, validare, fallback; test cu client LLM fals care aruncă excepție
- [ ] 4.3 Anti prompt injection: tool-urile disponibile LLM-ului public nu modifică starea de admin; test
- [ ] 4.4 `GET /api/ready`

## 5. Verificare
- [ ] 5.1 `cd backend; py -m pytest -q` verde (testele vechi și cele noi)
- [ ] 5.2 Pornire `py -m uvicorn main:app --port 8001`; `/docs` arată tag-urile; `/admin` se încarcă
- [ ] 5.3 Fără token, `POST /api/admin/scenarios/saturate-main` → 401 când `ADMIN_PIN` e setat
