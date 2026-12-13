"""Scheme Pydantic pentru Web Push (abonamente anonime). Doar adăugiri; nu conțin identificatori personali."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

_ENDPOINT_EXAMPLE = "https://fcm.googleapis.com/fcm/send/abc123-exemplu"
_P256DH_EXAMPLE = "BNcRdreALRFXTkOOUHK5NxBf3IWWbsGrYGUhfpY0Ud3kRy1cR8l7s2y4v9m2c3o1x0z6q5w4e3r2t1y0u9i8o7p6"
_AUTH_EXAMPLE = "tBHItJI5svbpez7KI4CCXg"


class PushKeys(BaseModel):
    p256dh: str = Field(min_length=20, max_length=200, description="Cheia publică a abonatului (base64url).")
    auth: str = Field(min_length=8, max_length=100, description="Secretul de autentificare al abonatului (base64url).")


class PushSubscriptionIn(BaseModel):
    endpoint: str = Field(max_length=2048, description="URL HTTPS al serviciului push (fără date personale).")
    keys: PushKeys

    model_config = ConfigDict(json_schema_extra={"examples": [
        {"endpoint": _ENDPOINT_EXAMPLE, "keys": {"p256dh": _P256DH_EXAMPLE, "auth": _AUTH_EXAMPLE}}]})


class PushKeyOut(BaseModel):
    public_key: str = Field(description="Cheia publică VAPID (base64url, necomprimată), pentru `pushManager.subscribe`.")

    model_config = ConfigDict(json_schema_extra={"examples": [
        {"public_key": "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"}]})


class PushOk(BaseModel):
    ok: bool = True
    subscribed: bool = True


class PushUnsubscribeIn(BaseModel):
    endpoint: str = Field(max_length=2048)

    model_config = ConfigDict(json_schema_extra={"examples": [{"endpoint": _ENDPOINT_EXAMPLE}]})


class PushUnsubscribeOut(BaseModel):
    ok: bool = True
    removed: bool
