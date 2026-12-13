"""Teste SqliteStore pe baze temporare; independente de backend/app."""
import json
import time
from datetime import datetime, timedelta
from pathlib import Path

import pytest

from db import SqliteStore
from db.migrations import discover
from db.export import build_export
from db.migrations import discover

DATA = Path(__file__).resolve().parents[3] / "data"
METHODS = [
    "get_state", "list_zones", "get_zone", "save_zone", "list_lineup", "save_artist", "list_incidents",
    "add_incident", "update_incident", "get_meta", "set_meta", "upsert_plan", "list_plans",
    "add_recommendation", "update_recommendation", "list_recommendations", "add_decision",
    "list_decisions", "add_help_request", "list_help_requests", "append_event", "list_events", "reset",
]


class FakeClock:
    def __init__(self, start=datetime(2026, 8, 15, 12, 0, 0)):
        self.now = start

    def __call__(self):
        return self.now


@pytest.fixture
def store(tmp_path):
    s = SqliteStore(tmp_path / "t.db")
    yield s
    s.close()


def test_structural_protocol(store):
    for m in METHODS:
        assert callable(getattr(store, m)), m


def test_seed_matches_json(store):
    zones = json.loads((DATA / "zones.json").read_text(encoding="utf-8"))["zones"]
    lineup = json.loads((DATA / "lineup.json").read_text(encoding="utf-8"))["artists"]
    incs = json.loads((DATA / "incidents.json").read_text(encoding="utf-8"))["incidents"]
    assert store.list_zones() == zones
    assert store.list_lineup() == lineup
    got = store.list_incidents()
    assert [i["id"] for i in got] == [i["id"] for i in incs]
    for g, o in zip(got, incs):
        assert {k: g[k] for k in o} == o  # câmpurile originale păstrate


def test_get_state_shape_and_private_hidden(store):
    store.add_incident({"id": "p1", "type": "help_request", "severity": "info", "title": "x", "private": True})
    st = store.get_state()
    assert set(st) == {"zones", "lineup", "incidents", "meta"}
    assert all(i["id"] != "p1" for i in st["incidents"])
    assert any(i["id"] == "p1" for i in store.list_incidents(include_private=True))
    assert st["meta"]["zones.map_dimensions"]["width"] == 1000
    assert st["meta"]["schema_version"] == str(discover()[-1][0])  # ultima migrație aplicată


def test_seed_idempotent_across_restarts_keeps_state(tmp_path):
    p = tmp_path / "t.db"
    s1 = SqliteStore(p)
    n = len(s1.list_zones())
    s1.add_decision({"rec_id": "r1", "decision": "approve"})
    s1.set_meta("clock", "1234")
    z = s1.get_zone("main_stage")
    z["capacity_percent"] = 99.5
    s1.save_zone(z)
    s1.close()
    s2 = SqliteStore(p)  # repornire
    assert len(s2.list_zones()) == n
    assert len(s2.list_decisions()) == 1
    assert s2.get_meta("clock") == "1234"
    assert s2.get_zone("main_stage")["capacity_percent"] == 99.5
    s2.close()


def test_seed_function_idempotent(store):
    from sqlmodel import Session
    from db.seed import seed
    before = store.get_state()
    with Session(store.engine) as s:
        seed(s)
        seed(s)
        s.commit()
    assert store.get_state() == before


def test_unknown_fields_preserved_in_extra(store):
    store.save_zone({"id": "z_new", "name": "N", "capacity_percent": 10, "future_field": {"a": [1, 2]}})
    z = store.get_zone("z_new")
    assert z["future_field"] == {"a": [1, 2]}
    assert store.get_zone("nope") is None


def test_incident_update(store):
    inc = store.add_incident({"type": "medical", "severity": "warning", "title": "t"})
    assert inc["id"].startswith("inc_") and inc["private"] is False
    out = store.update_incident(inc["id"], {"resolved": True, "custom": 1})
    assert out["resolved"] is True and out["custom"] == 1
    assert store.update_incident("zzz", {}) is None


def test_recommendations_and_decisions(store):
    r = store.add_recommendation({"zone_id": "bar_central", "type": "redirect", "status": "pending", "steps": ["a"]})
    assert r["steps"] == ["a"]
    assert [x["id"] for x in store.list_recommendations("pending")] == [r["id"]]
    assert store.list_recommendations("approved") == []
    up = store.update_recommendation(r["id"], {"status": "approved"})
    assert up["status"] == "approved" and up["steps"] == ["a"]
    assert store.update_recommendation("x", {}) is None
    d = store.add_decision({"rec_id": r["id"], "decision": "approve", "by": "admin", "clock": "20:15"})
    assert store.list_decisions() == [d]
    with pytest.raises(ValueError):
        store.add_decision({"id": d["id"], "rec_id": "x"})


