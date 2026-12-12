"""Logica scenariilor de admin și a metricilor de zonă (mutată din main.py, neschimbată)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.store import StateStore, now_iso


def compute_zone_metrics(zone: dict[str, Any], new_cap: int) -> dict[str, Any]:
    if zone.get("status") == "closed":
        return {"capacity_percent": new_cap, "wait_time_minutes": 0, "status": "closed"}
    clamped = max(0, min(100, int(new_cap)))
    ztype = zone.get("type", "stage")
    if ztype in ("bar", "food"):
        wait = round((clamped / 100) * 25 + (8 if clamped > 80 else 0))
    elif ztype == "stage":
        wait = round((clamped - 70) * 0.6) if clamped > 75 else round(clamped * 0.05)
    else:
        wait = 5 if clamped > 60 else 0
    status = "crowded" if clamped >= 80 else "open"
    return {"capacity_percent": clamped, "wait_time_minutes": wait, "status": status}


def new_incident_id() -> str:
    return f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}"


def update_zone(store: StateStore, zone_id: str, capacity_percent: int | None, wait_time_minutes: int | None, status: str | None) -> None:
    z = store.get_zone(zone_id)
    if z is None:
        return
    next_status = status if status is not None else z.get("status", "open")
    cap = capacity_percent if capacity_percent is not None else z.get("capacity_percent", 0)
    if next_status == "closed":
        store.save_zone({**z, "status": "closed", "capacity_percent": cap, "wait_time_minutes": 0})
    else:
        metrics = compute_zone_metrics({**z, "status": next_status}, cap)
        if wait_time_minutes is not None:
            metrics["wait_time_minutes"] = wait_time_minutes
        store.save_zone({**z, **metrics})


def saturate_main(store: StateStore) -> None:
    for z in store.list_zones():
        if z.get("id") == "main_stage":
            store.save_zone({**z, **compute_zone_metrics({**z, "status": "open"}, 95)})
        elif z.get("id") == "bar_central":
            store.save_zone({**z, **compute_zone_metrics({**z, "status": "open"}, 91)})
    store.add_incident({
        "id": new_incident_id(), "type": "crowd_advisory", "severity": "critical",
        "title": "Capacitate Critică (95%) la Main Stage",
        "description": "Flux masiv înainte de headliner. Redirecționare spre Techno Tent și Chill Garden.",
        "affected_zone_id": "main_stage", "timestamp": now_iso(), "resolved": False,
        "private": False, "source": "scenario",
    })


def weather_alert(store: StateStore) -> None:
    for z in store.list_zones():
        if z.get("id") == "main_stage":
            store.save_zone({**z, "status": "closed", "capacity_percent": 12, "wait_time_minutes": 0})
        elif z.get("id") == "techno_tent":
            store.save_zone({**z, **compute_zone_metrics({**z, "status": "open"}, 94)})
    store.add_incident({
        "id": new_incident_id(), "type": "weather_alert", "severity": "critical",
        "title": "ALERTĂ METEO: Rafale de ploaie pe Main Stage",
        "description": "Main Stage este suspendată temporar. Adăpostiți-vă în Techno Tent (acoperit).",
        "affected_zone_id": "main_stage", "timestamp": now_iso(), "resolved": False,
        "private": False, "source": "scenario",
    })


def headliner_delay(store: StateStore) -> None:
    # Comportament existent păstrat (start_time/end_time mutate); contractul nou
    # (doar delay_minutes) e tratat în add-ops-engine.
    for art in store.list_lineup():
        if art.get("is_headliner") and art.get("stage_id") == "main_stage":
            store.save_artist({
                **art, "status": "delayed_30m", "delay_minutes": 30,
                "start_time": "22:30", "end_time": "00:30",
            })
    store.add_incident({
        "id": new_incident_id(), "type": "schedule_change", "severity": "warning",
        "title": "HEADLINER DELAY: SOLARIS întârzie 30 min",
        "description": "Show-ul SOLARIS pe Main Stage a fost reprogramat pentru 22:30 - 00:30.",
        "affected_zone_id": "main_stage", "timestamp": now_iso(), "resolved": False,
        "private": False, "source": "scenario",
    })


def simulator_tick(store: StateStore, zones: list[dict[str, Any]] | None) -> None:
    # Actualizăm DOAR ocuparea, zonă cu zonă.
    updates = {z["id"]: z for z in (zones or []) if isinstance(z, dict) and "id" in z}
    for z in store.list_zones():
        u = updates.get(z.get("id"))
        if not u or z.get("status") == "closed":
            continue
        cap = u.get("capacity_percent", z.get("capacity_percent", 0))
        store.save_zone({**z, **compute_zone_metrics(z, cap)})
