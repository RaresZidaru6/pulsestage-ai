"""Web Push (VAPID) pentru anunțurile publice aprobate de un om.

Reguli:
- trimitere DOAR pentru anunțuri publice (`private` lipsă sau False) și DOAR după aprobare (hook în `services/ops/engine.decide`);
- niciodată pentru evenimente private (ajutor, triaj, staff);
- expedierea e în fundal (nu blochează aprobarea) și e abstractizată prin `PushSender` (teste cu sender fals);
- cheile VAPID se generează local, o singură dată, în `backend/var/` (gitignored), fără serviciu extern.
"""
from __future__ import annotations

import base64
import json
import logging
import threading
from collections.abc import Callable
from pathlib import Path
from typing import Any, Protocol

from app.settings import BACKEND_DIR, Settings
from app.store import StateStore

log = logging.getLogger("pulsestage")

VAR_DIR = BACKEND_DIR / "var"
VAPID_KEY_FILE = VAR_DIR / "vapid_private.pem"
VAPID_CLAIMS = {"sub": "https://pulsestage.local"}  # identificator tehnic, fără date personale
TITLE_MAX = 80
BODY_MAX = 160


class PushSender(Protocol):
    def send(self, subscription: dict[str, Any], payload: str) -> int:
        """Trimite `payload` (JSON). Întoarce codul HTTP al serviciului push (0 = eroare de rețea)."""
        ...


class WebPushSender:
    """Expediere reală cu `pywebpush` (import leneș: testele nu ating rețeaua)."""

    def __init__(self, private_key_file: Path = VAPID_KEY_FILE, claims: dict[str, str] | None = None) -> None:
        self.private_key_file = private_key_file
        self.claims = dict(claims or VAPID_CLAIMS)

    def send(self, subscription: dict[str, Any], payload: str) -> int:
        from pywebpush import WebPushException, webpush  # noqa: PLC0415

        info = {"endpoint": subscription["endpoint"],
                "keys": {"p256dh": subscription["p256dh"], "auth": subscription["auth"]}}
        try:
            webpush(subscription_info=info, data=payload, vapid_private_key=str(self.private_key_file),
                    vapid_claims=dict(self.claims), ttl=3600, timeout=10)
            return 201
        except WebPushException as exc:
            resp = getattr(exc, "response", None)
            return int(resp.status_code) if resp is not None else 0


# ---------- chei VAPID ----------
def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def ensure_vapid_key(key_file: Path = VAPID_KEY_FILE) -> str:
    """Creează cheia privată PEM dacă lipsește și întoarce cheia publică (base64url, necomprimată)."""
    from cryptography.hazmat.primitives import serialization  # noqa: PLC0415
    from cryptography.hazmat.primitives.asymmetric import ec  # noqa: PLC0415

    if key_file.exists():
        private = serialization.load_pem_private_key(key_file.read_bytes(), password=None)
    else:
        private = ec.generate_private_key(ec.SECP256R1())
        key_file.parent.mkdir(parents=True, exist_ok=True)
        key_file.write_bytes(private.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    point = private.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return _b64url(point)


def vapid_public_key(key_file: Path = VAPID_KEY_FILE) -> str:
    return ensure_vapid_key(key_file)


# ---------- validare și payload ----------
def validate_endpoint(endpoint: str) -> str:
    """Doar HTTPS (cerință a browserelor); întoarce endpoint-ul curățat sau aruncă ValueError."""
    ep = (endpoint or "").strip()
    if not ep.startswith("https://") or len(ep) > 2048 or any(c.isspace() for c in ep):
        raise ValueError("Endpoint-ul de notificări trebuie să fie un URL HTTPS valid.")
    return ep


def build_payload(title: str, body: str) -> str:
    """Payload JSON minimal; limitat în lungime, fără date din afara anunțului public."""
    return json.dumps({"title": str(title)[:TITLE_MAX], "body": str(body)[:BODY_MAX], "url": "/"}, ensure_ascii=False)


# ---------- serviciu ----------
def _dispatch(fn: Callable[[], None]) -> None:
    """Rulează expedierea în fundal (aprobarea nu așteaptă rețeaua). Înlocuibil în teste."""
    threading.Thread(target=fn, daemon=True, name="push-dispatch").start()


class PushService:
    def __init__(self, store: StateStore, sender: PushSender) -> None:
        self.store = store
        self.sender = sender

    def subscribe(self, endpoint: str, p256dh: str, auth: str) -> None:
        self.store.upsert_push_subscription({"endpoint": validate_endpoint(endpoint), "p256dh": p256dh, "auth": auth})

    def unsubscribe(self, endpoint: str) -> bool:
        return self.store.delete_push_subscription((endpoint or "").strip())

    def notify_public_announcement(self, incident: dict[str, Any], *, background: bool = True) -> int:
        """Trimite notificarea unui anunț PUBLIC aprobat. Întoarce numărul de abonați vizați.

        Garanție: un incident privat (sau fără `private` explicit False) nu produce nicio trimitere.
        """
        if incident.get("private") is not False:
            return 0
        payload = build_payload(incident.get("title") or "Anunț PulseStage", incident.get("description") or "")
        subs = self.store.list_push_subscriptions()
        if not subs:
            return 0
        if background:
            _dispatch(lambda: self._deliver(subs, payload))
        else:
            self._deliver(subs, payload)
        return len(subs)

    def _deliver(self, subs: list[dict[str, Any]], payload: str) -> None:
        for sub in subs:
            try:
                code = self.sender.send(sub, payload)
            except Exception:  # noqa: BLE001 - o eroare de expediere nu oprește celelalte trimiteri
                log.warning("push: expediere eșuată", extra={"request_id": "push"})
                continue
            if code in (404, 410):  # abonament expirat la serviciul push: îl ștergem
                self.store.delete_push_subscription(sub["endpoint"])
        log.info("push: anunț expediat", extra={"request_id": "push"})


def _default_sender() -> PushSender:
    return WebPushSender(VAPID_KEY_FILE)


def notify_approved_announcement(store: StateStore, incident: dict[str, Any]) -> None:
    """Punctul apelat din fluxul de aprobare (services/ops). No-op dacă PUSH_ENABLED e false."""
    if not Settings().push_enabled:
        return
    PushService(store, _default_sender()).notify_public_announcement(incident)
