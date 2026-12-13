"""Conectarea SQLite (add-persistence-sqlite, Valul 2): repornire, reset, export, paritate memory vs sqlite."""
from __future__ import annotations

import json
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.factory import build_store, create_app
from app.store import MemoryStore
from app.stream_bus import StreamBus
from db.store import SqliteStore
from services.ops import engine
from tests.conftest import make_settings


SEED_ZONES = len(json.loads((Path(__file__).resolve().parents[2] / "data" / "zones.json").read_text(encoding="utf-8"))["zones"])


def sqlite_store(path) -> SqliteStore:
    return SqliteStore(str(path))


def test_build_store_selects_backend(tmp_path):
    assert isinstance(build_store(make_settings(storage="memory")), MemoryStore)
    s = build_store(make_settings(storage="sqlite", pulsestage_db=str(tmp_path / "f.db")))
    assert isinstance(s, SqliteStore)
    s.close()


def test_storage_default_is_sqlite():
    from app.settings import Settings
    assert Settings.model_fields["storage"].default == "sqlite"


def test_restart_keeps_incidents_decisions_and_clock(tmp_path):
    db = tmp_path / "restart.db"
    s1 = sqlite_store(db)
    inc = s1.add_incident({"type": "crowd_advisory", "severity": "critical", "title": "Test repornire",
                           "description": "x", "affected_zone_id": "bar_central", "private": False})
    engine.set_clock(s1, 22 * 60 + 40)
    dec = s1.add_decision({"rec_id": "rec_0001", "decision": "approve", "by": "admin", "clock": "22:40"})
    s1.close()

    s2 = sqlite_store(db)  # „repornire”: altă instanță, același fișier
    assert engine.get_clock_min(s2) == 22 * 60 + 40
    assert any(i["id"] == inc["id"] and i["title"] == "Test repornire" for i in s2.list_incidents())
    assert [d["id"] for d in s2.list_decisions()] == [dec["id"]]
    s2.close()


def test_incidents_keep_newest_first_order(tmp_path):
    s = sqlite_store(tmp_path / "order.db")
    seed_ids = [i["id"] for i in s.list_incidents()]
    new = s.add_incident({"type": "x", "severity": "info", "title": "nou", "description": "", "private": False})
    assert [i["id"] for i in s.list_incidents()] == [new["id"], *seed_ids]
    s.close()


def test_reset_is_idempotent_and_fast(tmp_path):
    store = sqlite_store(tmp_path / "reset.db")
    client = TestClient(create_app(make_settings(storage="sqlite"), store=store))
    client.post("/api/admin/incidents", json={"type": "other", "severity": "info", "title": "tmp", "description": "d"})
    t0 = time.perf_counter()
    r = client.post("/api/admin/reset")
    elapsed = time.perf_counter() - t0
    assert r.status_code == 200 and elapsed < 1.0
    assert all(i["title"] != "tmp" for i in store.list_incidents())
    store.reset()  # a doua oară: aceeași stare
    assert len(store.list_zones()) == SEED_ZONES
    store.close()


def test_export_has_no_individual_plans_or_help(tmp_path):
    store = sqlite_store(tmp_path / "export.db")
    store.upsert_plan("cli_secret_123", {"slot_ids": ["art_01"], "zone_id": "main_stage"})
    store.add_help_request({"kind": "medical", "zone_id": "main_stage", "note": "ajutor", "status": "open"})
    client = TestClient(create_app(make_settings(storage="sqlite"), store=store))
    r = client.get("/api/admin/export")
    assert r.status_code == 200
    body = r.json()
    assert "plans" not in body and "help_requests" not in body
    assert "cli_secret_123" not in r.text and "ajutor" not in r.text
    assert {"zones", "lineup", "incidents", "decisions", "recommendations", "events"} <= set(body)
    store.close()


def test_export_requires_admin_pin(tmp_path):
    store = sqlite_store(tmp_path / "exp-auth.db")
    client = TestClient(create_app(make_settings(admin_pin="1234", storage="sqlite"), store=store))
    assert client.get("/api/admin/export").status_code == 401
    store.close()


