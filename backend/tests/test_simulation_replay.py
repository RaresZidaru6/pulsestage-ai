"""Replay-ul simulării: `include_timeline`, dimensiunea și determinismul seriei temporale."""
import json

from services.ops import simulate


def _ensure_nine_zones(store):
    """Seed-ul are 8 zone; a 9-a e adăugată doar în test, ca să acoperim cazul 9 zone × 96 pași."""
    if len(store.list_zones()) < 9:
        store.save_zone({"id": "extra_zone", "name": "Zonă extra", "type": "food", "capacity_percent": 30,
                         "max_capacity_people": 2000, "wait_time_minutes": 4, "status": "open",
                         "coordinates": {"x": 10, "y": 10}, "is_outdoor": True, "amenities": [], "area_m2": 700})
    assert len(store.list_zones()) == 9


def _post(client, **body):
    r = client.post("/api/admin/simulate", json={"seed": 42, "duration_min": 480, "start": "saturated", **body})
    assert r.status_code == 200, r.text
    return r.json()


def test_timeline_absent_by_default(client):
    assert "timeline" not in _post(client)


def test_timeline_has_96_steps_per_run_and_is_small(client, store):
    _ensure_nine_zones(store)
    out = _post(client, include_timeline=True)
    tl = out["timeline"]
    assert set(tl) == {"without", "with"}
    for run in tl.values():
        assert len(run) == 97  # punctul de start + 96 de pași de 5 min
        assert all(len(step["zones"]) == 9 for step in run)
    size = len(json.dumps(tl, ensure_ascii=False).encode("utf-8"))
    print("timeline_bytes", size)
    assert size < 300 * 1024


def test_timeline_is_deterministic_for_same_seed(client):
    a = _post(client, include_timeline=True, seed=7)["timeline"]
    b = _post(client, include_timeline=True, seed=7)["timeline"]
    assert a == b
    c = _post(client, include_timeline=True, seed=8)["timeline"]
    assert a != c


def test_compare_timeline_matches_metrics_without_timeline():
    zones = [{"id": "main_stage", "name": "Main", "type": "stage", "capacity_percent": 60, "max_capacity_people": 15000,
              "wait_time_minutes": 4, "status": "open", "coordinates": {"x": 1, "y": 1}, "is_outdoor": True, "area_m2": 4700}]
    plain = simulate.compare(zones, [], 42, 20 * 60, 60)
    with_tl = simulate.compare(zones, [], 42, 20 * 60, 60, include_timeline=True)
    assert "timeline" not in plain
    assert {k: v for k, v in with_tl.items() if k != "timeline"} == plain
    assert len(with_tl["timeline"]["with"]) == 13
