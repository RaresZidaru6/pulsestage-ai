import json
import time
from pathlib import Path

from fastapi.testclient import TestClient

from app.factory import create_app
from services.llm import LlmService
from tests.conftest import make_settings

# Numărul de zone se citește din seed-ul real, ca testele să nu se rupă la fiecare zonă nouă.
SEED_ZONES = len(json.loads((Path(__file__).resolve().parents[2] / "data" / "zones.json").read_text(encoding="utf-8"))["zones"])


def test_existing_paths_and_shapes(client):
    st = client.get("/api/state").json()
    assert {"zones", "lineup", "incidents"} <= set(st)
    assert len(st["zones"]) == SEED_ZONES and len(st["lineup"]) == 12
    assert client.get("/api/zones").json()[0]["id"] == "main_stage"
    assert len(client.get("/api/lineup").json()) == 12
    assert len(client.get("/api/incidents").json()) == 4
    assert client.get("/api/health").json() == {
        "ok": True, "llm_configured": False, "model": "gemini-3.5-flash-lite", "admin_auth": False, "storage": "memory"}


def test_ready_and_static(client):
    r = client.get("/api/ready")
    assert r.status_code == 200 and r.json()["ok"] is True
    assert client.get("/admin").status_code == 200
    assert client.get("/vendor/").status_code in (200, 404)


def test_admin_legacy_flow_open_mode(client):
    r = client.post("/api/admin/scenarios/saturate-main").json()
    assert r["ok"] and next(z for z in r["state"]["zones"] if z["id"] == "main_stage")["capacity_percent"] == 95
    assert client.get("/api/incidents").json()[0]["severity"] == "critical"
    z = client.post("/api/admin/zones/bar_central", json={"capacity_percent": 40}).json()["zones"]
    assert next(x for x in z if x["id"] == "bar_central")["capacity_percent"] == 40
    d = client.post("/api/admin/scenarios/headliner-delay").json()["state"]["lineup"]
    assert next(a for a in d if a["id"] == "art_03")["delay_minutes"] == 30
    client.post("/api/admin/scenarios/weather-alert")
    assert client.post("/api/admin/incidents", json={"title": "Test"}).json()["incident"]["title"] == "Test"
    assert client.post("/api/admin/simulator/tick", json={"zones": [{"id": "chill_garden", "capacity_percent": 50}]}).json()["ok"]
    client.post("/api/admin/reset")
    assert next(z for z in client.get("/api/zones").json() if z["id"] == "main_stage")["capacity_percent"] == 68


def test_unified_error_format(client):
    r = client.post("/api/chat", json={})
    assert r.status_code == 422
    e = r.json()["error"]
    assert e["code"] == "validation_error" and e["request_id"] and r.headers["x-request-id"] == e["request_id"]
    r = client.get("/api/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
    assert client.get("/api/health", headers={"X-Request-ID": "abc"}).headers["x-request-id"] == "abc"


def test_unhandled_error_format(store):
    app = create_app(make_settings(), store=store)
    app.get("/boom")(lambda: 1 / 0)
    r = TestClient(app, raise_server_exceptions=False).get("/boom")
    assert r.status_code == 500 and r.json()["error"]["code"] == "internal_error"


def test_docs_tags(client):
    tags = {t["name"] for t in client.get("/openapi.json").json()["tags"]}
    assert {"Public", "Admin", "Autentificare", "Sistem"} <= tags


def test_cors_lan_and_foreign(client):
    h = {"Origin": "http://192.168.1.20:5173"}
    assert client.get("/api/health", headers=h).headers.get("access-control-allow-origin") == h["Origin"]
    assert "access-control-allow-origin" not in client.get("/api/health", headers={"Origin": "http://evil.example"}).headers
    app = create_app(make_settings(cors_origins="https://demo.example"))
    c = TestClient(app)
    assert c.get("/api/health", headers={"Origin": "https://demo.example"}).headers["access-control-allow-origin"] == "https://demo.example"


def test_rate_limit_chat(client):
    codes = [client.post("/api/chat", json={"message": "salut"}).status_code for _ in range(21)]
    assert codes[:20] == [200] * 20 and codes[20] == 429
    r = client.post("/api/chat", json={"message": "salut"})
    assert r.json()["error"]["code"] == "rate_limited" and "retry-after" in r.headers


def test_rate_limit_help_and_allocate(client, store):
    codes = [client.post("/api/help", json={"zone_id": "main_stage", "kind": "other"}).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]
    assert client.app.state.limiter.limits["allocate"] == 60
    assert client.post("/api/allocate", json={"need": "food"}).status_code == 200


def test_chat_fallback_without_key(client):
    r = client.post("/api/chat", json={"message": "unde e coada?"}).json()
    assert "indisponibil" in r["reply"] and r["highlight_zone"]


class Boom:
    class models:
        @staticmethod
        def generate_content(**kw): raise RuntimeError("retea cazuta")


class Slow:
    class models:
        @staticmethod
        def generate_content(**kw): time.sleep(2); raise RuntimeError("tarziu")


def test_llm_exception_falls_back(store):
    calls = []
    class Counting(Boom):
        class models:
            @staticmethod
            def generate_content(**kw): calls.append(1); raise RuntimeError("x")
    app = create_app(make_settings(), store=store, llm=LlmService(store, timeout=5, client_factory=lambda: Counting))
    r = TestClient(app).post("/api/chat", json={"message": "salut"})
    assert r.status_code == 200 and "indisponibil" in r.json()["reply"]
    assert len(calls) == 2  # un retry


def test_llm_timeout_falls_back_fast(store):
    app = create_app(make_settings(), store=store, llm=LlmService(store, timeout=0.3, client_factory=lambda: Slow))
    t = time.time()
    r = TestClient(app).post("/api/chat", json={"message": "salut"})
    assert r.status_code == 200 and "indisponibil" in r.json()["reply"] and time.time() - t < 1.5


def test_llm_valid_response_used_and_zone_validated(store):
    from schemas.models import ChatResponse
    class Resp:
        parsed = ChatResponse(reply="Mergi la Chill Garden", highlight_zone="inexistent")
    class Ok:
        class models:
            @staticmethod
            def generate_content(**kw): return Resp
    r = LlmService(store, timeout=2, client_factory=lambda: Ok).chat(__import__("schemas.models", fromlist=["x"]).ChatRequest(message="x"))
    assert r.reply == "Mergi la Chill Garden" and r.highlight_zone is None
