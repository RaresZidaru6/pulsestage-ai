"""Fabrica aplicației FastAPI."""
from __future__ import annotations

import logging
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.errors import install_error_handlers
from app.logging import setup_logging
from app.ratelimit import RateLimiter
from app.stream_bus import StreamBus
from app.settings import BASE_DIR, DEFAULT_CORS_REGEX, Settings
from app.store import MemoryStore, StateStore
from routers import admin, public, staff, stream
from services.llm import LlmService

TAGS = [
    {"name": "Public", "description": "Date pentru participanți: stare, zone, program, incidente publice, chat."},
    {"name": "Sistem", "description": "Verificări de sănătate și disponibilitate."},
    {"name": "Autentificare", "description": "Login cu PIN pentru organizator/staff (token HMAC, 12 h)."},
    {"name": "Admin", "description": "Acțiuni de organizator. Cer `Authorization: Bearer` când `ADMIN_PIN` e setat."},
    {"name": "Staff", "description": "Interfața de staff (cere token)."},
]


def build_store(settings: Settings) -> StateStore:
    """Singurul loc unde se alege implementarea de stare (în Valul 2 se adaugă `sqlite`)."""
    if settings.storage == "memory":
        return MemoryStore()
    raise ValueError(f"STORAGE={settings.storage!r} nu este disponibil încă în această versiune.")


def create_app(settings: Settings | None = None, store: StateStore | None = None, llm: LlmService | None = None) -> FastAPI:
    settings = settings or Settings()
    log = setup_logging()
    store = store or build_store(settings)

    bus = StreamBus(store)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        await bus.start()
        try:
            yield
        finally:
            await bus.stop()

    app = FastAPI(
        lifespan=lifespan,
        title="PulseStage AI Backend",
        description="API pentru aplicația participantului, panoul organizatorului și interfața de staff.",
        openapi_tags=TAGS,
    )
    app.state.settings = settings
    app.state.store = store
    app.state.bus = bus
    app.state.limiter = RateLimiter()
    app.state.token_secret = settings.admin_token_secret or secrets.token_hex(32)
    app.state.llm = llm or LlmService(
        store, api_key=settings.gemini_api_key, model=settings.gemini_model, timeout=settings.llm_timeout_seconds
    )

    origins = settings.cors_origin_list
    cors_kwargs: dict = {"allow_origins": ["*"]} if "*" in origins else (
        {"allow_origins": origins} if origins else {"allow_origin_regex": DEFAULT_CORS_REGEX}
    )
    app.add_middleware(
        CORSMiddleware, allow_credentials=False, allow_methods=["*"], allow_headers=["*"],
        expose_headers=["X-Request-ID", "Retry-After"], **cors_kwargs,
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        request.state.request_id = rid[:64]
        start = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        log.info("request", extra={
            "request_id": request.state.request_id, "method": request.method, "path": request.url.path,
            "status": response.status_code, "ms": round((time.perf_counter() - start) * 1000, 1),
        })
        return response

    install_error_handlers(app)

    app.include_router(public.router)
    app.include_router(admin.login_router)
    app.include_router(admin.router)
    app.include_router(stream.router)
    app.include_router(staff.router, prefix="/api/staff", tags=["Staff"])

    vendor = Path(BASE_DIR) / "vendor"
    if vendor.exists():
        app.mount("/vendor", StaticFiles(directory=vendor), name="vendor")

    @app.get("/admin", include_in_schema=False)
    def admin_panel() -> FileResponse:
        return FileResponse(Path(BASE_DIR) / "admin_panel.html")

    return app
