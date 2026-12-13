"""Operații publice (participant): alocare, rută, planuri anonime cu k-anonimitate, cerere discretă de ajutor."""
from __future__ import annotations

import math
import re
import time
from typing import Any

from app.store import StateStore, now_iso

from . import config as C
from .allocation import allocate, people_per_request
from .engine import OPS_LOCK, OpsError, build_ctx, compliance_state, jget, jset, new_id, K_ALLOC, penetration
from .forecast import forecast_all
from .geo import density_at, norm_text, route

_CTRL = re.compile(r"[\x00-\x1f\x7f]")


def clean_text(text: str | None, limit: int) -> str:
    return _CTRL.sub(" ", text or "").strip()[:limit]


# ---------- alocare ----------
def allocate_for(store: StateStore, need: str, from_zone: str | None, client_id: str | None = None,
                 record: bool = True, now: float | None = None) -> dict[str, Any]:
    with OPS_LOCK:
        ts = time.time() if now is None else now
        zones = store.list_zones()
        if from_zone and not any(z["id"] == from_zone for z in zones):
            raise OpsError(404, "Zona de pornire nu există.")
        ctx = build_ctx(store)
        fmap = {f["zone_id"]: f for f in forecast_all(ctx)}
        log = [e for e in jget(store, K_ALLOC, []) if e[1] > ts - C.ALLOC_WINDOW_S]
        counts: dict[str, int] = {}
        for zid, _t in log:
            counts[zid] = counts.get(zid, 0) + 1
        ppr = people_per_request(compliance_state(store)["rate"], penetration(store))
        res = allocate(need, from_zone, zones, fmap, counts, ppr, client_id or f"anon-{len(log)}")
        if res is None:
            raise OpsError(404, "Nu există o zonă potrivită pentru această nevoie.")
        if record:
            log.append([res["zone_id"], ts])
            jset(store, K_ALLOC, log[-3000:])
        res["window_allocations"] = counts.get(res["zone_id"], 0) + (1 if record else 0)
        res["computed_at"] = now_iso()
        res["people_per_request"] = round(ppr, 2)
        return res


def public_route(store: StateStore, src: str, dst: str) -> dict[str, Any]:
    zones = store.list_zones()
    r = route(zones, src, dst, dispatch=False)
    if r is None:
        raise OpsError(404, "Zonă necunoscută.")
    names = {z["id"]: z.get("name", z["id"]) for z in zones}
    return {"from_zone": src, "to_zone": dst, "path": r["path"], "names": [names[p] for p in r["path"]],
            "distance_m": r["distance_m"], "minutes": r["minutes"], "avoids_emergency_corridor": True}


# ---------- planuri ----------
def save_plan(store: StateStore, client_id: str, slot_ids: list[str], zone_id: str | None) -> None:
    known = {a["id"] for a in store.list_lineup()}
    ids = [s for s in dict.fromkeys(slot_ids) if s in known][:20]
    store.upsert_plan(client_id, {"slot_ids": ids, "zone_id": zone_id})


def plans_summary(plans: list[dict], lineup: list[dict]) -> dict[str, Any]:
    """Agregat public: grupurile sub MIN_GROUP sunt ascunse (k-anonimitate)."""
    names = {a["id"]: a["name"] for a in lineup}
    by_artist: dict[str, int] = {}
    by_zone: dict[str, int] = {}
    for p in plans:
        for s in set(p.get("slot_ids") or []):
            by_artist[s] = by_artist.get(s, 0) + 1
        if p.get("zone_id"):
            by_zone[p["zone_id"]] = by_zone.get(p["zone_id"], 0) + 1
    hidden = sum(1 for n in by_artist.values() if n < C.MIN_GROUP) + sum(1 for n in by_zone.values() if n < C.MIN_GROUP)
    return {
        "k_min": C.MIN_GROUP,
        "total_plans": len(plans) if len(plans) >= C.MIN_GROUP else None,
        "by_artist": {k: {"name": names.get(k, k), "count": n} for k, n in sorted(by_artist.items()) if n >= C.MIN_GROUP},
        "by_zone": {k: n for k, n in sorted(by_zone.items()) if n >= C.MIN_GROUP},
        "hidden_groups": hidden,
    }


# ---------- ajutor discret ----------
def eta_interval(eta: int | None) -> tuple[int | None, int | None]:
    """Interval ETA (minute) în jurul estimării; (None, None) dacă nu există estimare."""
    if eta is None:
        return None, None
    return max(0, math.floor(eta * C.HELP_ETA_LOW)), math.ceil(eta * C.HELP_ETA_HIGH)


def create_help(store: StateStore, zone_id: str | None, kind: str, note: str | None) -> dict[str, Any]:
    from .triage import dispatch_for  # evită import circular

    zone_id = zone_id or None  # fără zonă: cerere „nepartajată" (fără dispecerat, fără ETA)
    with OPS_LOCK:
        zone = None
        if zone_id is not None:
            zone = store.get_zone(zone_id)
            if zone is None:
                raise OpsError(404, "Zona nu există.")
        zone_name = zone.get("name", zone_id) if zone else "zonă nepartajată"
        disp = dispatch_for(store, zone_id) if zone_id else None
        eta = math.ceil(disp["eta_min"]) if disp and disp.get("eta_min") is not None else None
        eta_lo, eta_hi = eta_interval(eta)
        safe_note = clean_text(note, 200)
        req = store.add_help_request({"kind": kind, "zone_id": zone_id, "note": safe_note, "status": "new", "eta_min": eta})
        itype = "medical" if kind == "medical" else ("security" if kind == "security" else "help_request")
        inc = store.add_incident({
            "id": new_id("inc"), "type": itype, "severity": "critical" if kind == "medical" else "warning",
            "title": f"Cerere de ajutor ({kind}) la {zone_name}", "description": safe_note,
            "affected_zone_id": zone_id, "timestamp": now_iso(), "resolved": False,
            "private": True, "source": "help", "triage": {"keywords": [], "reporter": "participant", "reports": 1,
                                                           "suggested_actions": [], "dispatch": disp},
        })
        store.append_event("help.created", "admin", {"help_id": req["id"], "incident_id": inc["id"], "zone_id": zone_id,
                                                      "kind": kind, "eta_min": eta})
        return {"ok": True, "request_id": req["id"], "zone_id": zone_id, "zone": zone.get("name") if zone else None,
                "eta_minutes": eta, "eta_low": eta_lo, "eta_high": eta_hi,
                "message": ("Cererea ta a ajuns la organizatori. Rămâi în zona aleasă; un membru al echipei ajunge la tine."
                            if zone_id else "Cererea ta a ajuns la organizatori. Alege o zonă ca să putem trimite ajutorul acolo.")}
