"""Parametrii simulării (penetrare, rată de respectare, uplift-ul exploratorului) și modul „efect vs penetrare"."""
import pytest

from services.ops import effects, simulate
from services.ops.model import hidden_compliance

START = 20 * 60 + 15
REDIRECT_REC = {
    "id": "r1", "zone_id": "main_stage", "type": "redirect",
    "action": {"kind": "redirect", "to_zone_id": "techno_tent", "delta_pct": -5.0, "full_delta_pct": -8.0,
               "duration_min": 30, "compliance_rate": 0.6},
}
ZONES_BY_ID = {
    "main_stage": {"id": "main_stage", "name": "Main", "max_capacity_people": 15000},
    "techno_tent": {"id": "techno_tent", "name": "Techno", "max_capacity_people": 3000},
}


def _body(**kw):
    return {"seed": 42, "duration_min": 120, "start": "saturated", **kw}


def _post(client, **kw):
    return client.post("/api/admin/simulate", json=_body(**kw))


# ---------- valori implicite = comportamentul anterior ----------
def test_defaults_report_params_and_keep_response_shape(client):
    r = _post(client)
    assert r.status_code == 200, r.text
    out = r.json()
    assert {"without", "with", "delta", "assumptions", "params"} <= set(out)
    assert "penetration_sweep" not in out
    assert out["params"]["penetration"] == 1.0
    assert out["params"]["compliance"] is None  # valoarea ascunsă nu se dezvăluie
    assert out["params"]["explorer_compliance_uplift"] == 0.0
    assert not any("IPOTEZĂ" in a for a in out["params"]["assumptions"])


def test_explicit_defaults_equal_implicit_defaults(client):
    assert _post(client).json() == _post(client, penetration=1.0, compliance=None, explorer_compliance_uplift=0.0).json()


# ---------- validare ----------
@pytest.mark.parametrize("body", [
    {"penetration": 1.5}, {"penetration": -0.1}, {"compliance": 2.0}, {"compliance": -0.01},
    {"explorer_compliance_uplift": 0.31}, {"explorer_compliance_uplift": -0.1},
    {"penetrations": []}, {"penetrations": [0.1] * 6}, {"penetrations": [0.1, 1.2]},
    {"penetrations": [0.1], "include_timeline": True},
])
def test_invalid_params_are_rejected(client, body):
    r = client.post("/api/admin/simulate", json=_body(**body))
    assert r.status_code == 422, r.text


# ---------- determinism și efectul penetrării ----------
def test_zero_penetration_removes_redirect_effect():
    out, _ = effects.build_effects(REDIRECT_REC, ZONES_BY_ID, START, 42, None, reality_compliance=0.7, penetration=0.0)
    assert out and all(e["sim_delta_pct"] == 0 for e in out)
    assert out[0]["delta_pct"] == -5.0  # estimarea modelului (delta_pct) nu depinde de penetrare


def test_redirect_effect_is_linear_in_penetration():
    full = dict(reality_compliance=0.6)
    e1, _ = effects.build_effects(REDIRECT_REC, ZONES_BY_ID, START, 42, None, penetration=1.0, **full)
    e5, _ = effects.build_effects(REDIRECT_REC, ZONES_BY_ID, START, 42, None, penetration=0.5, **full)
    for a, b in zip(e1, e5):
        assert b["sim_delta_pct"] == pytest.approx(a["sim_delta_pct"] * 0.5)


def test_sweep_is_deterministic_and_ordered(client):
    pens = [0.1, 0.2, 0.3, 0.5, 0.8]
    a = _post(client, penetrations=pens).json()
    b = _post(client, penetrations=pens).json()
    assert a == b
    assert [p["penetration"] for p in a["penetration_sweep"]] == pens


def test_sweep_shape_and_arithmetic(client):
    out = _post(client, penetrations=[0.1, 0.5], compliance=0.6).json()
    assert set(out) >= {"seed", "start_clock", "duration_min", "penetration_sweep", "params", "assumptions"}
    assert not {"without", "with", "delta", "timeline"} & set(out)
    for p in out["penetration_sweep"]:
        assert p["effect_minutes_critical"] == p["minutes_critical_with"] - p["minutes_critical_without"]
        assert set(p) >= {"penetration", "minutes_critical_without", "minutes_critical_with", "effect_minutes_critical",
                          "effect_person_minutes_over_critical"}
    assert len({p["minutes_critical_without"] for p in out["penetration_sweep"]}) == 1  # fără recomandări nu depinde de penetrare


def test_sweep_zero_penetration_still_reports_effect(client):
    # Penetrare 0 anulează doar redirecționările; playbook/ghișeul/poarta (măsuri ale staffului) rămân.
    out = _post(client, penetrations=[0.0]).json()
    assert "effect_minutes_critical" in out["penetration_sweep"][0]


# ---------- uplift-ul exploratorului: ipoteză, raportată ----------
def test_uplift_is_reported_as_hypothesis(client):
    out = _post(client, explorer_compliance_uplift=0.15).json()
    assert out["params"]["explorer_compliance_uplift"] == 0.15
    assert any(a.startswith("IPOTEZĂ") and "0.15" in a for a in out["params"]["assumptions"])


def test_uplift_raises_reality_compliance_clamped():
    assert simulate.reality_compliance(42, None, 0.0) == hidden_compliance(42)
    assert simulate.reality_compliance(42, None, 0.1) == pytest.approx(min(1.0, hidden_compliance(42) + 0.1))
    assert simulate.reality_compliance(42, 0.95, 0.3) == 1.0
    assert simulate.reality_compliance(42, 0.4, 0.0) == 0.4


def test_compare_default_params_match_service_defaults():
    zones = [{"id": "main_stage", "name": "Main", "type": "stage", "capacity_percent": 60, "max_capacity_people": 15000,
              "wait_time_minutes": 4, "status": "open", "coordinates": {"x": 1, "y": 1}, "is_outdoor": True, "area_m2": 4700}]
    plain = simulate.compare(zones, [], 42, START, 60)
    explicit = simulate.compare(zones, [], 42, START, 60, penetration=1.0, compliance=None, explorer_compliance_uplift=0.0)
    assert plain == explicit
