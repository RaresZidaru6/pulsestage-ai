"""Ruta `/staff`: servește bundle-ul construit (Frontend/dist/staff.html) sau un mesaj clar dacă lipsește."""
from fastapi.testclient import TestClient

from app.factory import create_app
from app.store import MemoryStore
from routers import staff as staff_router
from tests.conftest import make_settings


def _client():
    return TestClient(create_app(make_settings(rate_limit_enabled=False), store=MemoryStore()))


def test_staff_fara_build_raspunde_cu_instructiuni(tmp_path, monkeypatch):
    monkeypatch.setattr(staff_router, "STAFF_PAGE", tmp_path / "lipseste.html")
    r = _client().get("/staff")
    assert r.status_code == 503
    assert "npm.cmd run build" in r.text


def test_staff_serveste_pagina_construita(tmp_path, monkeypatch):
    page = tmp_path / "staff.html"
    page.write_text("<!doctype html><title>PulseStage Staff</title>", encoding="utf-8")
    monkeypatch.setattr(staff_router, "STAFF_PAGE", page)
    r = _client().get("/staff")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/html")
    assert "PulseStage Staff" in r.text
