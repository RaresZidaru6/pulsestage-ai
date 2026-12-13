"""Coadă virtuală: funcții pure (ETA, ritm), store (memory + sqlite), rute, staff și confidențialitate."""
import json
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.factory import create_app
from app.security import issue_token
from app.settings import Settings
from app.store import MemoryStore
from db.store import SqliteStore
from services import queue as svc

T0 = datetime(2026, 8, 15, 18, 0, 0, tzinfo=timezone.utc)
FOOD = "food_court_nord"


def iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds").replace("+00:00", "Z")


def make_settings(**kw) -> Settings:
    base = dict(gemini_api_key="", admin_pin="", rate_limit_enabled=True, cors_origins="")
    base.update(kw)
    return Settings(_env_file=None, **base)


@pytest.fixture(params=["memory", "sqlite"])
def any_store(request, tmp_path):
    s = MemoryStore() if request.param == "memory" else SqliteStore(tmp_path / "queue.db")
    yield s
    if hasattr(s, "close"):
        s.close()


@pytest.fixture
def clock(monkeypatch):
    state = {"now": T0}
    monkeypatch.setattr(svc, "_now", lambda: state["now"])
    return state


# ---------- funcții pure ----------

def test_eta_interval_is_deterministic_and_bounded():
    assert svc.eta_interval(0, 1.5) == {"low_min": 0, "high_min": 0}
    # 4 înaintea bonului, 1,5 chemări/min: 2,67 min ± interval
    assert svc.eta_interval(4, 1.5) == {"low_min": 1, "high_min": 4}
    low, high = svc.eta_interval(10, 2.0)["low_min"], svc.eta_interval(10, 2.0)["high_min"]
    assert low <= 5 <= high


def test_served_rate_falls_back_without_samples_and_uses_observed_rate():
    now = T0
    assert svc.served_rate([], now) == svc.DEFAULT_RATE_PER_MIN
    assert svc.served_rate([now - timedelta(minutes=1)] * 2, now) == svc.DEFAULT_RATE_PER_MIN  # sub prag
    recent = [now - timedelta(minutes=m) for m in (1, 2, 3, 4, 5, 6)]
    assert svc.served_rate(recent, now) == pytest.approx(6 / svc.RATE_WINDOW_MIN)
    old = [now - timedelta(minutes=60 + m) for m in range(5)]  # în afara ferestrei
    assert svc.served_rate(old, now) == svc.DEFAULT_RATE_PER_MIN


def test_ticket_view_counts_only_waiting_tickets_ahead():
    tickets = [
        {"number": 1, "zone_id": FOOD, "status": "called", "called_at": iso(T0)},
        {"number": 2, "zone_id": FOOD, "status": "waiting", "called_at": None},
        {"number": 3, "zone_id": FOOD, "status": "waiting", "called_at": None},
    ]
    mine = tickets[2]
    view = svc.ticket_view(mine, tickets, T0)
    assert view["status"] == "waiting" and view["position"] == 2
    assert set(view) == {"number", "zone_id", "status", "position", "eta_min", "updated_at"}
    called = svc.ticket_view(tickets[0], tickets, T0)
    assert called["status"] == "called" and called["position"] == 0


# ---------- store (memory și sqlite) ----------

def test_store_numbers_are_per_zone_and_called_in_order(any_store):
    s = any_store
    a = s.add_queue_ticket(FOOD, "tok_a" * 4, iso(T0))
    b = s.add_queue_ticket(FOOD, "tok_b" * 4, iso(T0))
    other = s.add_queue_ticket("food_court_sud", "tok_c" * 4, iso(T0))
    assert (a["number"], b["number"], other["number"]) == (1, 2, 1)
    assert s.get_queue_ticket("tok_b" * 4)["number"] == 2
    called = s.call_next_queue_ticket(FOOD, iso(T0 + timedelta(minutes=1)))
    assert called["number"] == 1 and called["status"] == "called"
    assert s.call_next_queue_ticket(FOOD, iso(T0)) ["number"] == 2
    assert s.call_next_queue_ticket(FOOD, iso(T0)) is None
    assert [t["number"] for t in s.list_queue_tickets(FOOD)] == [1, 2]


