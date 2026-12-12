"""Alocare pe capacitate: scor = încărcare estimată la +15 min (inclusiv alocările din fereastră)
+ 1,5 × minute de mers + variație per utilizator. Funcții pure."""
from __future__ import annotations

import hashlib
from typing import Any

from . import config as C
from .geo import level_for, norm_text, route

NEEDS = {
    "food": "mâncare", "bar": "băuturi", "drink": "băuturi", "stage": "scenă", "toilets": "toalete", "quiet": "liniște",
}


def candidate_zones(need: str, zones: list[dict]) -> tuple[list[dict], bool]:
    """(zone candidate, date_limitate)."""
    if need == "food":
        return [z for z in zones if z.get("type") == "food"], False
    if need in ("bar", "drink"):
        return [z for z in zones if z.get("type") == "bar"], False
    if need == "stage":
        return [z for z in zones if z.get("type") == "stage"], False
    if need == "toilets":
        found = [z for z in zones if any(k in norm_text(a) for a in z.get("amenities", []) for k in ("toalet", "wc", "toilet"))]
        if found:
            return found, False
        return [z for z in zones if z.get("type") in ("food", "bar", "stage")], True  # fără date despre toalete
    if need == "quiet":
        return [z for z in zones if z.get("type") == "stage" or z.get("is_outdoor")], False
    return [], False


def user_jitter(user_key: str, zone_id: str) -> float:
    """Variație deterministă per (utilizator, zonă), în ± ALLOC_JITTER_PP."""
    h = int(hashlib.sha256(f"{user_key}|{zone_id}".encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
    return (h - 0.5) * 2 * C.ALLOC_JITTER_PP


def window_load_pct(zone: dict, count: int, people_per_request: float) -> float:
    cap = max(1, zone.get("max_capacity_people", 1))
    return count * people_per_request / cap * 100


def people_per_request(compliance: float, penetration: float) -> float:
    """1 cerere = 1 utilizator de aplicație = 1/penetrare persoane în public, din care `compliance` urmează sfatul."""
    return compliance / max(penetration, 0.01)


def allocate(
    need: str, from_zone: str | None, zones: list[dict], forecasts: dict[str, dict], window_counts: dict[str, int],
    ppr: float, user_key: str,
) -> dict[str, Any] | None:
    cands, limited = candidate_zones(need, zones)
    cands = [z for z in cands if z.get("status") != "closed" and z["id"] != from_zone]
    if not cands:
        return None
    scored: list[dict[str, Any]] = []
    for z in cands:
        f = forecasts.get(z["id"])
        base = f["forecast"][0]["pct"] if f else float(z.get("capacity_percent", 0))
        load = window_load_pct(z, window_counts.get(z["id"], 0), ppr)
        est = base + load
        r = route(zones, from_zone, z["id"]) if from_zone else None
        walk = r["minutes"] if r else 0.0
        score = est + C.WALK_WEIGHT * walk + user_jitter(user_key, z["id"])
        scored.append({
            "zone": z, "est_pct": round(est, 1), "walk_min": walk, "score": round(score, 2),
            "level": level_for(z, est), "route": r,
        })
    ok = [s for s in scored if s["level"] != "critical"]
    pool = ok or scored  # dacă toate sunt critice, alegem cel mai bun, marcat
    pool.sort(key=lambda s: (s["score"], s["zone"]["id"]))
    best = pool[0]
    z = best["zone"]
    alts = [{"zone_id": s["zone"]["id"], "name": s["zone"].get("name"), "score": s["score"], "est_pct": s["est_pct"],
             "walk_minutes": s["walk_min"], "level": s["level"]} for s in sorted(scored, key=lambda s: (s["score"], s["zone"]["id"])) if s is not best]
    return {
        "zone_id": z["id"], "name": z.get("name"), "map_label": z.get("map_label"), "need": need,
        "wait_time_minutes": z.get("wait_time_minutes"), "walk_minutes": best["walk_min"], "est_pct_15": best["est_pct"],
        "level_15": best["level"], "score": best["score"], "all_critical": not ok, "limited_data": limited,
        "route": best["route"]["path"] if best["route"] else None,
        "excluded": [s["zone"]["id"] for s in scored if s["level"] == "critical"],
        "alternatives": alts[:3],
    }
