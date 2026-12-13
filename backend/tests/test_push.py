"""Web Push: abonamente anonime, chei VAPID locale, trimitere doar pentru anunțuri publice aprobate.

Niciun test nu atinge rețeaua: expedierea se face cu un sender fals.
"""
from __future__ import annotations

import base64
import json
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.factory import create_app
from app.settings import Settings
from app.store import MemoryStore
from db import SqliteStore
from db.engine import make_engine
from db.migrations import discover, migrate
from services import push as push_service
from services.ops import engine
from services.push import PushService, build_payload, validate_endpoint

ENDPOINT = "https://push.example.test/send/abc123"
P256DH = "BNcRdreALRFXTkOOUHK5NxBf3IWWbsGrYGUhfpY0Ud3kRy1cR8l7s2y4"
AUTH = "tBHItJI5svbpez7K"


class FakeSender:
    """Sender fals: înregistrează trimiterile și întoarce codurile date."""

    def __init__(self, codes: dict[str, int] | None = None, boom: str | None = None) -> None:
        self.calls: list[tuple[str, str]] = []
        self.codes = codes or {}
        self.boom = boom

    def send(self, subscription: dict, payload: str) -> int:
        if subscription["endpoint"] == self.boom:
            raise RuntimeError("rețea simulată")
        self.calls.append((subscription["endpoint"], payload))
        return self.codes.get(subscription["endpoint"], 201)


def make_settings(**kw) -> Settings:
    base = dict(gemini_api_key="", admin_pin="", rate_limit_enabled=False, cors_origins="", storage="memory")
    base.update(kw)
    return Settings(_env_file=None, **base)


@pytest.fixture
def sync_dispatch(monkeypatch):
    """Expedierea rulează inline, ca testele să poată verifica imediat."""
    monkeypatch.setattr(push_service, "_dispatch", lambda fn: fn())


@pytest.fixture
def vapid_file(tmp_path, monkeypatch):
    path = tmp_path / "var" / "vapid_private.pem"
    monkeypatch.setattr(push_service, "VAPID_KEY_FILE", path)
    return path


@pytest.fixture
def fake_sender(monkeypatch):
    sender = FakeSender()
    monkeypatch.setattr(push_service, "_default_sender", lambda: sender)
    return sender


@pytest.fixture(params=["memory", "sqlite"])
def any_store(request, tmp_path):
    if request.param == "memory":
        yield MemoryStore()
        return
    s = SqliteStore(tmp_path / "push.db")
    yield s
    s.close()


@pytest.fixture
def push_client(tmp_path, vapid_file, sync_dispatch):
    store = SqliteStore(tmp_path / "app.db")
    app = create_app(make_settings(push_enabled=True), store=store)
    yield TestClient(app), store, None
    store.close()


# ---------- stocare ----------
def test_store_upsert_list_delete(any_store):
    s = any_store
    s.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})
    s.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": "altul-auth-000"})  # upsert, nu duplicat
    subs = s.list_push_subscriptions()
    assert subs == [{"endpoint": ENDPOINT, "p256dh": P256DH, "auth": "altul-auth-000"}]
    assert s.delete_push_subscription(ENDPOINT) is True
    assert s.delete_push_subscription(ENDPOINT) is False
    assert s.list_push_subscriptions() == []


def test_push_methods_are_on_protocol():
    from app.store import StateStore
    for name in ("upsert_push_subscription", "list_push_subscriptions", "delete_push_subscription"):
        assert hasattr(StateStore, name)
        assert callable(getattr(MemoryStore, name)) and callable(getattr(SqliteStore, name))


def test_migration_003_creates_push_table(tmp_path):
    assert 3 in [n for n, _ in discover()]
    eng = make_engine(tmp_path / "m.db")
    assert migrate(eng) == discover()[-1][0]
    from sqlalchemy import text
    with eng.connect() as c:
        cols = {r[1] for r in c.execute(text("PRAGMA table_info(push_subscriptions)"))}
    assert {"endpoint", "p256dh", "auth", "updated_at"} <= cols
    assert "client_id" not in cols  # abonament anonim


