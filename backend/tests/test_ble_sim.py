"""Sursa BLE simulată: determinism, întârziere, sursă căzută, fuziune ponderată, raportare."""
from services.ops import config as C
from services.ops.engine import advance
from services.ops.forecast import ForecastCtx, forecast_zone
from services.sources import ble_sim
from tests.test_ops_engine import mk

ZONE = {"id": "bar_central", "name": "Bar Central", "type": "bar", "capacity_percent": 60, "max_capacity_people": 1000,
        "wait_time_minutes": 6, "status": "open", "coordinates": {"x": 1, "y": 1}, "is_outdoor": False, "area_m2": 380}
POINTS = [(t, 50.0 + t / 10) for t in range(600, 616, 5)]  # ocupare crescătoare, la fiecare 5 min


def test_reading_is_deterministic_for_same_seed():
    a = ble_sim.reading(POINTS, "bar_central", 42, 615)
    b = ble_sim.reading(POINTS, "bar_central", 42, 615)
    assert a == b
    assert a["pct"] is not None and 0 <= a["pct"] <= 110


def test_reading_changes_with_seed():
    assert ble_sim.reading(POINTS, "bar_central", 42, 615)["pct"] != ble_sim.reading(POINTS, "bar_central", 7, 615)["pct"]


def test_delay_is_between_60_and_120_seconds():
    for seed in range(50):
        assert 60 <= ble_sim.delay_seconds(seed, "bar_central") <= 120
        assert ble_sim.reading(POINTS, "bar_central", seed, 615)["delay_s"] == ble_sim.delay_seconds(seed, "bar_central")


def test_dropped_source_is_stale_after_five_minutes():
    fresh = ble_sim.reading(POINTS, "bar_central", 42, 615)
    assert fresh["stale"] is False
    old = ble_sim.reading(POINTS[:-1], "bar_central", 42, 615)  # ultimul punct la 610: 5 min, încă activ
    assert old["stale"] is False
    dropped = ble_sim.reading(POINTS[:-2], "bar_central", 42, 615)  # ultimul la 605: 10 min fără date
    assert dropped["stale"] is True
    assert ble_sim.reading([], "bar_central", 42, 615)["pct"] is None


def test_fusion_weight_below_staff_weight():
    assert ble_sim.FUSION_WEIGHT < C.STAFF_COUNT_WEIGHT


def test_fusion_ignores_stale_and_moves_towards_reading_when_fresh():
    rd = {"pct": 90.0, "stale": False}
    assert ble_sim.fuse(50.0, rd) == 50.0 * 0.75 + 90.0 * 0.25
    assert ble_sim.fuse(50.0, {"pct": 90.0, "stale": True}) == 50.0
    assert ble_sim.fuse(50.0, None) == 50.0


def test_forecast_widens_and_excludes_dropped_source():
    t = 615
    fresh_ctx = ForecastCtx(zones=[ZONE], lineup=[], plans=[], effects=[], clock_min=t,
                            ble={"bar_central": ble_sim.reading(POINTS, "bar_central", 42, t)})
    down_ctx = ForecastCtx(zones=[ZONE], lineup=[], plans=[], effects=[], clock_min=t,
                           ble={"bar_central": ble_sim.reading(POINTS[:-2], "bar_central", 42, t)})
    none_ctx = ForecastCtx(zones=[ZONE], lineup=[], plans=[], effects=[], clock_min=t)
    fresh, down, none = (forecast_zone(ZONE, c) for c in (fresh_ctx, down_ctx, none_ctx))
    assert any("BLE simulat (întârziat" in s for s in fresh["forecast"][0]["sources"])
    assert any("inactiv" in s for s in down["forecast"][0]["sources"])
    assert down["now_pct"] == none["now_pct"] == 60.0  # sursa căzută nu intră în prognoză
    assert down["now_high"] - down["now_low"] > none["now_high"] - none["now_low"]  # intervalul se lărgește
    assert down["forecast"][0]["high"] - down["forecast"][0]["low"] > none["forecast"][0]["high"] - none["forecast"][0]["low"]


def test_zone_ids_declared_or_default():
    assert ble_sim.ble_zone_ids([ZONE, {"id": "x", "sources": ["ble_sim"]}]) == ["x"]
    assert ble_sim.ble_zone_ids([{"id": "food_court_nord"}, {"id": "bar_central"}, {"id": "main_stage"}]) == [
        "food_court_nord", "bar_central"]


def test_status_states():
    assert ble_sim.status(["a"], {"a": {"stale": True}})["status"] == "inactiv"
    assert ble_sim.status(["a", "b"], {"a": {"stale": False}, "b": {"stale": True}})["status"] == "parțial"
    s = ble_sim.status(["a"], {"a": {"stale": False, "last_seen_clock_min": 615}})
    assert s["kind"] == "ble_sim" and s["simulated"] is True and s["status"] == "activ"


def test_api_reports_ble_source_and_status():
    c, st = mk()
    f = c.get("/api/forecast").json()
    src = f["sources"][0]
    assert src["kind"] == "ble_sim" and src["simulated"] is True
    assert src["status"] == "inactiv"  # fără tick-uri nu există date
    advance(st, 5)
    f2 = c.get("/api/forecast").json()
    assert f2["sources"][0]["status"] == "activ"
    z = next(z for z in f2["zones"] if z["zone_id"] == "bar_central")
    assert any("BLE simulat (întârziat" in s for s in z["forecast"][0]["sources"])
    admin = c.get("/api/admin/ops").json()
    assert any(d["kind"] == "ble_sim" and d["simulated"] is True for d in admin["data_sources"])