def test_events_replay_and_audience(store):
    a = store.append_event("zone.updated", "public", {"z": 1})
    b = store.append_event("help.created", "admin", {"h": 1})
    c = store.append_event("clock.tick", "public", {})
    assert a < b < c
    assert [e["id"] for e in store.list_events(a)] == [b, c]
    assert [e["id"] for e in store.list_events(0, "public")] == [a, c]
    assert [e["type"] for e in store.list_events(0, "admin")] == ["help.created"]


def test_reset_restores_seed_atomically_and_fast(store):
    seed_state = store.get_state()
    store.save_zone({"id": "extra_z", "name": "x"})
    store.add_decision({"rec_id": "r"})
    store.upsert_plan("c1", {"slot_ids": ["a"]})
    store.add_help_request({"kind": "medical"})
    store.set_meta("clock", "5")
    store.append_event("x", "public", {})
    t = time.perf_counter()
    store.reset()
    assert time.perf_counter() - t < 1
    assert store.get_state() == seed_state
    assert store.list_decisions() == [] and store.list_plans() == []
    assert store.list_help_requests() == [] and store.list_events() == []
    assert store.get_meta("clock") is None


def test_reset_rolls_back_on_failure(store, monkeypatch):
    import db.store as mod
    store.add_decision({"rec_id": "keep"})

    def boom(*a, **k):
        raise RuntimeError("seed picat")
    monkeypatch.setattr(mod, "seed", boom)
    with pytest.raises(RuntimeError):
        store.reset()
    assert len(store.list_decisions()) == 1  # tranzacția s-a anulat


def test_retention_with_fake_clock(tmp_path):
    clk = FakeClock()
    s = SqliteStore(tmp_path / "r.db", clock=clk)
    s.upsert_plan("old", {"slot_ids": ["art_01"], "zone_id": "bar_central"})
    s.add_help_request({"id": "h_old", "kind": "medical", "zone_id": "bar_central"})
    s.add_decision({"rec_id": "r"})
    s.append_event("e", "public", {})
    clk.now += timedelta(hours=23)
    s.upsert_plan("new", {"slot_ids": ["art_02"]})
    s.add_help_request({"id": "h_new", "kind": "water"})
    before = (s.list_zones(), s.list_decisions(), s.list_events())
    assert s.purge_retention(24) == {"plans": 0, "help_requests": 0}
    clk.now += timedelta(hours=2)  # old = 25 h, new = 2 h
    assert s.purge_retention(24) == {"plans": 1, "help_requests": 1}
    assert [p["client_id"] for p in s.list_plans()] == ["new"]
    assert [h["id"] for h in s.list_help_requests()] == ["h_new"]
    assert (s.list_zones(), s.list_decisions(), s.list_events()) == before  # agregatele rămân
    s.close()


def test_export_excludes_personal_data(store):
    store.upsert_plan("client-secret-uuid", {"slot_ids": ["art_03"]})
    store.add_help_request({"id": "h1", "kind": "medical", "note": "durere-privata"})
    store.add_incident({"id": "p1", "type": "help_request", "title": "privat-titlu", "private": True})
    store.append_event("help.created", "admin", {"note": "durere-privata"})
    store.append_event("zone.updated", "public", {"z": 1})
    store.add_decision({"rec_id": "r1", "decision": "approve"})
    exp = build_export(store)
    blob = json.dumps(exp, ensure_ascii=False)
    for forbidden in ("client-secret-uuid", "durere-privata", "privat-titlu"):
        assert forbidden not in blob
    assert "plans" not in exp and "help_requests" not in exp
    assert len(exp["zones"]) == len(store.list_zones()) and len(exp["decisions"]) == 1
    assert [e["type"] for e in exp["events"]] == ["zone.updated"]


def test_snapshots_and_forecast_log(store):
    store.add_zone_snapshot({"zone_id": "main_stage", "clock_min": 1215, "pct": 68, "density": 2.1})
    store.add_forecast_log({"zone_id": "main_stage", "made_clock": 1200, "target_clock": 1215, "pred": 70.0})
    assert store.list_zone_snapshots()[0]["pct"] == 68
    assert store.list_forecast_log()[0]["pred"] == 70.0
    assert "forecast_log" in build_export(store)


def test_wal_enabled(store):
    with store.engine.connect() as c:
        assert c.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"
