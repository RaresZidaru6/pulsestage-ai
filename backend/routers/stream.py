"""Fluxuri SSE: `/api/stream` (public) și `/api/admin/stream` (admin)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse

from app.security import verify_token
from app.stream_bus import parse_last_event_id

router = APIRouter()

SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"}
_EXAMPLE = (
    'id: evt_000123\nevent: incident.published\n'
    'data: {"id": "evt_000123", "type": "incident.published", "audience": "public", '
    '"at": "2026-06-01T20:00:00+00:00", "data": {}}\n\n'
)
_RESPONSES = {200: {"description": "Flux `text/event-stream` (StreamEvent)", "content": {"text/event-stream": {"example": _EXAMPLE}}}}


def _unauthorized(message: str) -> HTTPException:
    return HTTPException(status_code=401, detail=message, headers={"WWW-Authenticate": "Bearer"})


def _require_admin_stream(request: Request, token: str | None) -> None:
    """Ca `require_admin`, dar acceptă și `?token=` (EventSource nu poate trimite antete)."""
    if not request.app.state.settings.admin_auth_enabled:
        return
    given = token
    scheme, _, bearer = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer" and bearer:
        given = bearer.strip()
    if not given:
        raise _unauthorized("Autentificare necesară.")
    data = verify_token(request.app.state.token_secret, given)
    if not data:
        raise _unauthorized("Token invalid sau expirat.")
    if data.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Rol insuficient.")


def _response(request: Request, audience: str) -> StreamingResponse:
    last = parse_last_event_id(request.headers.get("last-event-id") or request.query_params.get("last_event_id"))
    return StreamingResponse(
        request.app.state.bus.subscribe(audience, last), media_type="text/event-stream", headers=SSE_HEADERS
    )


@router.get("/api/stream", tags=["Public"], summary="Flux SSE public", responses=_RESPONSES)
async def public_stream(request: Request) -> StreamingResponse:
    """Evenimente cu audience `public`. Heartbeat la 15 s, reluare cu `Last-Event-ID`."""
    return _response(request, "public")


@router.get("/api/admin/stream", tags=["Admin"], summary="Flux SSE admin", responses=_RESPONSES)
async def admin_stream(request: Request, token: str | None = None) -> StreamingResponse:
    """Toate evenimentele (și cele private). Cere token admin când `ADMIN_PIN` e setat (antet sau `?token=`)."""
    _require_admin_stream(request, token)
    return _response(request, "admin")