def test_latest_event_id_matches_across_stores(tmp_path):
    for store in (MemoryStore(), sqlite_store(tmp_path / "ev.db")):
        assert store.latest_event_id() == 0
        a = store.append_event("x", "public", {})
        b = store.append_event("y", "admin", {})
        assert store.latest_event_id() == b > a
        assert store.list_events(0, None)[-1]["id"] == b
        if hasattr(store, "close"):
            store.close()


def test_stream_bus_starts_from_latest_without_reading_history(tmp_path):
    store = sqlite_store(tmp_path / "bus.db")
    for _ in range(3):
        store.append_event("x", "public", {})
    calls: list = []
    original = store.list_events
    store.list_events = lambda *a, **k: (calls.append(a), original(*a, **k))[1]  # type: ignore[method-assign]
    bus = StreamBus(store)
    assert bus._latest_id() == 3
    assert calls == []  # pornirea nu mai citește tot istoricul
    store.close()


@pytest.mark.parametrize("backend", ["memory", "sqlite"])
def test_parity_representative_set(backend, tmp_path):
    store = MemoryStore() if backend == "memory" else sqlite_store(tmp_path / "parity.db")
    client = TestClient(create_app(make_settings(storage=backend), store=store))
    st = client.get("/api/state").json()
    assert {"zones", "lineup", "incidents", "meta"} <= set(st)
    assert [z["id"] for z in client.get("/api/zones").json()][:1] == ["main_stage"]
    assert len(client.get("/api/lineup").json()) == 12
    assert len(client.get("/api/incidents").json()) == 4
    assert client.post("/api/admin/incidents", json={"type": "other", "severity": "info", "title": "p", "description": "d"}).status_code == 200
    assert client.get("/api/incidents").json()[0]["title"] == "p"
    assert client.post("/api/admin/reset").status_code == 200
    assert len(client.get("/api/incidents").json()) == 4
    assert not any(k.startswith("_") for k in client.get("/api/state").json()["meta"])  # `_*` = intern
    ex = client.get("/api/admin/export").json()
    assert {"zones", "lineup", "incidents", "events"} <= set(ex)
    if hasattr(store, "close"):
        store.close()


def test_zones_seed_identical_in_memory_and_sqlite(tmp_path):
    mem, sql = MemoryStore(), sqlite_store(tmp_path / "zones.db")
    assert sql.list_zones() == mem.list_zones()
    assert len(mem.list_zones()) == SEED_ZONES
    sql.close()


def test_zones_seed_has_additive_fields_and_new_zones():
    zones = {z["id"]: z for z in MemoryStore().list_zones()}
    assert {"food_court_sud", "gate_main"} <= set(zones)
    for z in zones.values():
        assert {"area_m2", "staff", "aliases", "thresholds", "links"} <= set(z), z["id"]
        assert set(z["thresholds"]) == {"warning", "critical"}
        assert all(link["to"] in zones for link in z["links"]), z["id"]


def test_ops_flow_persists_and_survives_restart(tmp_path):
    """Motorul ops scrie în forecast_log, recommendations, decisions, events; repornirea păstrează tot (HTTP)."""
    db = tmp_path / "ops.db"
    s1 = sqlite_store(db)
    c1 = TestClient(create_app(make_settings(storage="sqlite", rate_limit_enabled=False), store=s1))
    c1.post("/api/admin/scenarios/saturate-main")
    c1.post("/api/admin/evaluate")
    pb = next(r for r in c1.get("/api/admin/recommendations?status=pending").json() if r["type"] == "playbook")
    c1.post(f"/api/admin/recommendations/{pb['id']}/approve", json={"announcement": "Test persistență"})
    c1.post("/api/admin/clock", json={"advance_min": 15})  # tick-ul scrie forecast_log
    decisions_before = c1.get("/api/admin/decisions").json()
    events_before, clock_before = s1.latest_event_id(), engine.get_clock_min(s1)
    assert s1.list_forecast_log() and decisions_before
    s1.close()

    s2 = sqlite_store(db)  # repornire: altă instanță, același fișier
    c2 = TestClient(create_app(make_settings(storage="sqlite", rate_limit_enabled=False), store=s2))
    assert c2.get("/api/admin/decisions").json() == decisions_before
    assert engine.get_clock_min(s2) == clock_before
    assert s2.latest_event_id() == events_before
    assert s2.list_recommendations(status="approved")[0]["id"] == pb["id"]
    s2.close()
