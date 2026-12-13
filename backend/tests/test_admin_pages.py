"""Servirea paginilor de organizator: /admin (build nou sau legacy), /admin/legacy, /admin/assets/*."""
from fastapi.testclient import TestClient

from app import factory
from app.factory import create_app
from app.store import MemoryStore
from tests.conftest import make_settings


def _client() -> TestClient:
    return TestClient(create_app(make_settings(), store=MemoryStore()))


def test_legacy_page_always_served():
    r = _client().get("/admin/legacy")
    assert r.status_code == 200
    assert "<html" in r.text.lower()


def test_admin_falls_back_to_legacy_without_build(monkeypatch, tmp_path):
    monkeypatch.setattr(factory, "FRONTEND_DIST", tmp_path / "lipsa")
    client = _client()
    assert client.get("/admin").text == client.get("/admin/legacy").text


def test_admin_serves_build_with_admin_asset_paths(monkeypatch, tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "admin-test.js").write_text("console.log('ok')", encoding="utf-8")
    (tmp_path / "admin.html").write_text(
        '<script type="module" src="/assets/admin-test.js"></script>', encoding="utf-8"
    )
    monkeypatch.setattr(factory, "FRONTEND_DIST", tmp_path)
    client = _client()

    page = client.get("/admin")
    assert page.status_code == 200
    assert 'src="/admin/assets/admin-test.js"' in page.text

    asset = client.get("/admin/assets/admin-test.js")
    assert asset.status_code == 200
    assert "console.log" in asset.text

    assert client.get("/admin/legacy").text != page.text


def test_admin_assets_reject_missing_and_traversal(monkeypatch, tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "secret.txt").write_text("nu", encoding="utf-8")
    monkeypatch.setattr(factory, "FRONTEND_DIST", tmp_path)
    client = _client()
    assert client.get("/admin/assets/nu-exista.js").status_code == 404
    assert client.get("/admin/assets/../secret.txt").status_code == 404
