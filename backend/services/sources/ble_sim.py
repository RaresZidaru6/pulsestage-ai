"""Sursa BLE simulată: contoare pe 2 zone, cu întârziere (60–120 s) și zgomot gaussian determinist.

Funcții pure. Feed-ul este istoricul de ocupare al zonei (snapshot-urile tick-urilor). Sursa e mereu
marcată „simulat”. Dacă nu mai există date mai noi de `STALE_AFTER_MIN` minute, sursa e „inactivă":
prognoza o ignoră și intervalul se lărgește.
"""
from __future__ import annotations

import bisect
import random
from typing import Any, Iterable

KIND = "ble_sim"
LABEL = "BLE (simulat)"
DEFAULT_ZONES: tuple[str, ...] = ("food_court_nord", "bar_central")  # rezervă dacă zonele nu declară `sources`
DELAY_MIN_S, DELAY_MAX_S = 60, 120
NOISE_SIGMA_PP = 2.0             # zgomot gaussian (p.p.)
STALE_AFTER_MIN = 5              # fără date mai noi de atâta => inactivă
FUSION_WEIGHT = 0.25             # sub ponderea contoarelor staff (0,5): BLE e mai puțin de încredere
DOWN_EXTRA_HALF_WIDTH_PP = 3.0   # lărgirea intervalului când sursa e inactivă


def _clamp(x: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, x))


def _declares(zone: dict) -> bool:
    for s in zone.get("sources") or []:
        if s == KIND or (isinstance(s, dict) and s.get("kind") == KIND):
            return True
    return False


def ble_zone_ids(zones: Iterable[dict]) -> list[str]:
    """Zonele cu sursă BLE: cele care declară `sources` cu `ble_sim`; altfel rezerva din cod (dacă există)."""
    zones = list(zones)
    declared = [z["id"] for z in zones if _declares(z)]
    if declared:
        return declared
    ids = {z["id"] for z in zones}
    return [zid for zid in DEFAULT_ZONES if zid in ids]


def delay_seconds(seed: int, zone_id: str) -> int:
    """Întârzierea contorului, în secunde, stabilă per (seed, zonă), în [60, 120]."""
    return random.Random(f"ble_delay:{seed}:{zone_id}").randint(DELAY_MIN_S, DELAY_MAX_S)


def noise_pp(seed: int, zone_id: str, t_min: float) -> float:
    return random.Random(f"ble_noise:{seed}:{zone_id}:{t_min}").gauss(0.0, NOISE_SIGMA_PP)


def interp_pct(points: list[tuple[float, float]], at: float) -> float:
    """Ocuparea la momentul `at` (minute), interpolată liniar; `points` sortate crescător după minut, nevide."""
    if at <= points[0][0]:
        return points[0][1]
    if at >= points[-1][0]:
        return points[-1][1]
    clocks = [p[0] for p in points]
    i = bisect.bisect_right(clocks, at)
    (t0, p0), (t1, p1) = points[i - 1], points[i]
    return p0 + (p1 - p0) * (at - t0) / (t1 - t0)


def reading(points: list[tuple[float, float]], zone_id: str, seed: int, t_min: float) -> dict[str, Any]:
    """Citirea contorului BLE la `t_min`: ocuparea de acum `delay` secunde + zgomot, plus starea feed-ului.

    Deterministă: aceleași `points`, `seed` și `t_min` dau aceeași citire. `pct` e None dacă nu există date.
    """
    d = delay_seconds(seed, zone_id)
    if not points:
        return {"pct": None, "delay_s": d, "last_seen_clock_min": None, "stale": True, "simulated": True}
    last = points[-1][0]
    at = t_min - d / 60.0
    pct = interp_pct(points, at) + noise_pp(seed, zone_id, t_min)
    return {
        "pct": round(_clamp(pct, 0.0, 110.0), 2), "delay_s": d, "last_seen_clock_min": last,
        "stale": (t_min - last) > STALE_AFTER_MIN, "simulated": True,
    }


def fuse(observed_pct: float, rd: dict[str, Any] | None) -> float:
    """Fuziune ponderată; ignoră citirile inactive sau fără valoare."""
    if not rd or rd.get("stale") or rd.get("pct") is None:
        return observed_pct
    w = FUSION_WEIGHT
    return (1 - w) * observed_pct + w * float(rd["pct"])


def status(zone_ids: list[str], readings: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Starea sursei pentru raportare (`sources`): activă, parțială sau inactivă."""
    stale = [z for z in zone_ids if (readings.get(z) or {}).get("stale", True)]
    if not zone_ids or len(stale) == len(zone_ids):
        state = "inactiv"
    elif stale:
        state = "parțial"
    else:
        state = "activ"
    seen = [r["last_seen_clock_min"] for r in readings.values() if r.get("last_seen_clock_min") is not None]
    return {
        "id": KIND, "kind": KIND, "label": LABEL, "simulated": True, "status": state,
        "zones": list(zone_ids), "stale_zones": stale, "delay_s_range": [DELAY_MIN_S, DELAY_MAX_S],
        "last_seen_clock_min": max(seen) if seen else None,
    }
