"""Rute de admin: cer token când ADMIN_PIN e setat."""
from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse

from app.ratelimit import rate_limit
from app.security import check_pin, issue_token, require_admin
from app.store import StateStore, now_iso
from db.export import build_export
from routers.public import get_store, ops_http, public_state
from schemas.models import (
    DecisionLog, IncidentCreatePayload, IncidentOk, LoginRequest, LoginResponse, Recommendation, SimulatorTickPayload,
    StateOk, StateOut, ZoneUpdatePayload, ZonesOk,
)
from schemas.ops import (
    ClockOut, ClockPayload, DecisionOut, DecidePayload, EvaluateOut, HelpListOut, MedicalScenarioOut,
    MedicalScenarioPayload, OpsOut, SimulateOut, SimulatePayload, SummaryOut, TriageOut, TriagePayload,
)
from services import scenarios
from services.ops import engine, reports, simulate, triage
from services.ops.autoclock import AutoClock
from services.ops.engine import OpsError
from services.ops.publicops import public_route as _public_route  # noqa: F401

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
    state = public_state(store)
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
    inc = scenarios.publish_incident(store, {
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
    store.append_event("state.reset", "public", {"at": now_iso()})
    return {"ok": True, "state": store.get_state()}


@router.get("/api/admin/export", tags=["Admin"], summary="Export agregat (fără planuri individuale și fără cereri de ajutor)")
def admin_export(store: StateStore = Depends(get_store)) -> dict:
    return build_export(store)


# ---------------------------------------------------------------- motor operațional
def _compose(request: Request):
    return request.app.state.llm.compose


def _clock_out(request: Request, store: StateStore, new_recs: int = 0) -> dict:
    ac: AutoClock | None = getattr(request.app.state, "auto_clock", None)
    return {"ok": True, **engine.clock_info(store), "new_recommendations": new_recs, "auto": bool(ac and ac.running)}


@router.get("/api/admin/clock", response_model=ClockOut, tags=["Admin"], summary="Ceasul festivalului", **_OPTS)
def get_clock(request: Request, store: StateStore = Depends(get_store)):
    return _clock_out(request, store)


@router.post("/api/admin/clock", response_model=ClockOut, tags=["Admin"], summary="Avansează/setează ceasul festivalului", **_OPTS)
def post_clock(payload: ClockPayload, request: Request, store: StateStore = Depends(get_store)):
    """`advance_min` rulează simularea în pași de 5 min (deterministă după seed); `set_clock` mută ceasul fără simulare;
    `auto` pornește/oprește avansarea automată."""
    new = 0
    with engine.OPS_LOCK:
        if payload.seed is not None:
            engine.set_seed(store, payload.seed)
        if payload.set_clock:
            h, m = payload.set_clock.split(":")
            engine.set_clock(store, int(h) * 60 + int(m))
        if payload.advance_min:
            new = engine.advance(store, payload.advance_min, payload.evaluate, _compose(request))["new_recommendations"]
    if payload.auto is not None:
        ac = getattr(request.app.state, "auto_clock", None) or AutoClock(store, _compose(request))
        request.app.state.auto_clock = ac
        ac.start(payload.interval_seconds, payload.step_min) if payload.auto else ac.stop()
    return _clock_out(request, store, new)


@router.get("/api/admin/ops", response_model=OpsOut, tags=["Admin"], summary="Situația operațională: prognoză, recomandări, calibrare", **_OPTS)
def get_ops(store: StateStore = Depends(get_store)):
    return reports.ops_overview(store)


@router.post("/api/admin/evaluate", response_model=EvaluateOut, tags=["Admin"], summary="Rulează regulile și generează recomandări (deduplicate)", **_OPTS)
def evaluate(request: Request, store: StateStore = Depends(get_store)):
    created = engine.evaluate(store, _compose(request))
    return {"ok": True, "created": created, "pending": engine.pending_sorted(store)}


@router.get("/api/admin/recommendations", response_model=list[Recommendation], tags=["Admin"], summary="Recomandări", **_OPTS)
def list_recommendations(status: Literal["pending", "approved", "rejected"] | None = None, store: StateStore = Depends(get_store)):
    return engine.pending_sorted(store) if status == "pending" else store.list_recommendations(status)


def _decide(rec_id: str, decision: str, payload: DecidePayload, store: StateStore) -> dict:
    try:
        dec = engine.decide(store, rec_id, decision, payload.by, payload.note, payload.announcement)
    except OpsError as exc:
        raise ops_http(exc)
    rec = next((r for r in store.list_recommendations() if r["id"] == rec_id), None)
    return {"ok": True, "decision": dec, "recommendation": rec}


@router.post("/api/admin/recommendations/{rec_id}/approve", response_model=DecisionOut, tags=["Admin"], summary="Aprobă o recomandare", **_OPTS)
def approve(rec_id: str, payload: DecidePayload | None = None, store: StateStore = Depends(get_store)):
    """Aplică efectul, publică notificarea (editabilă) și scrie în Decision Log. A doua aprobare întoarce 409."""
    return _decide(rec_id, "approved", payload or DecidePayload(), store)


@router.post("/api/admin/recommendations/{rec_id}/reject", response_model=DecisionOut, tags=["Admin"], summary="Respinge o recomandare", **_OPTS)
def reject(rec_id: str, payload: DecidePayload | None = None, store: StateStore = Depends(get_store)):
    return _decide(rec_id, "rejected", payload or DecidePayload(), store)


@router.get("/api/admin/decisions", response_model=list[DecisionLog], tags=["Admin"], summary="Decision Log (append-only)", **_OPTS)
def decisions(store: StateStore = Depends(get_store)):
    return engine.decisions_with_effects(store)


@router.post("/api/admin/triage", response_model=TriageOut, tags=["Admin"], summary="Triaj din text liber (incident privat, cu deduplicare 10 min)", **_OPTS)
def post_triage(payload: TriagePayload, store: StateStore = Depends(get_store)):
    try:
        res = triage.create_triage(store, payload.text, payload.reporter, payload.zone_id)
    except OpsError as exc:
        raise ops_http(exc)
    return {"ok": True, **res}


@router.get("/api/admin/help", response_model=HelpListOut, tags=["Admin"], summary="Cereri de ajutor (private)", **_OPTS)
def list_help(store: StateStore = Depends(get_store)):
    return {"items": store.list_help_requests()}


@router.post("/api/admin/scenarios/medical-incident", response_model=MedicalScenarioOut, tags=["Admin"], summary="Scenariu: incident medical (dispecerat crowd-aware)", **_OPTS)
def scenario_medical(payload: MedicalScenarioPayload | None = None, store: StateStore = Depends(get_store)):
    try:
        res = triage.medical_scenario(store, (payload or MedicalScenarioPayload()).zone_id)
    except OpsError as exc:
        raise ops_http(exc)
    return res


@router.get("/api/admin/route", tags=["Admin"], summary="Rută de dispecerat (poate folosi coridorul de urgență, ocolește zonele critice)")
def admin_route(to: str = Query(max_length=64), store: StateStore = Depends(get_store)) -> dict:
    d = triage.dispatch_for(store, to)
    if d is None:
        raise HTTPException(status_code=404, detail="Nu s-a putut calcula ruta.")
    return d


@router.post("/api/admin/simulate", response_model=SimulateOut, tags=["Admin"], summary="Simulare deterministă fără vs cu PulseStage", **_OPTS)
def post_simulate(payload: SimulatePayload, store: StateStore = Depends(get_store)):
    zones, lineup = store.list_zones(), store.list_lineup()
    start = engine.get_clock_min(store)
    if payload.start == "saturated":
        zones = simulate.saturated_start(zones)
    if payload.penetrations is not None:  # „efect vs penetrare”: nu scrie ultima simulare
        return simulate.penetration_sweep(zones, lineup, payload.seed, start, payload.duration_min, payload.penetrations,
                                          compliance=payload.compliance,
                                          explorer_compliance_uplift=payload.explorer_compliance_uplift)
    result = simulate.compare(zones, lineup, payload.seed, start, payload.duration_min, payload.include_timeline,
                              penetration=payload.penetration, compliance=payload.compliance,
                              explorer_compliance_uplift=payload.explorer_compliance_uplift)
    store.set_meta("_ops.last_sim", json.dumps(result, ensure_ascii=False))
    return result


@router.get("/api/admin/summary", response_model=SummaryOut, tags=["Admin"], summary="Rezumat de tură (redactat de LLM dacă e disponibil, altfel șablon)", **_OPTS)
def shift_summary(request: Request, store: StateStore = Depends(get_store)):
    return reports.shift_summary(store, _compose(request))


@router.get("/api/admin/report", tags=["Admin"], summary="Raport post-eveniment (JSON sau Markdown)", responses={200: {"content": {"text/markdown": {}}}})
def report(format: Literal["json", "md"] = "json", store: StateStore = Depends(get_store)):
    r = reports.build_report(store)
    if format == "md":
        return PlainTextResponse(reports.to_markdown(r), media_type="text/markdown; charset=utf-8",
                                 headers={"Content-Disposition": 'attachment; filename="raport-pulsestage.md"'})
    return r