def test_store_purge_removes_old_tickets(any_store):
    s = any_store
    s.add_queue_ticket(FOOD, "old_token_aaaaaaaa", iso(T0))
    s.add_queue_ticket(FOOD, "new_token_aaaaaaaa", iso(T0 + timedelta(hours=13)))
    assert s.purge_queue_tickets(iso(T0 + timedelta(hours=12))) == 1
    assert s.get_queue_ticket("old_token_aaaaaaaa") is None
    assert s.get_queue_ticket("new_token_aaaaaaaa") is not None


# ---------- rute ----------

@pytest.fixture
def client(any_store):
    return TestClient(create_app(make_settings(storage="memory"), store=any_store))


def test_issue_ticket_shape_and_status(client):
    r = client.post(f"/api/queue/{FOOD}/tickets")
    body = r.json()
    assert r.status_code == 201
    assert set(body) == {"number", "token", "zone_id", "status", "position", "eta_min"}
    assert body["number"] == 1 and body["position"] == 1 and body["status"] == "waiting"
    assert len(body["token"]) >= 16


def test_second_ticket_position_and_status_endpoint(client):
    first = client.post(f"/api/queue/{FOOD}/tickets").json()
    second = client.post(f"/api/queue/{FOOD}/tickets").json()
    assert second["position"] == 2
    got = client.get(f"/api/queue/tickets/{second['token']}").json()
    assert set(got) == {"number", "zone_id", "status", "position", "eta_min", "updated_at"}
    assert got["number"] == 2 and got["position"] == 2
    assert got["eta_min"]["low_min"] <= got["eta_min"]["high_min"]
    assert "token" not in got
    assert client.get(f"/api/queue/tickets/{first['token']}").json()["position"] == 1


def test_only_food_zones_accept_tickets(client):
    r = client.post("/api/queue/main_stage/tickets")
    assert r.status_code == 400
    assert r.json()["error"]["code"] == "bad_request"
    assert client.post("/api/queue/nu_exista/tickets").status_code == 404


def test_unknown_or_short_token(client):
    assert client.get("/api/queue/tickets/" + "x" * 20).status_code == 404
    assert client.get("/api/queue/tickets/scurt").status_code == 422


def test_ticket_expires_after_12_hours(client, clock):
    tok = client.post(f"/api/queue/{FOOD}/tickets").json()["token"]
    clock["now"] = T0 + timedelta(hours=11)
    assert client.get(f"/api/queue/tickets/{tok}").status_code == 200
    clock["now"] = T0 + timedelta(hours=13)
    assert client.get(f"/api/queue/tickets/{tok}").status_code == 404


def test_staff_advance_calls_first_waiting_and_emits_event_without_token(any_store):
    app = create_app(make_settings(admin_pin="1234", storage="memory"), store=any_store)
    c = TestClient(app)
    tok1 = c.post(f"/api/queue/{FOOD}/tickets").json()["token"]
    tok2 = c.post(f"/api/queue/{FOOD}/tickets").json()["token"]

    assert c.post(f"/api/staff/queue/{FOOD}/advance").status_code == 401
    staff = issue_token(app.state.token_secret, "staff", 3600)
    r = c.post(f"/api/staff/queue/{FOOD}/advance", headers={"Authorization": f"Bearer {staff}"})
    assert r.status_code == 200
    assert r.json() == {"zone_id": FOOD, "called_number": 1, "waiting": 1}
    assert tok1 not in r.text

    assert c.get(f"/api/queue/tickets/{tok1}").json()["status"] == "called"
    assert c.get(f"/api/queue/tickets/{tok2}").json()["position"] == 1

    events = any_store.list_events(0, "public")
    called = [e for e in events if e["type"] == "queue.called"]
    assert called and called[-1]["data"] == {"zone_id": FOOD, "number": 1}
    dump = json.dumps(events, ensure_ascii=False)
    assert tok1 not in dump and tok2 not in dump


def test_advance_on_empty_queue_and_non_food_zone(client):
    r = client.post(f"/api/staff/queue/{FOOD}/advance")
    assert r.status_code == 200
    assert r.json() == {"zone_id": FOOD, "called_number": None, "waiting": 0}
    assert client.post("/api/staff/queue/main_stage/advance").status_code == 400


def test_queue_tokens_never_leak_into_public_state(client):
    tok = client.post(f"/api/queue/{FOOD}/tickets").json()["token"]
    client.post(f"/api/staff/queue/{FOOD}/advance")
    for path in ("/api/state", "/api/zones", "/api/incidents", "/api/forecast"):
        assert tok not in client.get(path).text, path
