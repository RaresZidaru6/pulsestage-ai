"""Login cu PIN, token semnat HMAC și dependențe de autorizare."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time

from fastapi import HTTPException, Request


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def issue_token(secret: str, role: str, ttl_seconds: int, now: float | None = None) -> str:
    payload = _b64(json.dumps({"role": role, "exp": int((now or time.time()) + ttl_seconds)}).encode())
    sig = _b64(hmac.new(secret.encode(), payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{sig}"


def verify_token(secret: str, token: str, now: float | None = None) -> dict | None:
    try:
        payload, sig = token.split(".", 1)
        expected = _b64(hmac.new(secret.encode(), payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(_unb64(payload))
        if int(data["exp"]) < (now or time.time()):
            return None
        return data
    except Exception:
        return None


def check_pin(expected: str, given: str) -> bool:
    return hmac.compare_digest(expected.strip().encode(), (given or "").strip().encode())


def _unauthorized(message: str) -> HTTPException:
    return HTTPException(status_code=401, detail=message, headers={"WWW-Authenticate": "Bearer"})


def _authorize(request: Request, allowed_roles: set[str]) -> None:
    settings = request.app.state.settings
    if not settings.admin_auth_enabled:
        return  # mod demo deschis
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise _unauthorized("Autentificare necesară.")
    data = verify_token(request.app.state.token_secret, token.strip())
    if not data:
        raise _unauthorized("Token invalid sau expirat.")
    if data.get("role") not in allowed_roles:
        raise HTTPException(status_code=403, detail="Rol insuficient.")


def require_admin(request: Request) -> None:
    _authorize(request, {"admin"})


def require_staff(request: Request) -> None:
    """Rutele de staff acceptă și tokenul de admin."""
    _authorize(request, {"staff", "admin"})