def test_retention_expires_subscriptions(tmp_path):
    now = [datetime(2026, 8, 15, 12, 0, 0)]
    s = SqliteStore(tmp_path / "r.db", clock=lambda: now[0])
    s.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})
    now[0] += timedelta(hours=2)
    s.purge_retention(24)
    assert len(s.list_push_subscriptions()) == 1
    now[0] += timedelta(hours=23)
    s.purge_retention(24)
    assert s.list_push_subscriptions() == []
    s.close()


# ---------- validare și payload ----------
@pytest.mark.parametrize("bad", ["http://x.test/a", "ftp://x", "https://x.test/a b", "", "https://" + "a" * 2050])
def test_validate_endpoint_rejects_non_https(bad):
    with pytest.raises(ValueError):
        validate_endpoint(bad)


def test_payload_is_clipped_and_minimal():
    raw = build_payload("T" * 500, "B" * 500)
    data = json.loads(raw)
    assert set(data) == {"title", "body", "url"}
    assert len(data["title"]) <= push_service.TITLE_MAX and len(data["body"]) <= push_service.BODY_MAX


# ---------- chei VAPID ----------
def test_vapid_key_generated_once_locally(vapid_file):
    pub1 = push_service.vapid_public_key(vapid_file)
    assert vapid_file.exists()
    pub2 = push_service.vapid_public_key(vapid_file)
    assert pub1 == pub2
    raw = base64.urlsafe_b64decode(pub1 + "=" * (-len(pub1) % 4))
    assert len(raw) == 65 and raw[0] == 0x04  # punct P-256 necomprimat


# ---------- rute ----------
def test_routes_404_when_disabled(tmp_path, vapid_file):
    app = create_app(make_settings(push_enabled=False), store=SqliteStore(tmp_path / "off.db"))
    c = TestClient(app)
    r = c.get("/api/push/key")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
    assert c.post("/api/push/subscribe", json={"endpoint": ENDPOINT, "keys": {"p256dh": P256DH, "auth": AUTH}}).status_code == 404
    assert not vapid_file.exists()  # nicio cheie generată când push e oprit


def test_key_and_subscribe_flow(push_client):
    c, store, _ = push_client
    key = c.get("/api/push/key")
    assert key.status_code == 200 and len(key.json()["public_key"]) > 80
    body = {"endpoint": ENDPOINT, "keys": {"p256dh": P256DH, "auth": AUTH}}
    r = c.post("/api/push/subscribe", json=body)
    assert r.status_code == 200 and r.json() == {"ok": True, "subscribed": True}
    assert store.list_push_subscriptions() == [{"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH}]
    assert c.request("DELETE", "/api/push/subscribe", json={"endpoint": ENDPOINT}).json() == {"ok": True, "removed": True}
    assert c.request("DELETE", "/api/push/subscribe", json={"endpoint": ENDPOINT}).json()["removed"] is False


def test_subscribe_rejects_http_with_unified_error(push_client):
    c, store, _ = push_client
    r = c.post("/api/push/subscribe", json={"endpoint": "http://insecure.test/x", "keys": {"p256dh": P256DH, "auth": AUTH}})
    assert r.status_code == 400
    err = r.json()["error"]
    assert set(err) == {"code", "message", "request_id"} and err["code"] == "bad_request"
    assert store.list_push_subscriptions() == []


def test_subscribe_validation_error_format(push_client):
    c, _, _ = push_client
    r = c.post("/api/push/subscribe", json={"endpoint": ENDPOINT, "keys": {"p256dh": "scurt", "auth": AUTH}})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"


def test_subscription_not_visible_in_public_state(push_client):
    c, _, _ = push_client
    c.post("/api/push/subscribe", json={"endpoint": ENDPOINT, "keys": {"p256dh": P256DH, "auth": AUTH}})
    for path in ("/api/state", "/api/incidents"):
        assert ENDPOINT not in c.get(path).text and AUTH not in c.get(path).text


# ---------- trimitere ----------
def test_public_approved_announcement_is_pushed_to_subscribers(any_store, sync_dispatch):
    s = any_store
    s.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})
    sender = FakeSender()
    n = PushService(s, sender).notify_public_announcement(
        {"title": "Scenă schimbată", "description": "Mergeți spre Techno Tent.", "private": False})
    assert n == 1 and len(sender.calls) == 1
    assert json.loads(sender.calls[0][1])["title"] == "Scenă schimbată"


