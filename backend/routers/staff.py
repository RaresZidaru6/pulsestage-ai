"""Rute de staff (`/api/staff/*`): cer token cu rol staff sau admin când ADMIN_PIN e setat.

Login: `POST /api/admin/login` cu `{"pin", "role": "staff"}`. `page_router` servește `/staff` (montat în fabrică).
"""
from __future__ import annotations

from pathlib import Path

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi import Path as PathParam
from fastapi.responses import FileResponse, PlainTextResponse

from app.security import require_staff
from app.settings import BASE_DIR
from app.store import StateStore
from routers.public import get_store, ops_http
from schemas.queue import QueueAdvanceOut
from schemas.staff import AckOut, AckPayload, CountOut, CountPayload, ReportOut, ReportPayload, TaskOut
from services import queue as queue_svc
from services import staff as svc
from services.ops.engine import OpsError

_AUTH = [Depends(require_staff)]
router = APIRouter()
page_router = APIRouter()

STAFF_PAGE = Path(BASE_DIR) / "Frontend" / "dist" / "staff.html"
_NO_BUILD = (
    "Interfața de staff nu este construită. Rulează în PowerShell: cd Frontend; npm.cmd run build "
    "(sau pornește dev-serverul cu npm.cmd run dev și deschide /staff.html)."
)


@router.post("/counts", response_model=CountOut, tags=["Staff"], summary="Contor manual: +/− persoane sau estimare în %", dependencies=_AUTH)
def post_count(payload: CountPayload, store: StateStore = Depends(get_store)) -> dict:
    try:
        return svc.set_count(store, payload.zone_id, delta=payload.delta, pct=payload.pct, client_id=payload.client_id)
    except OpsError as exc:
        raise ops_http(exc) from exc


@router.post("/report", response_model=ReportOut, tags=["Staff"], summary="Raport rapid (privat, triaj); idempotent prin client_id", dependencies=_AUTH)
def post_report(payload: ReportPayload, store: StateStore = Depends(get_store)) -> dict:
    try:
        return svc.create_report(store, payload.text, payload.zone_id, payload.template, payload.client_id)
    except OpsError as exc:
        raise ops_http(exc) from exc


@router.get("/tasks", response_model=list[TaskOut], tags=["Staff"], summary="Sarcinile din deciziile aprobate", dependencies=_AUTH)
def get_tasks(
    zone_id: str | None = Query(default=None, max_length=64),
    role: str | None = Query(default=None, max_length=20),
    store: StateStore = Depends(get_store),
) -> list[dict]:
    return svc.list_tasks(store, zone_id=zone_id, role=role)


@router.post("/tasks/{task_id}/ack", response_model=AckOut, tags=["Staff"], summary="Confirmă o sarcină (intrare în Decision Log)", dependencies=_AUTH)
def ack_task(task_id: str, payload: AckPayload | None = None, store: StateStore = Depends(get_store)) -> dict:
    try:
        return svc.confirm_task(store, task_id, by=(payload.by if payload else "staff"))
    except OpsError as exc:
        raise ops_http(exc) from exc


@router.post(
    "/queue/{zone_id}/advance", response_model=QueueAdvanceOut, tags=["Staff"],
    summary="Cheamă următorul bon din coada zonei de mâncare („Următorul”)", dependencies=_AUTH,
)
def advance_queue(zone_id: Annotated[str, PathParam(min_length=1, max_length=64)], store: StateStore = Depends(get_store)) -> dict:
    """Cheamă bonul cu cel mai mic număr care așteaptă și emite `queue.called` (fără token)."""
    try:
        return queue_svc.call_next(store, zone_id)
    except OpsError as exc:
        raise ops_http(exc) from exc


@page_router.get("/staff", include_in_schema=False)
def staff_page():
    if STAFF_PAGE.exists():
        return FileResponse(STAFF_PAGE)
    return PlainTextResponse(_NO_BUILD, status_code=503)
