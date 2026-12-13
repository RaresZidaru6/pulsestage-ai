"""Simularea deterministă (seed) „fără vs cu PulseStage”. Pură: nu atinge StateStore.

`run_simulation` întoarce și seria temporală (`timeline`), folosită de `add-simulation-replay`.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass, field
from typing import Any

from services import scenarios

from . import config as C
from .effects import build_effects, delayed_artist
from .forecast import ForecastCtx, forecast_all
from .geo import people_at, thresholds, zone_area, zone_staff
from .model import advance_zones, clamp, fmt_clock, hidden_compliance
from .rules import RulesCtx, generate

REACTION_STEPS = 1  # organizatorul aprobă la 5 min după apariția recomandării (presupunere)

ASSUMPTIONS = [
    "Realitatea simulată urmează programul + priorul, cu abatere ascunsă per zonă (±6 p.p.) și zgomot (±2 p.p.), din seed.",
    "Cu PulseStage: regulile rulează la fiecare 5 min; organizatorul aprobă toate recomandările după 5 min.",
    f"Efecte: playbook {C.EFFECT_PARAMS['playbook']['delta_pct']} p.p., ghișeu {C.EFFECT_PARAMS['open_counter']['delta_pct']} p.p., "
    f"poartă {C.EFFECT_PARAMS['open_gate']['delta_pct']} p.p.; redirecționarea depinde de rata de respectare (ascunsă în simulare, estimată de model).",
    "Fără PulseStage: nicio decizie; aceeași realitate (același seed, aceleași abateri).",
    "Măsurile de personal nu au efect direct asupra densității în acest model.",
]


@dataclass
class SimRun:
    metrics: dict[str, Any]
    timeline: list[dict] = field(default_factory=list)


def saturated_start(zones: list[dict]) -> list[dict]:
    out = copy.deepcopy(zones)
    for z in out:
        if z["id"] == "main_stage":
            z.update(scenarios.compute_zone_metrics({**z, "status": "open"}, 95))
        elif z["id"] == "bar_central":
            z.update(scenarios.compute_zone_metrics({**z, "status": "open"}, 91))
    return out


def _metrics(zones: list[dict], series: dict[str, list[tuple[int, float]]]) -> dict[str, Any]:
    by_id = {z["id"]: z for z in zones}
    per: dict[str, Any] = {}
    tot_min, tot_pm, tot_warn = 0, 0.0, 0
    for zid, pts in series.items():
        z = by_id[zid]
        warn, crit = thresholds(z)
        area = zone_area(z)
        crit_people = crit * area
        mins = sum(C.STEP_MIN for _, p in pts if people_at(z, p) / area >= crit)
        pm = sum(max(0.0, people_at(z, p) - crit_people) * C.STEP_MIN for _, p in pts)
        wmins = sum(C.STEP_MIN for _, p in pts if people_at(z, p) / area >= warn)
        first = next((t for t, p in pts if people_at(z, p) / area >= crit), None)
        peak = max((people_at(z, p) / area for _, p in pts), default=0.0)
        per[zid] = {"name": z.get("name"), "minutes_critical": mins, "minutes_warning": wmins, "peak_density": round(peak, 2),
                    "person_minutes_over_critical": round(pm), "first_critical_clock": fmt_clock(first) if first is not None else None}
        tot_min += mins
        tot_warn += wmins
        tot_pm += pm
    return {"zones": per, "minutes_critical_total": tot_min, "minutes_warning_total": tot_warn, "person_minutes_over_critical": round(tot_pm),
            "peak_density": max((v["peak_density"] for v in per.values()), default=0.0)}


DEFAULT_SIM_PENETRATION = 1.0  # implicit: recomandarea ajunge la toți (comportamentul de până acum)
PENETRATION_NOTE = ("Penetrarea (implicit 1,0) afectează doar redirecționările: efectul lor real = rata reală × penetrare. "
                    "Playbook, ghișeu și poartă sunt măsuri ale staffului și nu depind de aplicație.")


def reality_compliance(seed: int, compliance: float | None = None, uplift: float = 0.0) -> float:
    """Rata reală de respectare din simulare: cea cerută (sau ascunsa din seed), plus uplift-ul ipotetic, în [0, 1]."""
    base = hidden_compliance(seed) if compliance is None else compliance
    return clamp(base + uplift, 0.0, 1.0)


def sim_params(penetration: float, compliance: float | None, uplift: float) -> dict[str, Any]:
    """Parametrii raportați înapoi. `compliance: None` = valoarea ascunsă din seed (nu o dezvăluim)."""
    assumptions = [PENETRATION_NOTE]
    if uplift > 0:
        assumptions.append(f"IPOTEZĂ: explorer_compliance_uplift={uplift:.2f} adaugă rata reală de respectare "
                           "(efectul insigna de explorator, neobservat încă în date).")
    return {"penetration": penetration, "compliance": compliance,
            "explorer_compliance_uplift": uplift, "assumptions": assumptions}


def run_simulation(zones: list[dict], lineup: list[dict], seed: int, start_min: int, duration_min: int,
                   with_pulsestage: bool, *, penetration: float = DEFAULT_SIM_PENETRATION,
                   reality: float | None = None) -> SimRun:
    zones = copy.deepcopy(zones)
    lineup = copy.deepcopy(lineup)
    effects: list[dict] = []
    recs: list[dict] = []
    series: dict[str, list[tuple[int, float]]] = {z["id"]: [(start_min, float(z["capacity_percent"]))] for z in zones}
    timeline: list[dict] = [{"clock_min": start_min, "clock": fmt_clock(start_min),
                             "zones": {z["id"]: z["capacity_percent"] for z in zones}, "decisions": []}]
    t = start_min
    n_steps = max(1, duration_min // C.STEP_MIN)
    for _ in range(n_steps):
        decisions: list[str] = []
        if with_pulsestage:
            ctx = ForecastCtx(zones=zones, lineup=lineup, plans=[], effects=effects, clock_min=t)
            fcs = forecast_all(ctx)
            for r in recs:  # aprobare după REACTION_STEPS
                if r["status"] == "pending" and t - r["created_clock_min"] >= REACTION_STEPS * C.STEP_MIN:
                    r["status"], r["decided_clock_min"] = "approved", t
                    by_id = {z["id"]: z for z in zones}
                    effs, _notes = build_effects(r, by_id, t, seed, None, fid=lambda: f"fx{len(effects)}",
                                                 reality_compliance=reality, penetration=penetration)
                    effects += effs
                    a = r.get("action") or {}
                    if a.get("kind") == "delay_next_artist":
                        lineup = [delayed_artist(x, a.get("delay_minutes", 15), r["id"]) if x["id"] == a["artist_id"] else x for x in lineup]
                    decisions.append(r["title"])
            rctx = RulesCtx(zones=zones, lineup=lineup, forecasts=fcs, clock_min=t, existing=recs, now_iso="")
            for d in generate(rctx):
                d["id"] = f"sim_{len(recs)}"
                recs.append(d)
        new = advance_zones(zones, lineup, effects, t, seed)
        t += C.STEP_MIN
        for z in zones:
            if z["id"] in new:
                z.update(scenarios.compute_zone_metrics(z, int(round(new[z["id"]]))))
            series[z["id"]].append((t, float(z["capacity_percent"])))
        timeline.append({"clock_min": t, "clock": fmt_clock(t), "zones": {z["id"]: z["capacity_percent"] for z in zones},
                         "decisions": decisions})
    m = _metrics(zones, series)
    m["decisions_applied"] = sum(1 for r in recs if r["status"] == "approved")
    return SimRun(metrics=m, timeline=timeline)


def _timeline_out(steps: list[dict]) -> list[dict]:
    """Serie compactă: ocupare rotunjită la 0,1 p.p. (pentru replay în dashboard)."""
    return [{"clock_min": s["clock_min"], "clock": s["clock"],
             "zones": {zid: round(float(p), 1) for zid, p in s["zones"].items()}, "decisions": list(s["decisions"])}
            for s in steps]


def compare(zones: list[dict], lineup: list[dict], seed: int, start_min: int, duration_min: int,
            include_timeline: bool = False, *, penetration: float = DEFAULT_SIM_PENETRATION,
            compliance: float | None = None, explorer_compliance_uplift: float = 0.0) -> dict[str, Any]:
    reality = reality_compliance(seed, compliance, explorer_compliance_uplift)
    without = run_simulation(zones, lineup, seed, start_min, duration_min, False)
    with_ps = run_simulation(zones, lineup, seed, start_min, duration_min, True, penetration=penetration, reality=reality)
    wm, pm = without.metrics, with_ps.metrics
    out: dict[str, Any] = {
        "seed": seed, "start_clock": fmt_clock(start_min), "duration_min": duration_min,
        "without": wm, "with": pm,
        "delta": {
            "minutes_critical_total": pm["minutes_critical_total"] - wm["minutes_critical_total"],
            "minutes_warning_total": pm["minutes_warning_total"] - wm["minutes_warning_total"],
            "person_minutes_over_critical": pm["person_minutes_over_critical"] - wm["person_minutes_over_critical"],
            "peak_density": round(pm["peak_density"] - wm["peak_density"], 2),
        },
        "assumptions": ASSUMPTIONS,
        "params": sim_params(penetration, compliance, explorer_compliance_uplift),
    }
    if include_timeline:  # Adăugiri v2: seria temporală pentru replay (deterministă, aceeași sămânță)
        out["timeline"] = {"without": _timeline_out(without.timeline), "with": _timeline_out(with_ps.timeline)}
    return out


def penetration_sweep(zones: list[dict], lineup: list[dict], seed: int, start_min: int, duration_min: int,
                      penetrations: list[float], *, compliance: float | None = None,
                      explorer_compliance_uplift: float = 0.0) -> dict[str, Any]:
    """Efectul PulseStage (minute peste prag, cu − fără) pentru fiecare penetrare. Fără timeline; determinist."""
    reality = reality_compliance(seed, compliance, explorer_compliance_uplift)
    without = run_simulation(zones, lineup, seed, start_min, duration_min, False).metrics
    points: list[dict[str, Any]] = []
    for p in penetrations:
        pm = run_simulation(zones, lineup, seed, start_min, duration_min, True, penetration=p, reality=reality).metrics
        points.append({
            "penetration": p,
            "minutes_critical_without": without["minutes_critical_total"],
            "minutes_critical_with": pm["minutes_critical_total"],
            "effect_minutes_critical": pm["minutes_critical_total"] - without["minutes_critical_total"],
            "effect_person_minutes_over_critical": pm["person_minutes_over_critical"] - without["person_minutes_over_critical"],
        })
    return {"seed": seed, "start_clock": fmt_clock(start_min), "duration_min": duration_min,
            "params": {k: v for k, v in sim_params(DEFAULT_SIM_PENETRATION, compliance, explorer_compliance_uplift).items()
                       if k != "penetration"},  # penetrarea variază pe puncte
            "penetration_sweep": points, "assumptions": ASSUMPTIONS}
