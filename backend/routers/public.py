"""Rute publice (participant)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from app.ratelimit import rate_limit
from app.store import StateStore
from schemas.models import Artist, ChatRequest, ChatResponse, HealthOut, Incident, ReadyOut, StateOut, Zone
from schemas.ops import AllocateRequest, AllocationOut, ForecastOut, HelpOut, HelpRequest, PlanIn, PlanSummary, RouteOut
from services.ops import engine, publicops
from services.ops.engine import OpsError

router = APIRouter()


def get_store(request: Request) -> StateStore:
    return request.app.state.store


# exclude_unset: răspunsul păstrează exact câmpurile stocate (contractele rămân neschimbate)
_OPTS = {"response_model_exclude_unset": True}


def public_state(store: StateStore) -> dict:
    """Starea publică: fără incidente private și fără cheile interne (`_*`) din meta."""
    st = store.get_state()
    st["incidents"] = [i for i in st["incidents"] if not i.get("private")]
    st["meta"] = {k: v for k, v in st.get("meta", {}).items() if not str(k).startswith("_")}
    return st


def ops_http(exc: OpsError) -> HTTPException:
    return HTTPException(status_code=exc.status, detail=exc.message)


@router.get("/api/state", response_model=StateOut, tags=["Public"], summary="Starea curentă a festivalului", **_OPTS)
def get_state(store: StateStore = Depends(get_store)):
    """Zone, program și incidente **publice** (incidentele private nu apar niciodată aici)."""
    return public_state(store)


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


@router.get("/api/forecast", response_model=ForecastOut, tags=["Public"], summary="Prognoză +15/+30/+60 min cu interval și surse")
def get_forecast(store: StateStore = Depends(get_store)):
    """Pentru fiecare zonă: ocupare, densitate, nivel, timp până la pragul critic și prognoză cu interval și surse."""
    return engine.compute_forecasts(store)


@router.post(
    "/api/allocate", response_model=AllocationOut, tags=["Public"], summary="Alocare pe capacitate",
    dependencies=[Depends(rate_limit("allocate"))],
)
def allocate(req: AllocateRequest, store: StateStore = Depends(get_store)):
    """Alege zona după încărcarea estimată la +15 min (inclusiv alocările din ultimele 15 min), minutele de mers și o variație per utilizator."""
    try:
        return publicops.allocate_for(store, req.need, req.from_zone, req.client_id)
    except OpsError as exc:
        raise ops_http(exc)


@router.get("/api/route", response_model=RouteOut, tags=["Public"], summary="Rută publică (fără coridorul de urgență)")
def get_route(from_zone: str = Query(alias="from", max_length=64), to: str = Query(max_length=64), store: StateStore = Depends(get_store)):
    try:
        return publicops.public_route(store, from_zone, to)
    except OpsError as exc:
        raise ops_http(exc)


@router.post("/api/plans", tags=["Public"], summary="Salvează planul anonim (doar cu acordul utilizatorului)")
def save_plan(plan: PlanIn, store: StateStore = Depends(get_store)) -> dict:
    publicops.save_plan(store, plan.client_id, plan.slot_ids, plan.zone_id)
    return {"ok": True}


@router.get("/api/plans/summary", response_model=PlanSummary, tags=["Public"], summary="Agregat anonim (grupuri ≥ 5)")
def plans_summary(store: StateStore = Depends(get_store)):
    return publicops.plans_summary(store.list_plans(), store.list_lineup())


@router.post(
    "/api/help", response_model=HelpOut, tags=["Public"], summary="Cerere discretă de ajutor (privată)",
    dependencies=[Depends(rate_limit("help"))],
)
def help_request(req: HelpRequest, store: StateStore = Depends(get_store)):
    """Creează un incident **privat** (vizibil doar organizatorului) și întoarce un ETA estimat. Fără date personale sau GPS."""
    try:
        return publicops.create_help(store, req.zone_id, req.kind, req.note)
    except OpsError as exc:
        raise ops_http(exc)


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
