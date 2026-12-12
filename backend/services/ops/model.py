"""Modelul de ocupare: ținte din program/prior, efecte, relaxare. Funcții pure, deterministe."""
from __future__ import annotations

import math
import random
from typing import Any, Callable

from . import config as C
from .geo import thresholds, zone_area

# ---------- timp ----------
def hhmm(s: str) -> int:
    h, _, m = (s or "00:00").partition(":")
    return (int(h) * 60 + int(m or 0)) % C.DAY_MIN


def fmt_clock(minutes: int) -> str:
    m = int(minutes) % C.DAY_MIN
    return f"{m // 60:02d}:{m % 60:02d}"


# ---------- program ----------
def delay_of(a: dict) -> int:
    d = a.get("delay_minutes")
    if d:
        return int(d)
    return {"delayed_15m": 15, "delayed_30m": 30}.get(a.get("status", ""), 0)


def contracted_start(a: dict) -> str:
    return a.get("start_time_contracted") or a["start_time"]


def contracted_end(a: dict) -> str:
    return a.get("end_time_contracted") or a["end_time"]


def window(a: dict) -> tuple[int, int]:
    """(start, sfârșit) efective în minute; `start_time` poate include deja întârzierea doar dacă
    există `start_time_contracted` (scenariul vechi), deci întârzierea se adaugă o singură dată la ora contractată."""
    s = hhmm(contracted_start(a)) + delay_of(a)
    e = hhmm(contracted_end(a)) + delay_of(a)
    if e <= s:
        e += C.DAY_MIN
    return s, e


def window_factor(a: dict, t: int) -> float:
    """Cât din atractivitatea artistului se simte la momentul t: pre-ramp 30 min, plin, final, ieșire."""
    if a.get("status") == "cancelled":
        return 0.0
    s, e = window(a)
    dur = e - s
    d = (t - s) % C.DAY_MIN
    if d < dur:
        return 1.0 if dur - d > 10 else 0.7
    before = (s - t) % C.DAY_MIN
    if 0 < before <= 30:
        return 0.55 + 0.45 * (1 - before / 30)
    if d - dur < 10:
        return 0.35
    return 0.0


def stage_program_pct(stage_id: str, lineup: list[dict], t: int) -> float:
    best = 10.0
    for a in lineup:
        if a.get("stage_id") == stage_id:
            best = max(best, float(a.get("crowd_draw_index", 0)) * 100 * 0.97 * window_factor(a, t))
    return best


def prior_pct(kind: str, t: int) -> float:
    """Interpolare liniară ciclică (24 h) pe punctele curbei de prior."""
    pts = sorted((x % C.DAY_MIN, y) for x, y in (C.PRIOR_CURVES.get(kind) or C.PRIOR_CURVES["food"]))
    m = t % C.DAY_MIN
    ext = [(pts[-1][0] - C.DAY_MIN, pts[-1][1])] + pts + [(pts[0][0] + C.DAY_MIN, pts[0][1])]
    for (x0, y0), (x1, y1) in zip(ext, ext[1:]):
        if x0 <= m <= x1 and x1 > x0:
            return y0 + (y1 - y0) * (m - x0) / (x1 - x0)
    return pts[0][1]


def ambient_pct(zones: list[dict], lineup: list[dict], t: int) -> float:
    st = [stage_program_pct(z["id"], lineup, t) for z in zones if z.get("type") == "stage"]
    return sum(st) / len(st) if st else 30.0


def program_target(z: dict, zones: list[dict], lineup: list[dict], t: int) -> tuple[float, list[str]]:
    """Ținta „din program + prior” pentru zona z la momentul t, cu sursele folosite."""
    typ = z.get("type", "stage")
    if typ == "stage":
        w = C.PRIOR_STAGE_WEIGHT
        return (1 - w) * stage_program_pct(z["id"], lineup, t) + w * prior_pct("stage", t), [
            "program + atractivitate artiști", "prior ediția anterioară"]
    amb = ambient_pct(zones, lineup, t)
    if typ == "service":
        return 8 + 0.12 * amb, ["prior ediția anterioară", "program + atractivitate artiști"]
    w = C.PRIOR_OTHER_WEIGHT
    kind = typ if typ in C.PRIOR_CURVES else "food"
    return w * prior_pct(kind, t) + (1 - w) * min(100.0, amb * 1.1), ["prior ediția anterioară", "program + atractivitate artiști"]


