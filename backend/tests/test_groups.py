"""Grupuri cu cod: store (memory + sqlite), punct de întâlnire pur, rute, confidențialitate, expirare."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.factory import create_app
from app.settings import Settings
from app.store import MemoryStore
from db.store import SqliteStore
from services import groups as svc
from services.ops.geo import build_graph

T0 = datetime(2026, 8, 15, 18, 0, 0, tzinfo=timezone.utc)


def iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds").replace("+00:00", "Z")


def make_settings(**kw) -> Settings:
    base = dict(gemini_api_key="", admin_pin="", rate_limit_enabled=True, cors_origins="")
    base.update(kw)
    return Settings(_env_file=None, **base)


@pytest.fixture(params=["memory", "sqlite"])
def any_store(request, tmp_path):
    s = MemoryStore() if request.param == "memory" else SqliteStore(tmp_path / "groups.db")
    yield s
    if hasattr(s, "close"):
        s.close()


@pytest.fixture
def clock(monkeypatch):
    """Ceas controlat pentru expirare; înlocuiește `_now` al serviciului."""
    state = {"now": T0}
    monkeypatch.setattr(svc, "_now", lambda: state["now"])
    return state


def zone(zid, zones_by_id, status="open", pct=None, links=None):
    z = dict(zones_by_id[zid])
    z["status"] = status
    if pct is not None:
        z["capacity_percent"] = pct
    return z


# ---------- funcții pure ----------

def test_code_alphabet_has_no_ambiguous_characters():
    for _ in range(200):
        code = svc.new_code()
        assert len(code) == 6
        assert not set(code) & set("0O1IL")
        assert set(code) <= set(svc.CODE_ALPHABET)


def _zones(*specs):
    """specs: (id, x, y, status, pct, links[(to, emergency)])"""
    out = []
    for zid, x, y, status, pct, links in specs:
        out.append({"id": zid, "name": zid.title(), "type": "food", "status": status, "capacity_percent": pct,
                    "coordinates": {"x": x, "y": y},
                    "links": [{"to": t, "emergency_corridor": em} for t, em in links]})
    return out


def _forecast(zones, levels=None, pcts=None):
    levels = levels or {}
    pcts = pcts or {}
    return [{"zone_id": z["id"], "level": levels.get(z["id"], "ok"), "now_pct": pcts.get(z["id"], 40.0),
             "forecast": [{"horizon_min": h, "pct": pcts.get(z["id"], 40.0), "level": levels.get(z["id"], "ok")}
                          for h in (15, 30, 60)]} for z in zones]


def test_meeting_point_picks_lowest_total_walk():
    # A — B — C în linie; membri: doi în A și unul în C.
    # Total în A ≈ 200/72, în B ≈ 300/72, în C ≈ 400/72: punctul e A.
    zones = _zones(
        ("a", 0, 0, "open", 30, [("b", False)]),
        ("b", 100, 0, "open", 30, [("a", False), ("c", False)]),
        ("c", 200, 0, "open", 30, [("b", False)]),
    )
    graph = build_graph(zones)
    got = svc.meeting_point(zones, graph, _forecast(zones), ["a", "a", "c"])
    # total în a: 2*0 + 1*(200/72)=2.8; în b: 2*(100/72)+(100/72)=4.2; în c: 2*(200/72)=5.6
    assert got["zone_id"] == "a"
    assert got["total_minutes"] == round(200 / 72.0, 1)


def test_meeting_point_skips_critical_and_closed_zones():
    zones = _zones(
        ("a", 0, 0, "open", 30, [("b", False)]),
        ("b", 100, 0, "open", 30, [("a", False), ("c", False)]),
        ("c", 200, 0, "open", 30, [("b", False)]),
    )
    graph = build_graph(zones)
    fc = _forecast(zones, levels={"a": "critical"})
    got = svc.meeting_point(zones, graph, fc, ["b", "c"])
    assert got["zone_id"] != "a"
    fc2 = _forecast(zones, levels={"b": "closed"})
    assert svc.meeting_point(zones, graph, fc2, ["a"])["zone_id"] == "a"


def test_meeting_point_prefers_unsaturated_zone():
    zones = _zones(
        ("a", 0, 0, "open", 30, [("b", False)]),
        ("b", 100, 0, "open", 30, [("a", False)]),
    )
    graph = build_graph(zones)
    fc = _forecast(zones, pcts={"a": 95.0, "b": 40.0})
    # „a” e membrul, dar saturat: punctul trebuie să fie „b” (nesaturat), chiar dacă costul e mai mare
    assert svc.meeting_point(zones, graph, fc, ["a"])["zone_id"] == "b"


def test_meeting_point_ignores_emergency_corridor():
    zones = _zones(
        ("a", 0, 0, "open", 30, [("m", True)]),
        ("m", 10, 0, "open", 30, [("a", True)]),
    )
    graph = build_graph(zones)
    got = svc.meeting_point(zones, graph, _forecast(zones), ["a"])
    # „m” e accesibil doar prin coridorul de urgență, deci nu e candidat pentru membrul din „a”
    assert got["zone_id"] == "a"
    assert svc.meeting_point(zones, graph, _forecast(zones), []) is None


def test_meeting_point_none_when_all_critical():
    zones = _zones(("a", 0, 0, "open", 30, []))
    assert svc.meeting_point(zones, build_graph(zones), _forecast(zones, levels={"a": "critical"}), ["a"]) is None


# ---------- store (memory și sqlite) ----------

def test_store_group_roundtrip_and_members(any_store):
    s = any_store
    g = s.create_group({"code": "ABC234", "created_at": iso(T0), "expires_at": iso(T0 + timedelta(hours=12))})
    assert g["code"] == "ABC234" and g["expires_at"] == iso(T0 + timedelta(hours=12))
    assert s.get_group("ABC234")["code"] == "ABC234"
    assert s.get_group("ZZZZZZ") is None
    s.upsert_group_member("ABC234", {"client_id": "cl_1", "zone_id": "food_court_nord", "joined_at": iso(T0)})
    s.upsert_group_member("ABC234", {"client_id": "cl_1", "zone_id": "bar_central", "joined_at": iso(T0)})
    s.upsert_group_member("ABC234", {"client_id": "cl_2", "zone_id": "bar_central", "joined_at": iso(T0)})
    members = s.list_group_members("ABC234")
    assert {m["client_id"]: m["zone_id"] for m in members} == {"cl_1": "bar_central", "cl_2": "bar_central"}


def test_store_purge_groups_removes_expired_and_members(any_store):
    s = any_store
    s.create_group({"code": "OLD234", "created_at": iso(T0), "expires_at": iso(T0 + timedelta(hours=12))})
    s.upsert_group_member("OLD234", {"client_id": "cl_1", "zone_id": "bar_central", "joined_at": iso(T0)})
    s.create_group({"code": "NEW234", "created_at": iso(T0), "expires_at": iso(T0 + timedelta(hours=24))})
    assert s.purge_groups(iso(T0 + timedelta(hours=13))) == 1
    assert s.get_group("OLD234") is None
    assert s.list_group_members("OLD234") == []
    assert s.get_group("NEW234") is not None


def test_store_reset_clears_groups(any_store):
    any_store.create_group({"code": "RST234", "created_at": iso(T0), "expires_at": iso(T0)})
    any_store.reset()
    assert any_store.get_group("RST234") is None


# ---------- rute ----------

@pytest.fixture
def client(any_store):
    return TestClient(create_app(make_settings(storage="memory"), store=any_store))


def _create(client):
    r = client.post("/api/groups")
    assert r.status_code == 201
    return r.json()["code"]


def test_create_group_response_shape(client):
    r = client.post("/api/groups")
    body = r.json()
    assert r.status_code == 201
    assert set(body) == {"code", "created_at", "expires_at", "max_members"}
    assert len(body["code"]) == 6 and body["max_members"] == 12


def test_join_and_get_hides_client_ids(client, any_store):
    code = _create(client)
    r = client.post(f"/api/groups/{code}/members", json={"client_id": "cl_secret_123", "zone_id": "food_court_nord"})
    assert r.status_code == 200
    r = client.post(f"/api/groups/{code}/members", json={"client_id": "cl_other_456", "zone_id": "bar_central"})
    assert r.status_code == 200
    body = client.get(f"/api/groups/{code}").json()
    assert body["member_count"] == 2
    assert {z["zone_id"] for z in body["zones"]} == {"food_court_nord", "bar_central"}
    assert body["meeting_point"] is not None
    text = client.get(f"/api/groups/{code}").text
    assert "cl_secret_123" not in text and "cl_other_456" not in text and "client_id" not in text


def test_group_limited_to_12_members(client):
    code = _create(client)
    for i in range(12):
        r = client.post(f"/api/groups/{code}/members", json={"client_id": f"cl_member_{i:03d}", "zone_id": "food_court_nord"})
        assert r.status_code == 200
    r = client.post(f"/api/groups/{code}/members", json={"client_id": "cl_member_999", "zone_id": "food_court_nord"})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "conflict"
    # un membru existent poate să își schimbe zona chiar și la limită
    r = client.post(f"/api/groups/{code}/members", json={"client_id": "cl_member_000", "zone_id": "bar_central"})
    assert r.status_code == 200


def test_unknown_group_and_zone_errors(client):
    assert client.get("/api/groups/ZZZZZZ").status_code == 404
    code = _create(client)
    r = client.post(f"/api/groups/{code}/members", json={"client_id": "cl_abc12345", "zone_id": "nu_exista"})
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"


def test_member_payload_validation(client):
    code = _create(client)
    r = client.post(f"/api/groups/{code}/members", json={"client_id": "x", "zone_id": "food_court_nord"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "validation_error"


def test_group_expires_after_12_hours(client, any_store, clock):
    code = _create(client)
    clock["now"] = T0 + timedelta(hours=11)
    assert client.get(f"/api/groups/{code}").status_code == 200
    clock["now"] = T0 + timedelta(hours=12, seconds=1)
    assert client.get(f"/api/groups/{code}").status_code == 404
    assert client.post(f"/api/groups/{code}/members", json={"client_id": "cl_late12345", "zone_id": "bar_central"}).status_code == 404


def test_create_purges_expired_groups(any_store, clock):
    app = create_app(make_settings(storage="memory"), store=any_store)
    c = TestClient(app)
    old = _create(c)
    clock["now"] = T0 + timedelta(hours=13)
    _create(c)
    assert any_store.get_group(old) is None


def test_rate_limit_on_create(client):
    codes = [client.post("/api/groups").status_code for _ in range(31)]
    assert codes[-1] == 429
    assert codes[0] == 201
