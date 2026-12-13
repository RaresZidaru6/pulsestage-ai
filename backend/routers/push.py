"""Rute Web Push (participant, anonim): cheia VAPID și abonamentele. Dezactivate dacă `PUSH_ENABLED` e false."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from schemas.push import PushKeyOut, PushOk, PushSubscriptionIn, PushUnsubscribeIn, PushUnsubscribeOut
from services import push as push_service

router = APIRouter()

_DISABLED = "Notificările push sunt dezactivate pe acest server."


def _require_enabled(request: Request) -> None:
    if not request.app.state.settings.push_enabled:
        raise HTTPException(status_code=404, detail=_DISABLED)


@router.get("/api/push/key", response_model=PushKeyOut, tags=["Public"], summary="Cheia publică VAPID (Web Push)")
def push_key(request: Request) -> PushKeyOut:
    """Cheia pentru `pushManager.subscribe`. Se generează local la prima cerere și se reutilizează."""
    _require_enabled(request)
    return PushKeyOut(public_key=push_service.vapid_public_key(push_service.VAPID_KEY_FILE))


@router.post("/api/push/subscribe", response_model=PushOk, tags=["Public"], summary="Abonare anonimă la notificări push",
             responses={400: {"description": "Endpoint invalid (doar HTTPS)."}})
def push_subscribe(payload: PushSubscriptionIn, request: Request) -> PushOk:
    """Salvează doar endpoint-ul și cheile. Nu se trimite niciun identificator personal."""
    _require_enabled(request)
    try:
        endpoint = push_service.validate_endpoint(payload.endpoint)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    request.app.state.store.upsert_push_subscription(
        {"endpoint": endpoint, "p256dh": payload.keys.p256dh, "auth": payload.keys.auth})
    return PushOk(ok=True, subscribed=True)


@router.delete("/api/push/subscribe", response_model=PushUnsubscribeOut, tags=["Public"],
               summary="Dezabonare (șterge abonamentul după endpoint)")
def push_unsubscribe(payload: PushUnsubscribeIn, request: Request) -> PushUnsubscribeOut:
    removed = request.app.state.store.delete_push_subscription(payload.endpoint.strip())
    return PushUnsubscribeOut(ok=True, removed=removed)
