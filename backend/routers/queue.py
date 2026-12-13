"""Rute pentru coada virtuală (`/api/queue*`). Ruta de staff `advance` e în `routers/staff.py`."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.store import StateStore
from routers.groups import extra_limit
from routers.public import get_store, ops_http
from schemas.queue import TicketOut, TicketStatusOut
from services import queue as svc
from services.ops.engine import OpsError

router = APIRouter(prefix="/api/queue", tags=["Public"])


@router.post(
    "/{zone_id}/tickets", response_model=TicketOut, status_code=201,
    summary="Ia un bon la coada din zona de mâncare", dependencies=[Depends(extra_limit("queue", 20))],
)
def issue_ticket(zone_id: Annotated[str, Path(min_length=1, max_length=64)], store: StateStore = Depends(get_store)) -> dict:
    """Bon anonim: număr și token secret. Doar zonele de tip `food`. Tokenul nu se trimite în evenimente."""
    try:
        return svc.issue_ticket(store, zone_id)
    except OpsError as exc:
        raise ops_http(exc) from exc


@router.get("/tickets/{token}", response_model=TicketStatusOut, summary="Poziția și ETA-ul bonului (cu interval)")
def ticket_status(token: Annotated[str, Path(min_length=16, max_length=64)], store: StateStore = Depends(get_store)) -> dict:
    try:
        return svc.ticket_status(store, token)
    except OpsError as exc:
        raise ops_http(exc) from exc
