"""Interfața de staff: contoare, raportare privată și idempotentă, sarcini din decizii aprobate."""
from fastapi.testclient import TestClient

from app.factory import create_app
from app.security import issue_token
from app.store import MemoryStore, now_iso
from services.ops import engine
from tests.conftest import make_settings

CID = "11111111-2222-4333-8444-555555555555"


def _open_client(store):
    return TestClient(create_app(make_settings(rate_limit_enabled=False), store=store))


def _secured(store):
    return TestClient(create_app(make_settings(admin_pin="1234", rate_limit_enabled=False), store=store))


def _staff_token(client) -> str:
    r = client.post("/api/admin/login", json={"pin": "1234", "role": "staff"})
    assert r.status_code == 200
    return r.json()["token"]


def _approved_staff_rec(store, rec_id="rec_mut4"):
    store.add_recommendation({
        "id": rec_id, "type": "staff", "zone_id": "main_stage", "priority": "high", "status": "pending",
        "title": "Mută-te la Main Stage", "reason": "test", "data_used": {}, "created_at": now_iso(),
        "action": {"kind": "staff", "from_zone_id": "gate_main", "to_zone_id": "main_stage", "security": 4, "duration_min": 60},
    })
    engine.decide(store, rec_id, "approved")
    return rec_id


def test_sarcina_din_decizie_aprobata_si_confirmare_in_decision_log():
    store = MemoryStore()
    c = _open_client(store)
    rec_id = _approved_staff_rec(store)

    tasks = c.get("/api/staff/tasks", params={"zone_id": "main_stage", "role": "paza"}).json()
    assert len(tasks) == 1
    t = tasks[0]
    assert t["id"] == f"task_{rec_id}" and t["status"] == "pending"
    assert "Mută 4 agenți" in t["instruction"]

    # idempotent: a doua derivare dă aceeași sarcină
    assert c.get("/api/staff/tasks").json()[0]["id"] == t["id"]

    r = c.post(f"/api/staff/tasks/{t['id']}/ack", json={"by": "Ana"})
    assert r.status_code == 200
    body = r.json()
    assert body["duplicate"] is False and body["task"]["status"] == "confirmed"
    assert body["decision"]["kind"] == "task_confirmed" and body["decision"]["at"]
    assert body["decision"]["reaction_seconds"] is not None

    log = [d for d in store.list_decisions() if d.get("kind") == "task_confirmed"]
    assert len(log) == 1 and log[0]["rec_id"] == rec_id
    # a doua confirmare nu scrie a doua intrare
    again = c.post(f"/api/staff/tasks/{t['id']}/ack", json={"by": "Ana"}).json()
    assert again["duplicate"] is True
    assert len([d for d in store.list_decisions() if d.get("kind") == "task_confirmed"]) == 1


def test_sarcina_inexistenta_da_404():
    c = _open_client(MemoryStore())
    assert c.post("/api/staff/tasks/task_nu_exista/ack", json={}).status_code == 404


def test_contor_pct_si_delta_ajung_in_fuziune_si_emit_eveniment_public():
    store = MemoryStore()
    c = _open_client(store)
    r = c.post("/api/staff/counts", json={"zone_id": "bar_central", "pct": 85})
    assert r.status_code == 200
    out = r.json()
    assert out["pct"] == 85.0 and out["source"] == "staff_count"
    counts = engine.jget(store, engine.K_STAFF, {})
    assert counts["bar_central"]["people"] == out["people"]
    # fuziunea din prognoză vede contorul proaspăt
    assert "bar_central" in engine.build_ctx(store).staff_counts
    # delta pornește de la contorul proaspăt
    d = c.post("/api/staff/counts", json={"zone_id": "bar_central", "delta": 10}).json()
    assert d["people"] == out["people"] + 10
    assert any(e["type"] == "zone.updated" and e["data"].get("zone_id") == "bar_central"
               for e in store.list_events(audience="public"))