@pytest.mark.parametrize("incident", [
    {"title": "Ajutor", "description": "medical", "private": True},
    {"title": "Ajutor", "description": "medical"},  # lipsă `private` = nu e dovadă de public
    {"title": "Ajutor", "description": "medical", "private": None},
])
def test_private_or_unknown_visibility_never_pushed(any_store, sync_dispatch, incident):
    s = any_store
    s.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})
    sender = FakeSender()
    assert PushService(s, sender).notify_public_announcement(incident) == 0
    assert sender.calls == []


def test_expired_subscriptions_are_removed_and_errors_isolated(any_store, sync_dispatch):
    s = any_store
    gone, broken, ok = "https://push.example.test/gone", "https://push.example.test/boom", "https://push.example.test/ok"
    for ep in (gone, broken, ok):
        s.upsert_push_subscription({"endpoint": ep, "p256dh": P256DH, "auth": AUTH})
    sender = FakeSender(codes={gone: 410}, boom=broken)
    PushService(s, sender).notify_public_announcement({"title": "T", "description": "D", "private": False})
    assert [c[0] for c in sender.calls] == [gone, ok]  # boom a aruncat, dar nu oprește trimiterile
    assert [x["endpoint"] for x in s.list_push_subscriptions()] == [broken, ok]


def test_approval_hook_pushes_only_on_public_approved_announcement(push_client, fake_sender, monkeypatch):
    c, store, _ = push_client
    monkeypatch.setenv("PUSH_ENABLED", "true")
    store.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})

    def pending(title: str) -> str:
        return store.add_recommendation({"zone_id": "main_stage", "type": "playbook", "priority": "high", "reason": "test", "data_used": {},
                                         "status": "pending", "title": title, "zone": "Main Stage", "reason": "t", "data_used": {}, "action": {},
                                         "proposed_announcement": "Mergeți spre Techno Tent."})["id"]

    rej = pending("Respinsă")
    assert c.post(f"/api/admin/recommendations/{rej}/reject").status_code == 200
    assert fake_sender.calls == []

    ok = pending("Anunț aprobat")
    assert c.post(f"/api/admin/recommendations/{ok}/approve").status_code == 200
    assert len(fake_sender.calls) == 1
    assert json.loads(fake_sender.calls[0][1])["title"] == "Anunț aprobat"

    silent = pending("Fără anunț")
    assert c.post(f"/api/admin/recommendations/{silent}/approve", json={"announcement": ""}).status_code == 200
    assert len(fake_sender.calls) == 1  # fără text public nu există notificare


def test_hook_is_noop_when_push_disabled(tmp_path, fake_sender, monkeypatch):
    monkeypatch.setenv("PUSH_ENABLED", "false")
    store = MemoryStore()
    store.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})
    rec = store.add_recommendation({"zone_id": "main_stage", "type": "playbook", "status": "pending", "reason": "t", "data_used": {}, "zone": "Main Stage",
                                    "title": "X", "action": {}, "priority": "low"})
    engine.decide(store, rec["id"], "approved", announcement="Text")
    assert fake_sender.calls == []


def test_private_help_request_never_pushed(push_client, fake_sender, monkeypatch):
    c, store, _ = push_client
    monkeypatch.setenv("PUSH_ENABLED", "true")
    store.upsert_push_subscription({"endpoint": ENDPOINT, "p256dh": P256DH, "auth": AUTH})
    r = c.post("/api/help", json={"zone_id": "main_stage", "kind": "medical", "note": "durere-privata"})
    assert r.status_code == 200
    assert fake_sender.calls == []
