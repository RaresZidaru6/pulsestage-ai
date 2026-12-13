"""Rute pentru grupuri (`/api/groups*`): cod de 6 caractere, membri anonimi, punct de întâlnire."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Request

from app.ratelimit import rate_limit
from app.store import StateStore
from routers.public import get_store, ops_http
from schemas.groups import GroupCreatedOut, GroupOut, MemberIn
from services import groups as svc
from services.ops.engine import OpsError

router = APIRouter(prefix="/api/groups", tags=["Public"])
CodePath = Annotated[str, Path(min_length=6, max_length=12, description="Codul grupului (6 caractere).")]


def extra_limit(name: str, per_minute: int):
    """Limită pentru rutele noi: înregistrată în limiter (LIMITS din app/ratelimit.py nu o cunoaște)."""

    def dependency(request: Request) -> None:
        request.app.state.limiter.limits.setdefault(name, per_minute)
        rate_limit(name)(request)

    return dependency


@router.post(
    "", response_model=GroupCreatedOut, status_code=201, summary="Creează un grup cu cod de 6 caractere",
    dependencies=[Depends(extra_limit("groups", 30))],
)
def create_group(store: StateStore = Depends(get_store)) -> dict:
    """Codul nu conține 0, O, 1, I, L. Grupul expiră după 12 h. Nu se cer nume sau date personale."""
    return svc.create_group(store)


@router.post(
    "/{code}/members", response_model=GroupOut, summary="Adaugă sau mută un membru (client_id anonim + zonă)",
    dependencies=[Depends(extra_limit("groups", 30))],
)
def join_group(code: CodePath, payload: MemberIn, store: StateStore = Depends(get_store)) -> dict:
    """Maximum 12 membri. Reapelarea cu același `client_id` doar schimbă zona."""
    try:
        return svc.join_group(store, code, payload.client_id, payload.zone_id)
    except OpsError as exc:
        raise ops_http(exc) from exc


@router.get("/{code}", response_model=GroupOut, summary="Zonele grupului și punctul de întâlnire propus")
def get_group(code: CodePath, store: StateStore = Depends(get_store)) -> dict:
    """Doar zone și număr de membri, fără identificatori de client."""
    try:
        return svc.group_view(store, code)
    except OpsError as exc:
        raise ops_http(exc) from exc
