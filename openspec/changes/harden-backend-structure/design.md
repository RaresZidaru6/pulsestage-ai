# Design: harden-backend-structure

## Structura țintă
```
backend/
  main.py                 # from app.factory import create_app; app = create_app()
  app/factory.py          # creează FastAPI, middleware, montează routere și static
  app/settings.py         # pydantic-settings
  app/security.py         # login cu PIN, token HMAC, dependency require_admin
  app/ratelimit.py        # token bucket in-memory, dependency per rută
  app/errors.py           # handler-e, format unic de eroare
  app/logging.py          # log JSON + request id
  routers/public.py       # /api/state, /api/forecast, /api/route, /api/allocate, /api/plans, /api/help, /api/chat, /api/health, /api/ready
  routers/admin.py        # /api/admin/* (cer token)
  routers/staff.py        # /api/staff/* (cer token, rol staff)
  routers/stream.py       # SSE (change add-realtime-sse)
  services/llm.py         # client Gemini, tool-uri, timeout, fallback
  services/ops.py         # motorul operațional (mutat din backend/ops.py; ops.py rămâne ca re-export)
  services/sim.py         # simularea (backend/sim.py rămâne ca re-export)
  schemas/*.py            # modele Pydantic = contractele din openspec/specs/data-contracts
  tests/
```

## Decizii
- **Token simplu HMAC** (nu OAuth): suficient pentru demo, fără dependențe sau servicii externe. Secretul e generat la pornire dacă lipsește.
- **Stare**: accesată doar prin interfața `StateStore` (`get_state`, `save_zone`, `add_incident`…). Implementarea `MemoryStore` e cea de azi; `SqliteStore` vine din `add-persistence-sqlite`.
- **Compatibilitate**: `backend/ops.py` și `backend/sim.py` rămân module care re-exportă din `services/`, ca testele și importurile existente să nu se rupă.

## Proprietate fișiere
backend-engineer: tot `backend/` mai puțin `backend/db/**`. Interfața `StateStore` (în `app/store.py`) e scrisă de backend-engineer în Valul 1 și consumată de db-engineer.
