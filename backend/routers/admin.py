"""Rute de admin: cer token când ADMIN_PIN e setat."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from app.ratelimit import rate_limit
from app.security import check_pin, issue_token, require_admin
from app.store import StateStore, now_iso
from routers.public import get_store
from schemas.models import (
    IncidentCreatePayload, IncidentOk, LoginRequest, LoginResponse, SimulatorTickPayload,
    StateOk, StateOut, ZoneUpdatePayload, ZonesOk,
)
from services import scenarios

login_router = APIRouter()
router = APIRouter(dependencies=[Depends(require_admin)])
_OPTS = {"response_model_exclude_unset": True}


@login_router.post(
    "/api/admin/login", response_model=LoginResponse, tags=["Autentificare"], summary="Login cu PIN",
    dependencies=[Depends(rate_limit("login"))],
)
def login(body: LoginRequest, request: Request) -> LoginResponse:
    """Întoarce un token HMAC (expiră în 12 h). Cu `ADMIN_PIN` gol, serverul e în mod demo deschis."""
    s = request.app.state.settings
    if not s.admin_auth_enabled:
        return LoginResponse(token="", role=body.role, expires_in=0, auth_required=False)
    if not check_pin(s.admin_pin, body.pin):
        raise HTTPException(status_code=401, detail="PIN greșit.", headers={"WWW-Authenticate": "Bearer"})
    ttl = s.admin_token_ttl_hours * 3600
    return LoginResponse(
        token=issue_token(request.app.state.token_secret, body.role, ttl), role=body.role,
        expires_in=ttl, auth_required=True,
    )


@router.get("/api/admin/state", response_model=StateOut, tags=["Admin"], summary="Stare completă (include incidentele private)", **_OPTS)
def admin_state(store: StateStore = Depends(get_store)):
    state = store.get_state()
    state["incidents"] = store.list_incidents(include_private=True)
    return state


@router.post("/api/admin/zones/{zone_id}", response_model=ZonesOk, tags=["Admin"], summary="Actualizează o zonă", **_OPTS)
def admin_update_zone(zone_id: str, payload: ZoneUpdatePayload, store: StateStore = Depends(get_store)):
    scenarios.update_zone(store, zone_id, payload.capacity_percent, payload.wait_time_minutes, payload.status)
    return {"ok": True, "zones": store.list_zones()}


@router.post("/api/admin/scenarios/saturate-main", response_model=StateOk, tags=["Admin"], summary="Scenariu: Main Stage saturat", **_OPTS)
def scenario_saturate_main(store: StateStore = Depends(get_store)):
    scenarios.saturate_main(store)
    return {"ok": True, "state": store.get_state()}


@router.post("/api/admin/scenarios/weather-alert", response_model=StateOk, tags=["Admin"], summary="Scenariu: alertă meteo", **_OPTS)
def scenario_weather_alert(store: StateStore = Depends(get_store)):
    scenarios.weather_alert(store)
    return {"ok": True, "state": store.get_state()}


@router.post("/api/admin/scenarios/headliner-delay", response_model=StateOk, tags=["Admin"], summary="Scenariu: întârziere headliner", **_OPTS)
def scenario_headliner_delay(store: StateStore = Depends(get_store)):
    scenarios.headliner_delay(store)
    return {"ok": True, "state": store.get_state()}


@router.post("/api/admin/incidents", response_model=IncidentOk, tags=["Admin"], summary="Publică un incident", **_OPTS)
def admin_add_incident(payload: IncidentCreatePayload, store: StateStore = Depends(get_store)):
    inc = store.add_incident({
        "id": payload.id or scenarios.new_incident_id(),
        "type": payload.type,
        "severity": payload.severity,
        "title": payload.title,
        "description": payload.description,
        "affected_zone_id": payload.affected_zone_id,
        "timestamp": payload.timestamp or now_iso(),
        "resolved": False,
    })
    return {"ok": True, "incident": inc}


@router.post("/api/admin/simulator/tick", response_model=ZonesOk, tags=["Admin"], summary="Tick de simulare (ocupare)", **_OPTS)
def admin_simulator_tick(payload: SimulatorTickPayload, store: StateStore = Depends(get_store)):
    scenarios.simulator_tick(store, payload.zones)
    return {"ok": True, "zones": store.list_zones()}


@router.post("/api/admin/reset", response_model=StateOk, tags=["Admin"], summary="Resetează la datele seed", **_OPTS)
def admin_reset(store: StateStore = Depends(get_store)):
    store.reset()
    return {"ok": True, "state": store.get_state()}
