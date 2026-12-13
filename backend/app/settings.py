"""Configurare din variabile de mediu / fișier .env (pydantic-settings)."""
from __future__ import annotations

import secrets
from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
BASE_DIR = BACKEND_DIR.parent

# Origini locale + IP-uri private din LAN (telefoane în aceeași rețea Wi-Fi).
DEFAULT_CORS_REGEX = (
    r"^https?://(localhost|127\.0\.0\.1|\[::1\]|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}"
    r"|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})(:\d+)?$"
)


SECRET_FILE = BACKEND_DIR / "var" / "secret.key"


def load_or_create_secret(path: Path = SECRET_FILE) -> str:
    """Secretul HMAC stabil între reporniri: citit din `backend/var/secret.key` sau generat o dată și salvat."""
    try:
        if path.exists():
            value = path.read_text(encoding="utf-8").strip()
            if value:
                return value
        path.parent.mkdir(parents=True, exist_ok=True)
        value = secrets.token_hex(32)
        path.write_text(value, encoding="utf-8")
        return value
    except OSError:
        return secrets.token_hex(32)  # disc doar-citire: secret efemer


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(BASE_DIR / ".env"), str(BACKEND_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    admin_pin: str = ""  # gol = mod demo deschis (fără autentificare)
    admin_token_secret: str = ""  # gol = generat o dată și salvat în backend/var/secret.key
    admin_token_ttl_hours: int = 12
    storage: Literal["memory", "sqlite"] = "sqlite"  # memory = fallback (feature flag)
    pulsestage_db: str = ""  # gol = backend/var/pulsestage.db (sau PULSESTAGE_DB)
    cors_origins: str = ""  # listă separată prin virgulă; gol = localhost + LAN; "*" = oricare
    retention_hours: int = 24
    llm_timeout_seconds: float = 12.0
    rate_limit_enabled: bool = True
    push_enabled: bool = False  # Web Push (VAPID) pentru anunțuri publice aprobate; implicit oprit

    @model_validator(mode="after")
    def _stable_secret(self) -> "Settings":
        if not self.admin_token_secret.strip():
            self.admin_token_secret = load_or_create_secret()
        return self

    @property
    def admin_auth_enabled(self) -> bool:
        return bool(self.admin_pin.strip())

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]