def test_contor_cu_client_id_nu_se_aplica_de_doua_ori():
    store = MemoryStore()
    c = _open_client(store)
    body = {"zone_id": "bar_central", "delta": 5, "client_id": CID}
    first = c.post("/api/staff/counts", json=body).json()
    again = c.post("/api/staff/counts", json=body).json()
    assert first["duplicate"] is False and again["duplicate"] is True
    assert again["people"] == first["people"]


def test_contor_validare_si_zona_inexistenta():
    c = _open_client(MemoryStore())
    assert c.post("/api/staff/counts", json={"zone_id": "bar_central"}).status_code == 422
    assert c.post("/api/staff/counts", json={"zone_id": "bar_central", "delta": 1, "pct": 5}).status_code == 422
    assert c.post("/api/staff/counts", json={"zone_id": "nu_exista", "delta": 1}).status_code == 404


def test_raport_privat_nu_apare_in_starea_publica():
    store = MemoryStore()
    c = _open_client(store)
    r = c.post("/api/staff/report", json={"text": "Persoană leșinată lângă bar", "zone_id": "bar_central",
                                           "template": "medical", "client_id": CID})
    assert r.status_code == 200
    inc_id = r.json()["incident"]["id"]
    assert r.json()["incident"]["private"] is True
    public = c.get("/api/state").json()
    assert inc_id not in [i["id"] for i in public["incidents"]]
    assert inc_id not in str(public["incidents"])
    assert any(i["id"] == inc_id for i in store.list_incidents(include_private=True))


def test_raport_duplicat_ignorat_prin_client_id():
    store = MemoryStore()
    c = _open_client(store)
    payload = {"text": "Aglomerație la poartă", "zone_id": "gate_main", "template": "aglomeratie", "client_id": CID}
    first = c.post("/api/staff/report", json=payload).json()
    second = c.post("/api/staff/report", json=payload).json()
    assert first["duplicate"] is False and second["duplicate"] is True
    assert first["incident"]["id"] == second["incident"]["id"]
    total = sum(1 for i in store.list_incidents(include_private=True) if i.get("source") == "triage")
    assert total == 1


def test_trei_rapoarte_offline_ajung_o_singura_data_dupa_reconectare():
    store = MemoryStore()
    c = _open_client(store)
    queue = [
        {"text": "Obiect găsit la intrare", "zone_id": "gate_main", "template": "obiect", "client_id": f"{CID}-a"},
        {"text": "Toaletă defectă", "zone_id": "food_court_nord", "template": "tehnic", "client_id": f"{CID}-b"},
        {"text": "Ceartă lângă scenă", "zone_id": "main_stage", "template": "cearta", "client_id": f"{CID}-c"},
    ]
    for item in queue:  # prima sincronizare
        assert c.post("/api/staff/report", json=item).json()["duplicate"] is False
    for item in queue:  # reluare după reconectare: nimic nou
        assert c.post("/api/staff/report", json=item).json()["duplicate"] is True
    assert len([i for i in store.list_incidents(include_private=True) if i.get("source") == "triage"]) == 3


def test_auth_401_fara_token_403_rol_gresit_200_cu_staff():
    store = MemoryStore()
    c = _secured(store)
    assert c.get("/api/staff/tasks").status_code == 401
    assert c.post("/api/staff/counts", json={"zone_id": "bar_central", "delta": 1}).status_code == 401
    wrong = issue_token(c.app.state.token_secret, "public", 3600)
    assert c.get("/api/staff/tasks", headers={"Authorization": f"Bearer {wrong}"}).status_code == 403
    token = _staff_token(c)
    assert c.get("/api/staff/tasks", headers={"Authorization": f"Bearer {token}"}).status_code == 200


def test_pagina_staff_fara_build_afiseaza_mesaj(monkeypatch, tmp_path):
    from routers import staff as staff_router
    monkeypatch.setattr(staff_router, "STAFF_PAGE", tmp_path / "lipsa.html")
    resp = staff_router.staff_page()
    assert resp.status_code == 503 and b"npm.cmd run build" in resp.body
