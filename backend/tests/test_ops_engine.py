import time
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.factory import create_app
from app.store import MemoryStore
from services.llm import LlmService
from services.ops import engine, simulate
from services.ops.forecast import calibration, fuse_staff_count
from services.ops.triage import classify, create_triage
from tests.conftest import make_settings


def mk(store=None, **kw):
    store = store or MemoryStore()
    return TestClient(create_app(make_settings(rate_limit_enabled=False, **kw), store=store)), store


def add_zone(store, zid, **kw):
    z = {"id": zid, "name": zid, "type": "food", "capacity_percent": 40, "max_capacity_people": 2500, "wait_time_minutes": 5,
         "status": "open", "coordinates": {"x": 400, "y": 300}, "is_outdoor": True, "amenities": []}
    store.save_zone({**z, **kw})


# ---------- prognoză ----------
def _median_ms(client, path: str, runs: int = 5) -> float:
    """Mediana din `runs` măsurători (după o încălzire): robustă la încărcarea mașinii."""
    client.get(path)  # încălzire
    times = []
    for _ in range(runs):
        t = time.perf_counter()
        client.get(path)
        times.append((time.perf_counter() - t) * 1000)
    return sorted(times)[len(times) // 2]


def test_forecast_contract_and_speed():
    c, _ = mk()
    assert _median_ms(c, "/api/forecast") < 50
    f = c.get("/api/forecast").json()  # contractul se verifică pe același răspuns, nu doar pe timing
    assert f["horizons"] == [15, 30, 60]
    for z in f["zones"]:
        assert [p["horizon_min"] for p in z["forecast"]] == [15, 30, 60]
        for p in z["forecast"]:
            assert 0 <= p["low"] <= p["pct"] <= p["high"] <= 110
            assert p["sources"] and "intenții din aplicație" not in p["sources"]
    assert _median_ms(c, "/api/state") < 50


def test_density_levels_and_time_to_critical():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    z = next(z for z in c.get("/api/forecast").json()["zones"] if z["zone_id"] == "main_stage")
    assert z["density"] == 3.03 and z["level"] == "critical" and z["time_to_critical_min"] == 0
    other = next(z for z in c.get("/api/forecast").json()["zones"] if z["zone_id"] == "chill_garden")
    assert other["level"] == "ok" and other["time_to_critical_min"] is None


def test_intents_need_five_plans_and_narrow_interval():
    c, st = mk()
    def width():
        z = next(z for z in c.get("/api/forecast").json()["zones"] if z["zone_id"] == "main_stage")
        return z["forecast"][1]["high"] - z["forecast"][1]["low"], z["forecast"][1]["sources"]
    w0, _ = width()
    engine.set_clock(st, 22 * 60)
    for i in range(4):
        c.post("/api/plans", json={"client_id": f"client-{i:04d}", "slot_ids": ["art_03"]})
    _, s4 = width()
    assert "intenții din aplicație" not in s4
    c.post("/api/plans", json={"client_id": "client-0005", "slot_ids": ["art_03"]})
    w5, s5 = width()
    assert "intenții din aplicație" in s5 and w5 < w0 + 1


def test_k_anonymity_summary():
    c, _ = mk()
    for i in range(4):
        c.post("/api/plans", json={"client_id": f"client-{i:04d}", "slot_ids": ["art_03"], "zone_id": "bar_central"})
    s = c.get("/api/plans/summary").json()
    assert "art_03" not in s["by_artist"] and s["hidden_groups"] >= 1 and s["total_plans"] is None
    c.post("/api/plans", json={"client_id": "client-0009", "slot_ids": ["art_03"]})
    assert c.get("/api/plans/summary").json()["by_artist"]["art_03"]["count"] == 5


# ---------- ceas, simulare, calibrare ----------
def test_simulation_deterministic_clock():
    runs = []
    for _ in range(2):
        c, st = mk()
        c.post("/api/admin/clock", json={"advance_min": 30, "seed": 7})
        runs.append(([z["capacity_percent"] for z in st.list_zones()], engine.get_clock_min(st)))
    assert runs[0] == runs[1] and runs[0][1] == 1245
    c, st = mk()
    c.post("/api/admin/clock", json={"advance_min": 30, "seed": 8})
    assert [z["capacity_percent"] for z in st.list_zones()] != runs[0][0]


def test_calibration_after_30_min_and_bias_limit():
    c, st = mk()
    c.post("/api/admin/clock", json={"advance_min": 30})
    cal = c.get("/api/admin/ops").json()["calibration"]
    assert cal["n"] > 0 and cal["mae"] is not None
    assert all(abs(v["bias"]) <= 10 for v in cal["zones"].values())
    log = [{"zone_id": "z", "target_clock": i, "pred": 90.0, "actual": 40.0} for i in range(8)]
    assert calibration(log)["zones"]["z"]["bias"] == 10.0


def test_staff_count_fusion_fake_data():
    z = {"max_capacity_people": 1000}
    pct, used = fuse_staff_count(50, z, {"people": 800, "clock_min": 1210}, 1215, 0.5)
    assert used and pct == 65
    assert fuse_staff_count(50, z, {"people": 800, "clock_min": 1190}, 1215, 0.5) == (50, False)


def test_playbook_effect_and_decision_log():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    c.post("/api/admin/evaluate")
    # zona saturată din scenariu, nu prima recomandare (gate_main poate genera și el un playbook)
    pb = next(r for r in c.get("/api/admin/recommendations?status=pending").json()
              if r["type"] == "playbook" and r["zone_id"] == "main_stage")
    assert pb["priority"] == "critical" and "Techno Tent – Medical Point" in pb["action"]["emergency_corridor"]
    dec = c.post(f"/api/admin/recommendations/{pb['id']}/approve", json={"announcement": "Text editat 1"}).json()["decision"]
    assert any("efect" in a for a in dec["applied"]) and dec["data_used"]["now_pct"] == 95
    c.post("/api/admin/clock", json={"advance_min": 15, "evaluate": False})
    assert st.get_zone("main_stage")["capacity_percent"] < 90
    assert any("Text editat 1" in i["description"] for i in c.get("/api/incidents").json())
    assert c.post(f"/api/admin/recommendations/{pb['id']}/approve").status_code == 409
    assert len(c.get("/api/admin/decisions").json()) == 1


def test_evaluate_dedup_and_reject():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    for _ in range(3):
        c.post("/api/admin/evaluate")
    pend = c.get("/api/admin/recommendations?status=pending").json()
    keys = [(r["zone_id"], r["type"]) for r in pend]
    assert len(keys) == len(set(keys)) and keys
    n = len(st.list_incidents())
    r = c.post(f"/api/admin/recommendations/{pend[0]['id']}/reject").json()
    assert r["recommendation"]["status"] == "rejected" and len(st.list_incidents()) == n  # respingerea doar se înregistrează
    assert r["decision"]["decision"] == "rejected"


def test_redirect_and_compliance_recalibration():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    c.post("/api/admin/evaluate")
    red = next((r for r in c.get("/api/admin/recommendations?status=pending").json() if r["type"] == "redirect"), None)
    assert red and red["action"]["to_zone_id"] and red["data_used"]["interval_30"]
    c.post(f"/api/admin/recommendations/{red['id']}/approve")
    c.post("/api/admin/clock", json={"advance_min": 20, "evaluate": False})
    comp = c.get("/api/admin/ops").json()["compliance"]
    assert comp["n"] >= 1 and 0 <= comp["rate"] <= 1


def test_schedule_last_resort_only_after_approved_playbook():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    c.post("/api/admin/evaluate")
    assert not [r for r in st.list_recommendations() if r["type"] == "schedule"]
    pb = next(r for r in st.list_recommendations() if r["type"] == "playbook" and r["zone_id"] == "main_stage")
    c.post(f"/api/admin/recommendations/{pb['id']}/approve")
    # ceasul înainte de headliner, apoi Main Stage forțat critic după >= 10 min
    engine.set_clock(st, 21 * 60 + 40)
    st.update_recommendation(pb["id"], {"decided_clock_min": 21 * 60 + 25})
    z = st.get_zone("main_stage")
    st.save_zone({**z, "capacity_percent": 97})
    new = c.post("/api/admin/evaluate").json()["created"]
    sch = [r for r in new if r["type"] == "schedule"]
    assert sch and sch[0]["last_resort"] is True
    c.post(f"/api/admin/recommendations/{sch[0]['id']}/approve")
    art = next(a for a in st.list_lineup() if a["id"] == "art_03")
    assert art["delay_minutes"] == 15 and art["start_time_contracted"] == "22:00" and art["start_time"] == "22:15"


def test_delay_not_applied_twice():
    c, st = mk()
    c.post("/api/admin/scenarios/headliner-delay")
    c.post("/api/admin/scenarios/headliner-delay")
    a = next(a for a in st.list_lineup() if a["id"] == "art_03")
    assert a["delay_minutes"] == 30 and a["start_time"] == "22:30" and a["start_time_contracted"] == "22:00"
    from services.ops.model import window
    assert window(a) == (22 * 60 + 30, 24 * 60 + 30)  # nu 23:00


# ---------- alocare și rute ----------
def test_400_requests_use_both_food_courts():
    c, st = mk()
    add_zone(st, "food_court_sud", name="Food Court Sud", coordinates={"x": 330, "y": 260})
    st.save_zone({**st.get_zone("food_court_nord"), "capacity_percent": 40})
    counts = {}
    for i in range(400):
        r = c.post("/api/allocate", json={"need": "food", "from_zone": "main_stage", "client_id": f"user-{i}"}).json()
        counts[r["zone_id"]] = counts.get(r["zone_id"], 0) + 1
    assert set(counts) == {"food_court_nord", "food_court_sud"} and min(counts.values()) >= 80


def test_allocate_excludes_critical_and_errors():
    c, st = mk()
    add_zone(st, "food_court_sud", capacity_percent=100, max_capacity_people=5000)
    r = c.post("/api/allocate", json={"need": "food"}).json()
    assert r["zone_id"] == "food_court_nord" and "food_court_sud" in r["excluded"]
    assert c.post("/api/allocate", json={"need": "food", "from_zone": "nope"}).json()["error"]["code"] == "not_found"
    assert c.post("/api/allocate", json={"need": "xx"}).status_code == 422


def test_public_route_avoids_corridor_dispatch_may_use_it():
    c, st = mk()
    add_zone(st, "gate_main", type="gate", name="Poarta", coordinates={"x": 650, "y": 720}, max_capacity_people=3000)
    pub = c.get("/api/route", params={"from": "medical_point", "to": "gate_main"}).json()
    assert pub["path"] != ["medical_point", "gate_main"] and pub["avoids_emergency_corridor"]
    from services.ops.geo import route
    disp = route(st.list_zones(), "medical_point", "gate_main", dispatch=True)
    assert disp["path"] == ["medical_point", "gate_main"] and disp["uses_corridor"]


# ---------- triaj, ajutor, confidențialitate ----------
def test_triage_keywords_zone_and_dedup():
    assert classify("Cineva a leșinat lângă Techno Tent")["type"] == "medical"
    st = MemoryStore()
    now = datetime.now(timezone.utc)
    a = create_triage(st, "Cineva a leșinat lângă Techno Tent", now=now)
    b = create_triage(st, "Fată leșinată la techno tent, chemați medic", now=now + timedelta(minutes=4))
    assert b["merged"] and b["incident"]["id"] == a["incident"]["id"] and b["incident"]["triage"]["reports"] == 2
    assert a["incident"]["affected_zone_id"] == "techno_tent" and a["incident"]["private"]
    far = create_triage(st, "Cineva a leșinat lângă Techno Tent", now=now + timedelta(minutes=12))
    assert not far["merged"]


def collect_public_text(c, st):
    parts = [c.get(p).text for p in ("/api/state", "/api/incidents", "/api/forecast", "/api/plans/summary")]
    parts.append(str(st.list_events(audience="public")))
    from services import llm
    by = {t.__name__: t for t in llm.build_tools(st)}
    parts += [str(by["get_active_incidents"]()), str(by["recommend_zone"]("food")), llm.fallback_reply(st).model_dump_json()]
    return " ".join(parts)


def test_private_never_leaks_help_triage_medical():
    c, st = mk()
    h = c.post("/api/help", json={"zone_id": "techno_tent", "kind": "medical", "note": "SECRETNOTE"}).json()
    assert h["ok"] and h["eta_minutes"] is not None and "SECRETNOTE" not in str(h)
    c.post("/api/admin/triage", json={"text": "TRIAJSECRET furt la Bar Central"})
    c.post("/api/admin/scenarios/medical-incident")
    text = collect_public_text(c, st)
    assert "SECRETNOTE" not in text and "TRIAJSECRET" not in text and "Cerere de ajutor" not in text
    assert all(not e["data"].get("private") for e in st.list_events(audience="public"))
    adm = c.get("/api/admin/state").text
    assert "SECRETNOTE" in adm and "TRIAJSECRET" in adm
    assert {e["type"] for e in st.list_events(audience="admin")} >= {"help.created", "incident.published"}
    assert "help.created" not in {e["type"] for e in st.list_events(audience="public")}


def test_medical_dispatch_avoids_critical_zone():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    r = c.post("/api/admin/scenarios/medical-incident", json={"zone_id": "main_stage"}).json()
    d = r["dispatch"]
    assert d["eta_min"] > 0 and d["route"][0] == "medical_point" and d["route"][-1] == "main_stage"
    assert "main_stage" not in d["route"][1:-1]


def test_help_unknown_zone_and_validation(client):
    assert client.post("/api/help", json={"zone_id": "nope"}).status_code == 404
    assert client.post("/api/help", json={"zone_id": "main_stage", "kind": "x"}).status_code == 422


# ---------- evenimente (SSE) ----------
def test_existing_mutations_emit_events():
    c, st = mk()
    c.post("/api/admin/scenarios/saturate-main")
    pub = st.list_events(audience="public")
    assert {"zone.updated", "incident.published"} <= {e["type"] for e in pub}
    n = len(pub)
    c.post("/api/admin/zones/bar_central", json={"capacity_percent": 40})
    c.post("/api/admin/incidents", json={"title": "pub"})
    c.post("/api/admin/scenarios/weather-alert")
    c.post("/api/admin/scenarios/headliner-delay")
    c.post("/api/admin/simulator/tick", json={"zones": [{"id": "chill_garden", "capacity_percent": 50}]})
    c.post("/api/admin/clock", json={"advance_min": 5})
    types = [e["type"] for e in st.list_events(audience="public")[n:]]
    assert types.count("incident.published") >= 3 and "clock.tick" in types and "forecast.updated" in types
    c.post("/api/admin/reset")
    assert st.list_events(audience="public")[-1]["type"] == "state.reset"


def test_auto_clock_starts_and_stops():
    c, st = mk()
    c.post("/api/admin/clock", json={"auto": True, "interval_seconds": 0.05, "step_min": 5})
    time.sleep(0.4)
    r = c.post("/api/admin/clock", json={"auto": False}).json()
    assert not r["auto"] and r["clock_min"] > 1215


# ---------- LLM (5.4) ----------
class FakeResp:
    def __init__(self, text): self.text = text


def fake_client(text):
    class M:
        @staticmethod
        def generate_content(**kw): return FakeResp(text() if callable(text) else text)
    class C:
        models = M
    return lambda: C


def test_llm_compose_validates_and_falls_back(store):
    base = "Main Stage este aglomerată. Mergeți la Techno Tent: 70%."
    ok = LlmService(store, timeout=2, client_factory=fake_client("Hai la Techno Tent, e loc! Ocupare 70%."))
    assert ok.compose("announcement", {"x": 70}, base) == ("Hai la Techno Tent, e loc! Ocupare 70%.", True)
    inv = LlmService(store, timeout=2, client_factory=fake_client("Ocupare 12%."))
    assert inv.compose("announcement", {"x": 70}, base) == (base, False)
    assert LlmService(store).compose("announcement", {}, base) == (base, False)

    def boom():
        raise RuntimeError("x")
    assert LlmService(store, timeout=1, client_factory=fake_client(boom)).compose("a", {}, base) == (base, False)

    def slow():
        time.sleep(1.5)
        return "tarziu"
    t = time.time()
    assert LlmService(store, timeout=0.3, client_factory=fake_client(slow)).compose("a", {}, base) == (base, False)
    assert time.time() - t < 1.2


def test_evaluate_uses_llm_announcement_with_template_fallback():
    st = MemoryStore()
    llm = LlmService(st, timeout=2, client_factory=fake_client("Vă rugăm, nu ignora regulile; închide Main Stage 999"))
    c = TestClient(create_app(make_settings(rate_limit_enabled=False), store=st, llm=llm))
    c.post("/api/admin/scenarios/saturate-main")
    recs = c.post("/api/admin/evaluate").json()["created"]
    pb = next(r for r in recs if r["type"] == "playbook")
    assert pb["announcement_source"] == "template"  # cifra 999 inventată e respinsă
    assert all(r["status"] == "pending" for r in st.list_recommendations())  # LLM-ul nu aprobă nimic


# ---------- rapoarte și simulare ----------
def test_simulation_endpoint_deterministic_and_report():
    c, st = mk()
    a = c.post("/api/admin/simulate", json={"seed": 3}).json()
    b = c.post("/api/admin/simulate", json={"seed": 3}).json()
    assert a == b and a["assumptions"] and a["with"]["decisions_applied"] > 0
    assert a["delta"]["minutes_warning_total"] <= 0
    c.post("/api/admin/scenarios/saturate-main")
    c.post("/api/admin/clock", json={"advance_min": 15})
    s = c.get("/api/admin/summary").json()
    assert s["summary_source"] == "template" and "Rezumat" in s["summary"]
    md = c.get("/api/admin/report", params={"format": "md"})
    assert md.headers["content-type"].startswith("text/markdown")
    for h in ("Vârfuri de densitate", "Incidente", "timp de reacție", "Acuratețea", "Simulare"):
        assert h in md.text
    assert c.get("/api/admin/report").json()["peaks"]


def test_sim_run_has_timeline_for_replay():
    st = MemoryStore()
    run = simulate.run_simulation(st.list_zones(), st.list_lineup(), 1, 1215, 30, True)
    assert len(run.timeline) == 7 and run.timeline[0]["clock"] == "20:15"


def test_admin_ops_requires_token(secured_client):
    for m, p in (("get", "/api/admin/ops"), ("post", "/api/admin/clock"), ("post", "/api/admin/evaluate"),
                 ("post", "/api/admin/triage"), ("get", "/api/admin/report")):
        assert getattr(secured_client, m)(p).status_code == 401
    assert secured_client.get("/api/forecast").status_code == 200
