"""Efectele deciziilor aprobate, ca funcții pure (folosite și de motor, și de simulare)."""
from __future__ import annotations

import uuid
from typing import Any

from . import config as C
from .model import fmt_clock, hhmm, hidden_compliance


def _fid() -> str:
    return f"fx_{uuid.uuid4().hex[:8]}"


def build_effects(rec: dict, zones_by_id: dict[str, dict], clock_min: int, seed: int, baseline_15: float | None = None,
                  fid=_fid, *, reality_compliance: float | None = None, penetration: float = 1.0) -> tuple[list[dict], list[str]]:
    """Efectele (pe zone) și descrierea lor pentru o recomandare aprobată.

    Doar simularea pasează `reality_compliance` (rata reală, 0..1) și `penetration` (0..1). Redirecționarea
    reală = rata reală × penetrare; implicit (None, 1.0) reproduce exact comportamentul anterior.
    """
    action = rec.get("action") or {}
    kind, zid = action.get("kind"), rec["zone_id"]
    out: list[dict] = []
    notes: list[str] = []
    zname = zones_by_id.get(zid, {}).get("name", zid)
    if kind == "redirect":
        dest = zones_by_id.get(action.get("to_zone_id"))
        full = action.get("full_delta_pct", action.get("delta_pct", 0))
        true_c = hidden_compliance(seed) if reality_compliance is None else reality_compliance
        true_c *= penetration  # „realitatea” simulată; modelul folosește rata estimată
        dur = action.get("duration_min", 30)
        out.append({"id": fid(), "rec_id": rec["id"], "kind": "redirect", "role": "source", "zone_id": zid,
                    "delta_pct": action["delta_pct"], "sim_delta_pct": full * true_c, "full_delta_pct": full,
                    "start_min": clock_min, "duration_min": dur, "baseline_15": baseline_15, "obs": None})
        gain = 0.0
        if dest:
            ratio = zones_by_id[zid]["max_capacity_people"] / max(1, dest["max_capacity_people"])
            gain = -action["delta_pct"] * ratio
            out.append({"id": fid(), "rec_id": rec["id"], "kind": "redirect", "role": "dest", "zone_id": dest["id"],
                        "delta_pct": gain, "sim_delta_pct": -full * true_c * ratio, "start_min": clock_min,
                        "duration_min": dur, "obs": {"skipped": True}})
        notes.append(f"efect modelat: {zname} {action['delta_pct']:+.1f} p.p. în ~{C.EFFECT_RAMP_MIN} min"
                     + (f", {dest['name']} {gain:+.1f} p.p." if dest else "")
                     + f" (rată de respectare estimată {action.get('compliance_rate')})")
    elif kind in ("playbook", "open_counter", "open_gate"):
        ramp = action.get("ramp_min", C.EFFECT_RAMP_MIN)
        out.append({"id": fid(), "rec_id": rec["id"], "kind": kind, "role": "source", "zone_id": zid,
                    "delta_pct": action["delta_pct"], "start_min": clock_min, "duration_min": action.get("duration_min", 30),
                    "ramp_min": ramp, "obs": {"skipped": True}})
        notes.append(f"efect modelat: {zname} {action['delta_pct']:+.1f} p.p. în ~{ramp} min, ținut {action.get('duration_min', 30)} min")
    return out, notes


def delayed_artist(art: dict, add_min: int, rec_id: str | None = None) -> dict:
    """Întârziere aplicată o singură dată per recomandare; ora contractată rămâne în `*_contracted`,
    iar `start_time`/`end_time` afișate (comportament vizibil existent) includ întârzierea."""
    ids = list(art.get("delay_rec_ids") or [])
    if rec_id and rec_id in ids:
        return art
    cs = art.get("start_time_contracted") or art["start_time"]
    ce = art.get("end_time_contracted") or art["end_time"]
    new = int(art.get("delay_minutes") or 0) + int(add_min)
    return {
        **art, "delay_minutes": new, "status": "delayed_15m" if new < 30 else "delayed_30m",
        "start_time_contracted": cs, "end_time_contracted": ce,
        "start_time": fmt_clock(hhmm(cs) + new), "end_time": fmt_clock(hhmm(ce) + new),
        "delay_rec_ids": ids + ([rec_id] if rec_id else []),
    }
