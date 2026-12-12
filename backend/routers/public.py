"""Rute publice (participant)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from app.ratelimit import rate_limit
from app.store import StateStore
from schemas.models import Artist, ChatRequest, ChatResponse, HealthOut, Incident, ReadyOut, StateOut, Zone

router = APIRouter()


def get_store(request: Request) -> StateStore:
    return request.app.state.store


# exclude_unset: răspunsul păstrează exact câmpurile stocate (contractele rămân neschimbate)
_OPTS = {"response_model_exclude_unset": True}


@router.get("/api/state", response_model=StateOut, tags=["Public"], summary="Starea curentă a festivalului", **_OPTS)
def get_state(store: StateStore = Depends(get_store)):
    """Zone, program și incidente **publice** (incidentele private nu apar niciodată aici)."""
    return store.get_state()


@router.get("/api/zones", response_model=list[Zone], tags=["Public"], summary="Zonele festivalului", **_OPTS)
def get_zones(store: StateStore = Depends(get_store)):
    return store.list_zones()


@router.get("/api/lineup", response_model=list[Artist], tags=["Public"], summary="Programul artiștilor", **_OPTS)
def get_lineup(store: StateStore = Depends(get_store)):
    return store.list_lineup()


@router.get("/api/incidents", response_model=list[Incident], tags=["Public"], summary="Incidente publice", **_OPTS)
def get_incidents(store: StateStore = Depends(get_store)):
    return store.list_incidents(include_private=False)


@router.post(
    "/api/chat", response_model=ChatResponse, tags=["Public"], summary="Asistentul AI (cu fallback determinist)",
    dependencies=[Depends(rate_limit("chat"))],
)
def chat(req: ChatRequest, request: Request) -> ChatResponse:
    """Răspunde mereu 200: dacă LLM-ul nu răspunde în 12 s sau eșuează, se folosește răspunsul determinist."""
    return request.app.state.llm.chat(req)


@router.get("/api/health", response_model=HealthOut, tags=["Sistem"], summary="Stare serviciu")
def health(request: Request) -> HealthOut:
    s = request.app.state.settings
    return HealthOut(
        ok=True, llm_configured=request.app.state.llm.configured, model=s.gemini_model,
        admin_auth=s.admin_auth_enabled, storage=s.storage,
    )


@router.get("/api/ready", response_model=ReadyOut, tags=["Sistem"], summary="Verifică datele și storage-ul")
def ready(request: Request):
    store: StateStore = request.app.state.store
    checks = {"storage": False, "data": False}
    try:
        store.get_meta("__ready__")
        checks["storage"] = True
        checks["data"] = bool(store.list_zones()) and bool(store.list_lineup())
    except Exception:
        pass
    ok = all(checks.values())
    return JSONResponse({"ok": ok, "checks": checks}, status_code=200 if ok else 503)
