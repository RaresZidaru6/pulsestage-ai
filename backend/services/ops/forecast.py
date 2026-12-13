"""Prognoza pe zonă (+15/+30/+60), calibrarea (MAE, bias) și fuziunea contoarelor staff. Funcții pure."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from ..sources import ble_sim
from . import config as C
from .geo import density_at, level_for, people_at, thresholds, zone_area, zone_staff
from .model import clamp, fmt_clock, intent_target, program_target, project


@dataclass
class ForecastCtx:
    zones: list[dict]
    lineup: list[dict]
    plans: list[dict]
    effects: list[dict]
    clock_min: int
    bias: dict[str, float] = field(default_factory=dict)       # zone_id -> bias (pred - real), p.p.
    mae: dict[str, float] = field(default_factory=dict)        # zone_id -> MAE corectat
    trend: dict[str, list[float]] = field(default_factory=dict)
    staff_counts: dict[str, dict] = field(default_factory=dict)  # zone_id -> {"people", "clock_min"}
    penetration: float = C.DEFAULT_PENETRATION
    staff_weight: float = C.STAFF_COUNT_WEIGHT
    updated_at: str = ""
    seed: int = 42
    ble: dict[str, dict] = field(default_factory=dict)          # zone_id -> citire BLE simulată (services.sources.ble_sim)


# ---------- calibrare ----------
def _mean(xs: list[float]) -> float:
    return sum(xs) / len(xs) if xs else 0.0


def calibration(log: list[dict]) -> dict[str, Any]:
    """Din intrările rezolvate (pred vs actual): MAE brut, MAE după corecția de bias, bias pe zonă."""
    per: dict[str, list[tuple[int, float]]] = {}
    for e in log:
        if e.get("actual") is None or e.get("pred") is None:
            continue
        per.setdefault(e["zone_id"], []).append((int(e.get("target_clock") or 0), float(e["pred"]) - float(e["actual"])))
    zones: dict[str, dict] = {}
    all_raw: list[float] = []
    all_cor: list[float] = []
    for zid, items in per.items():
        errs = [x for _, x in sorted(items)]
        win = errs[-C.CALIBRATION_WINDOW:]
        cor: list[float] = []
        for i, err in enumerate(errs):
            prev = errs[max(0, i - C.BIAS_WINDOW):i]
            b = clamp(_mean(prev), -C.BIAS_LIMIT_PP, C.BIAS_LIMIT_PP) if prev else 0.0
            cor.append(err - b)
        cwin = cor[-C.CALIBRATION_WINDOW:]
        bias = clamp(_mean(errs[-C.BIAS_WINDOW:]), -C.BIAS_LIMIT_PP, C.BIAS_LIMIT_PP)
        zones[zid] = {
            "n": len(win), "mae": round(_mean([abs(x) for x in win]), 2),
            "mae_corrected": round(_mean([abs(x) for x in cwin]), 2), "bias": round(bias, 2),
        }
        all_raw += [abs(x) for x in win]
        all_cor += [abs(x) for x in cwin]
    return {
        "n": len(all_raw), "mae": round(_mean(all_raw), 2) if all_raw else None,
        "mae_corrected": round(_mean(all_cor), 2) if all_cor else None,
        "window": C.CALIBRATION_WINDOW, "bias_limit_pp": C.BIAS_LIMIT_PP, "zones": zones,
    }


# ---------- fuziune contoare staff (2.3) ----------
def fuse_staff_count(
    observed_pct: float, zone: dict, count: dict | None, clock_min: int, weight: float = C.STAFF_COUNT_WEIGHT,
) -> tuple[float, bool]:
    """Dacă există un contor manual recent (< 10 min), ajustează ocuparea observată cu pondere configurabilă."""
    if not count or not zone.get("max_capacity_people"):
        return observed_pct, False
    age = clock_min - int(count.get("clock_min", -10**9))
    if age < 0 or age > C.STAFF_COUNT_MAX_AGE_MIN:
        return observed_pct, False
    count_pct = clamp(float(count["people"]) / zone["max_capacity_people"] * 100, 0, 110)
    w = clamp(weight, 0.0, 1.0)
    return (1 - w) * observed_pct + w * count_pct, True


# ---------- prognoză ----------
def _half_width(h: int, has_intent: bool, mae: float, extra: float = 0.0) -> float:
    base = (4 + 0.12 * h) if has_intent else (6 + 0.20 * h)
    return base + 0.5 * mae + extra


def _interval_fields(z: dict, now_pct: float, hw_now: float) -> dict[str, Any]:
    """Adăugiri v2: intervalul valorii curente, pragul critic (%) și intervalul de așteptare."""
    lo, hi = max(0.0, now_pct - hw_now), min(110.0, now_pct + hw_now)
    _, crit = thresholds(z)
    mc = float(z.get("max_capacity_people") or 0)
    crit_pct = round(crit * zone_area(z) / mc * 100, 1) if mc > 0 else None
    wait = z.get("wait_time_minutes")
    wl = wh = None
    if wait is not None:
        rel = min(0.5, hw_now / max(now_pct, 1.0))  # interval relativ, cel mult 50 %
        wl, wh = round(max(0.0, float(wait) * (1 - rel)), 1), round(float(wait) * (1 + rel), 1)
    return {"now_low": round(lo, 1), "now_high": round(hi, 1), "critical_pct": crit_pct, "wait_low": wl, "wait_high": wh}


def forecast_zone(z: dict, ctx: ForecastCtx) -> dict[str, Any]:
    zid, t = z["id"], ctx.clock_min
    observed = float(z.get("capacity_percent", 0))
    now_pct, fused = fuse_staff_count(observed, z, ctx.staff_counts.get(zid), t, ctx.staff_weight)
    _, crit = thresholds(z)
    # BLE simulat: citire fuzionată dacă e fresh; dacă e inactivă, e ignorată și intervalul se lărgește
    rd = ctx.ble.get(zid)
    ble_down = rd is not None and bool(rd.get("stale", True))
    ble_used = rd is not None and not ble_down and rd.get("pct") is not None
    if ble_used:
        now_pct = ble_sim.fuse(now_pct, rd)
    extra = ble_sim.DOWN_EXTRA_HALF_WIDTH_PP if ble_down else 0.0
    base = {
        "zone_id": zid, "name": z.get("name", zid), "map_label": z.get("map_label") or None, "type": z.get("type", "stage"),
        "status": z.get("status", "open"), "now_pct": round(now_pct, 1), "people": int(round(people_at(z, now_pct))),
        "density": density_at(z, now_pct), "level": level_for(z, now_pct), "wait_time_minutes": z.get("wait_time_minutes"),
        "staff": zone_staff(z) or None, "trend": [round(x, 1) for x in (ctx.trend.get(zid) or [])][-3:] or [round(now_pct, 1)],
        "updated_at": ctx.updated_at,
    }
    if z.get("status") == "closed":
        base["time_to_critical_min"] = None
        base.update(_interval_fields(z, now_pct, 0.0))
        base["forecast"] = [
            {"horizon_min": h, "at": fmt_clock(t + h), "pct": round(now_pct, 1), "low": round(now_pct, 1), "high": round(now_pct, 1),
             "density": density_at(z, now_pct), "level": "closed", "sources": ["zonă închisă"]} for h in C.HORIZONS]
        return base

    intent_used = {"v": False}

    def target(zz: dict, tk: int) -> float:
        tgt, _ = program_target(zz, ctx.zones, ctx.lineup, tk)
        ip, _n = intent_target(zz, ctx.lineup, ctx.plans, tk, ctx.penetration)
        if ip is not None:
            intent_used["v"] = True
            tgt = (1 - C.INTENT_WEIGHT) * tgt + C.INTENT_WEIGHT * ip
        return tgt

    pts = project(z, ctx.zones, ctx.lineup, ctx.effects, t, now_pct, 18, target)
    corr = -clamp(ctx.bias.get(zid, 0.0), -C.BIAS_LIMIT_PP, C.BIAS_LIMIT_PP)
    pts = [clamp(p + corr, 0, 110) for p in pts]

    has_effect = any(e.get("zone_id") == zid and e["start_min"] + e["duration_min"] + e.get("ramp_min", C.EFFECT_RAMP_MIN) > t
                     for e in ctx.effects)
    _, base_sources = program_target(z, ctx.zones, ctx.lineup, t)
    sources = list(base_sources)
    if intent_used["v"]:
        sources.append("intenții din aplicație")
    if has_effect:
        sources.append("efectul deciziilor aprobate")
    if abs(corr) >= 0.5:
        sources.append("corecție de bias din calibrare")
    if fused:
        sources.append("contoare staff")
    if ble_used:
        sources.append("BLE simulat (întârziat 1–2 min)")
    if ble_down:
        sources.append("BLE simulat inactiv (interval lărgit)")
    mae = ctx.mae.get(zid, 0.0)
    base.update(_interval_fields(z, now_pct, _half_width(0, intent_used["v"], mae, extra)))
    out: list[dict] = []
    for h in C.HORIZONS:
        pct = clamp(pts[h // C.STEP_MIN - 1], 0, 110)
        hw = _half_width(h, intent_used["v"], mae, extra)
        out.append({
            "horizon_min": h, "at": fmt_clock(t + h), "pct": round(pct, 1),
            "low": round(max(0.0, pct - hw), 1), "high": round(min(110.0, pct + hw), 1),
            "density": density_at(z, pct), "level": level_for(z, pct), "sources": sources,
        })
    # timp până la pragul critic (pas de 5 min, până la 90)
    ttc: float | None = None
    if base["level"] == "critical":
        ttc = 0
    else:
        for k, p in enumerate(pts, start=1):
            if people_at(z, p) / zone_area(z) >= crit:
                ttc = k * C.STEP_MIN
                break
    base["time_to_critical_min"] = ttc
    base["forecast"] = out
    return base


def forecast_all(ctx: ForecastCtx) -> list[dict]:
    return [forecast_zone(z, ctx) for z in ctx.zones]
