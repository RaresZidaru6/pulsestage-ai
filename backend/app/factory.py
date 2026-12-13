"""Fabrica aplicației FastAPI."""
from __future__ import annotations

import logging
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles

from app.errors import install_error_handlers
from app.logging import setup_logging
from app.ratelimit import RateLimiter
from app.stream_bus import StreamBus
from app.settings import BASE_DIR, DEFAULT_CORS_REGEX, Settings
from app.store import MemoryStore, StateStore
from db.store import SqliteStore
from routers import admin, groups, public, push, queue, staff, stream
from services.llm import LlmService

FRONTEND_DIST = Path(BASE_DIR) / "Frontend" / "dist"
LEGACY_ADMIN_PAGE = Path(BASE_DIR) / "admin_panel.html"

TAGS = [
    {"name": "Public", "description": "Date pentru participanți: stare, zone, program, incidente publice, chat."},
    {"name": "Sistem", "description": "Verificări de sănătate și disponibilitate."},
    {"name": "Autentificare", "description": "Login cu PIN pentru organizator/staff (token HMAC, 12 h)."},
    {"name": "Admin", "description": "Acțiuni de organizator. Cer `Authorization: Bearer` când `ADMIN_PIN` e setat."},
    {"name": "Staff", "description": "Interfața de staff (cere token)."},
]


def build_store(settings: Settings) -> StateStore:
    """Singurul loc unde se alege implementarea de stare: `sqlite` (implicit) sau `memory` (fallback)."""
    if settings.storage == "sqlite":
        return SqliteStore(settings.pulsestage_db or None)
    if settings.storage == "memory":
        return MemoryStore()
    raise ValueError(f"STORAGE={settings.storage!r} nu este cunoscut.")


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
    app.include_router(groups.router)
    app.include_router(queue.router)
    app.include_router(push.router)
    app.include_router(staff.router, prefix="/api/staff", tags=["Staff"])
    app.include_router(staff.page_router)

    # Bundle-ul Vite al interfeței de staff (Frontend/dist/staff.html) referă /assets/*.
    dist_assets = Path(BASE_DIR) / "Frontend" / "dist" / "assets"
    if dist_assets.exists():
        app.mount("/assets", StaticFiles(directory=dist_assets), name="assets")

    vendor = Path(BASE_DIR) / "vendor"
    if vendor.exists():
        app.mount("/vendor", StaticFiles(directory=vendor), name="vendor")

    @app.get("/admin", include_in_schema=False)
    def admin_panel() -> Response:
        """Noul dashboard (build-ul Vite) dacă există, altfel panoul legacy."""
        built = FRONTEND_DIST / "admin.html"
        if built.is_file():
            html = built.read_text(encoding="utf-8")
            # Build-ul folosește base „/”; pe /admin fișierele vin de la /admin/assets/*.
            html = html.replace('"/assets/', '"/admin/assets/').replace("'/assets/", "'/admin/assets/")
            return HTMLResponse(html)
        return FileResponse(LEGACY_ADMIN_PAGE)

    @app.get("/admin/legacy", include_in_schema=False)
    def admin_legacy() -> FileResponse:
        """Panoul vechi, păstrat mereu ca rezervă."""
        return FileResponse(LEGACY_ADMIN_PAGE)

    @app.get("/present", include_in_schema=False)
    def present_page() -> Response:
        """Ecranul de prezentare (QR, stare live, ultima decizie); bundle-ul Vite sau un mesaj clar dacă lipsește."""
        page = FRONTEND_DIST / "present.html"
        if page.is_file():
            return FileResponse(page)
        return PlainTextResponse(
            "Ecranul de prezentare nu este construit. Rulează în PowerShell: cd Frontend; npm.cmd run build",
            status_code=503,
        )

    @app.get("/admin/assets/{asset_path:path}", include_in_schema=False)
    def admin_asset(asset_path: str) -> FileResponse:
        root = (FRONTEND_DIST / "assets").resolve()
        target = (root / asset_path).resolve()
        if not target.is_file() or not target.is_relative_to(root):
            raise HTTPException(status_code=404, detail="Fișier inexistent.")
        return FileResponse(target)

    return app
