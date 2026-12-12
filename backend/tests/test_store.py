from app.store import MemoryStore, StateStore


def test_memory_store_implements_protocol():
    assert isinstance(MemoryStore(), StateStore)


def test_private_incidents_hidden_and_copies_isolated():
    s = MemoryStore()
    s.add_incident({"type": "help_request", "severity": "warning", "title": "x", "private": True})
    assert all(not i.get("private") for i in s.get_state()["incidents"])
    assert all(not i.get("private") for i in s.list_incidents())
    assert any(i.get("private") for i in s.list_incidents(include_private=True))
    z = s.get_zone("main_stage")
    z["capacity_percent"] = 1
    assert s.get_zone("main_stage")["capacity_percent"] != 1


def test_crud_and_reset():
    s = MemoryStore()
    z = s.get_zone("main_stage")
    s.save_zone({**z, "capacity_percent": 99})
    assert s.get_zone("main_stage")["capacity_percent"] == 99
    assert s.get_zone("nope") is None
    inc = s.add_incident({"type": "other", "severity": "info", "title": "t"})
    assert s.update_incident(inc["id"], {"resolved": True})["resolved"] is True
    assert s.update_incident("zzz", {}) is None
    s.upsert_plan("c1", {"slot_ids": ["art_03"]})
    s.upsert_plan("c1", {"slot_ids": ["art_07"]})
    assert s.list_plans() == [{"client_id": "c1", "slot_ids": ["art_07"]}]
    r = s.add_recommendation({"status": "pending"})
    assert s.list_recommendations("pending")[0]["id"] == r["id"]
    assert s.update_recommendation(r["id"], {"status": "approved"})["status"] == "approved"
    assert s.list_recommendations("pending") == []
    s.add_decision({"rec_id": r["id"]})
    s.add_help_request({"zone_id": "main_stage"})
    s.set_meta("k", "v")
    assert s.get_meta("k") == "v" and s.get_meta("none") is None
    e1 = s.append_event("help.created", "admin", {})
    e2 = s.append_event("zone.updated", "public", {})
    assert e2 > e1
    assert [e["id"] for e in s.list_events(after_id=e1)] == [e2]
    assert [e["id"] for e in s.list_events(audience="admin")] == [e1]
    s.reset()
    assert s.get_zone("main_stage")["capacity_percent"] == 68
    assert s.list_recommendations() == [] and s.list_help_requests() == []
