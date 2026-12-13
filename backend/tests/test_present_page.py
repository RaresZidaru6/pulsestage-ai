"""Ruta `/present`: servește bundle-ul construit (Frontend/dist/present.html) sau un mesaj clar dacă lipsește."""
from fastapi.testclient import TestClient

from app import factory
from app.factory import create_app
from app.store import MemoryStore
from tests.conftest import make_settings


def _client():
    return TestClient(create_app(make_settings(rate_limit_enabled=False), store=MemoryStore()))


def test_present_fara_build_raspunde_cu_instructiuni(tmp_path, monkeypatch):
    monkeypatch.setattr(factory, "FRONTEND_DIST", tmp_path)
    r = _client().get("/present")
    assert r.status_code == 503
    assert "npm.cmd run build" in r.text


def test_present_serveste_pagina_construita(tmp_path, monkeypatch):
    (tmp_path / "present.html").write_text("<!doctype html><title>PulseStage Prezentare</title>", encoding="utf-8")
    monkeypatch.setattr(factory, "FRONTEND_DIST", tmp_path)
    r = _client().get("/present")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/html")
    assert "PulseStage Prezentare" in r.text
