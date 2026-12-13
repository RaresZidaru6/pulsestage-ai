"""Test de contract: câmpurile obligatorii din data-contracts și compatibilitatea cu seed-ul."""
from schemas.models import (Artist, DecisionLog, Incident, Plan, Recommendation, StreamEvent, Zone, ZoneForecast)

REQUIRED = {
    Zone: {"id", "name", "type", "capacity_percent", "max_capacity_people", "wait_time_minutes", "status", "coordinates", "is_outdoor"},
    Artist: {"id", "name", "stage_id", "stage_name", "genre", "start_time", "end_time", "status"},
    Incident: {"id", "type", "severity", "title", "timestamp"},
    Plan: {"client_id"},
    ZoneForecast: {"zone_id", "name", "type", "status", "now_pct", "people", "level", "updated_at", "forecast"},
    Recommendation: {"id", "zone_id", "zone", "type", "priority", "title", "reason", "data_used", "created_at"},
    DecisionLog: {"id", "rec_id", "decision", "by", "at", "title", "zone_id"},
    StreamEvent: {"id", "type", "audience", "at"},
}


def test_required_fields_snapshot():
    for model, req in REQUIRED.items():
        actual = {n for n, f in model.model_fields.items() if f.is_required()}
        assert actual == req, model.__name__


def test_seed_validates_and_roundtrips(client):
    st = client.get("/api/state").json()
    for z in st["zones"]:
        Zone.model_validate(z)
    for a in st["lineup"]:
        Artist.model_validate(a)
    for i in st["incidents"]:
        Incident.model_validate(i)
    assert client.get("/api/zones").json() == client.app.state.store.list_zones()  # fără câmpuri adăugate/pierdute


def test_extra_fields_preserved_additively(client, store):
    z = store.get_zone("main_stage")
    store.save_zone({**z, "area_m2": 4700, "map_label": "Scena A", "custom_future": 1})
    got = next(x for x in client.get("/api/zones").json() if x["id"] == "main_stage")
    assert got["area_m2"] == 4700 and got["custom_future"] == 1


def test_forecast_and_stream_samples():
    ZoneForecast.model_validate({
        "zone_id": "main_stage", "name": "Main Stage", "type": "stage", "status": "open", "now_pct": 68, "people": 10200,
        "level": "ok", "updated_at": "2026-08-15T20:15:00Z",
        "forecast": [{"horizon_min": h, "at": "20:30", "pct": 70, "low": 60, "high": 80, "level": "ok"} for h in (15, 30, 60)]})
    StreamEvent.model_validate({"id": "evt_000123", "type": "help.created", "audience": "admin", "at": "x", "data": {}})


# ---------- Adăugiri v2 (aditive, opționale) ----------
def test_zone_forecast_v2_intervals(client):
    """now_low/now_high, critical_pct și wait_low/wait_high: intervale valide, câmpuri vechi neschimbate."""
    f = client.get("/api/forecast").json()
    for z in f["zones"]:
        zf = ZoneForecast.model_validate(z)
        assert zf.now_low is not None and zf.now_high is not None
        assert 0 <= zf.now_low <= zf.now_pct <= zf.now_high <= 110
        assert zf.critical_pct is not None and zf.critical_pct > 0
        if zf.wait_time_minutes is not None:
            assert 0 <= zf.wait_low <= zf.wait_time_minutes <= zf.wait_high
        assert [p.horizon_min for p in zf.forecast] == [15, 30, 60]  # contractul de prognoză rămâne intact


def test_zone_forecast_v2_fields_optional_for_old_clients():
    zf = ZoneForecast.model_validate({
        "zone_id": "main_stage", "name": "Main Stage", "type": "stage", "status": "open", "now_pct": 68, "people": 10200,
        "level": "ok", "updated_at": "x", "forecast": []})
    assert zf.now_low is None and zf.wait_low is None and zf.critical_pct is None


def test_help_without_zone_is_unshared_and_private(client):
    r = client.post("/api/help", json={"kind": "other", "note": "test"})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True and body["zone_id"] is None and body["eta_minutes"] is None
    assert body["eta_low"] is None and body["eta_high"] is None
    admin_incidents = client.get("/api/admin/state").json()["incidents"]
    assert any(i.get("private") and i.get("affected_zone_id") is None for i in admin_incidents)
    # privat: nu apare în starea publică
    assert not any(i.get("private") for i in client.get("/api/state").json()["incidents"])
    assert not any(i.get("private") for i in client.get("/api/incidents").json())


def test_help_with_zone_returns_eta_interval(client):
    r = client.post("/api/help", json={"zone_id": "main_stage", "kind": "medical"})
    assert r.status_code == 200
    body = r.json()
    assert body["zone_id"] == "main_stage"
    if body["eta_minutes"] is not None:
        assert body["eta_low"] <= body["eta_minutes"] <= body["eta_high"]


def test_help_unknown_zone_still_404(client):
    assert client.post("/api/help", json={"zone_id": "nu_exista"}).status_code == 404


def test_eta_interval_helper():
    from services.ops.publicops import eta_interval
    assert eta_interval(10) == (8, 13)
    assert eta_interval(0) == (0, 0)
    assert eta_interval(None) == (None, None)