def intent_target(z: dict, lineup: list[dict], plans: list[dict], t: int, penetration: float) -> tuple[float | None, int]:
    """Intenții din aplicație: doar grupuri >= MIN_GROUP, extrapolate cu penetrarea. -> (pct | None, n)."""
    if z.get("type") != "stage":
        return None, 0
    best_n = 0
    for a in lineup:
        if a.get("stage_id") != z["id"] or window_factor(a, t) < 0.5:
            continue
        n = sum(1 for p in plans if a["id"] in (p.get("slot_ids") or []))
        best_n = max(best_n, n)
    if best_n < C.MIN_GROUP:
        return None, best_n
    people = best_n / max(penetration, 0.01)
    return min(110.0, people / max(1, z.get("max_capacity_people", 1)) * 100), best_n


# ---------- efecte ----------
def effect_value(e: dict, t: int, *, sim: bool = False) -> float:
    delta = e.get("sim_delta_pct", e["delta_pct"]) if sim else e["delta_pct"]
    s, ramp, dur = e["start_min"], max(1, e.get("ramp_min", C.EFFECT_RAMP_MIN)), e["duration_min"]
    if t <= s:
        return 0.0
    if t < s + ramp:
        return delta * (t - s) / ramp
    if t <= s + dur:
        return delta
    if t < s + dur + ramp:
        return delta * (1 - (t - s - dur) / ramp)
    return 0.0


def effects_at(effects: list[dict], zone_id: str, t: int, *, sim: bool = False) -> float:
    return sum(effect_value(e, t, sim=sim) for e in effects if e.get("zone_id") == zone_id)


# ---------- dinamică ----------
def alpha(step: int = C.STEP_MIN) -> float:
    return 1 - math.exp(-step / C.TAU_MIN)


def clamp(x: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, x))


def hidden_offset(seed: int, zone_id: str) -> float:
    """Abaterea ascunsă a „realității” simulate față de model (± 6 p.p.), stabilă per zonă și seed."""
    return random.Random(f"hid:{seed}:{zone_id}").uniform(-6.0, 6.0)


def noise(seed: int, zone_id: str, t: int) -> float:
    return random.Random(f"noise:{seed}:{zone_id}:{t}").uniform(-2.0, 2.0)


def hidden_compliance(seed: int) -> float:
    """Rata reală (ascunsă) de respectare din simulare, în [0,45; 0,75]."""
    return random.Random(f"comp:{seed}").uniform(0.45, 0.75)


def advance_zones(zones: list[dict], lineup: list[dict], effects: list[dict], t: int, seed: int) -> dict[str, float]:
    """Un pas de 5 min al „realității” simulate: id zonă -> ocupare observată la t+5 (0..100)."""
    out: dict[str, float] = {}
    t2 = t + C.STEP_MIN
    a = alpha()
    for z in zones:
        if z.get("status") == "closed":
            continue
        free = clamp(float(z.get("capacity_percent", 0)) - effects_at(effects, z["id"], t, sim=True), 0, 110)
        tgt, _ = program_target(z, zones, lineup, t2)
        free2 = free + a * (tgt + hidden_offset(seed, z["id"]) - free) + noise(seed, z["id"], t2)
        out[z["id"]] = clamp(free2 + effects_at(effects, z["id"], t2, sim=True), 0, 100)
    return out


def project(
    z: dict, zones: list[dict], lineup: list[dict], effects: list[dict], t: int, now_pct: float,
    steps: int = 18, target_fn: Callable[[dict, int], float] | None = None,
) -> list[float]:
    """Ocuparea prognozată la t+5k (k=1..steps), fără zgomot și fără abaterea ascunsă."""
    free = clamp(now_pct - effects_at(effects, z["id"], t), 0, 110)
    a = alpha()
    pts: list[float] = []
    for k in range(1, steps + 1):
        tk = t + C.STEP_MIN * k
        tgt = target_fn(z, tk) if target_fn else program_target(z, zones, lineup, tk)[0]
        free = free + a * (tgt - free)
        pts.append(clamp(free + effects_at(effects, z["id"], tk), 0, 110))
    return pts
