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
