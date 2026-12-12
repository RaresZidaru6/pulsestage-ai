"""Regulile deterministe care produc recomandări (fără LLM). Funcții pure + deduplicare.

Ordinea măsurilor: redirect/staff/open_gate/open_counter/playbook; `schedule` e ULTIMA INSTANȚĂ
(doar după un playbook aprobat de >= 10 min, cu densitatea încă critică).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from . import config as C
from .allocation import allocate
from .geo import build_graph, level_for, thresholds, zone_staff
from .model import clamp, fmt_clock, hhmm, window

REJECT_COOLDOWN_MIN = 30
PRIORITY_RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3}


@dataclass
class RulesCtx:
    zones: list[dict]
    lineup: list[dict]
    forecasts: list[dict]
    clock_min: int
    existing: list[dict] = field(default_factory=list)   # toate recomandările de până acum
    compliance: float = C.DEFAULT_COMPLIANCE
    now_iso: str = ""


# ---------- utilitare ----------
def _fc(f: dict, h: int) -> dict:
    return next(p for p in f["forecast"] if p["horizon_min"] == h)


def data_used(f: dict, clock_min: int) -> dict[str, Any]:
    f15, f30 = _fc(f, 15), _fc(f, 30)
    return {
        "now_pct": f["now_pct"], "density_now": f["density"], "forecast_15": f15["pct"], "forecast_30": f30["pct"],
        "interval_30": [f30["low"], f30["high"]], "time_to_critical_min": f["time_to_critical_min"],
        "clock": fmt_clock(clock_min), "wait_time_minutes": f.get("wait_time_minutes"),
    }


def emergency_corridors(zones: list[dict]) -> list[str]:
    names = {z["id"]: z.get("name", z["id"]) for z in zones}
    seen, out = set(), []
    for a, edges in build_graph(zones).items():
        for b, _d, em in edges:
            if em and (b, a) not in seen:
                seen.add((a, b))
                out.append(f"{names[a]} – {names[b]}")
    return out


def is_suppressed(ctx: RulesCtx, zone_id: str, rtype: str, key: str | None = None) -> bool:
    for r in ctx.existing:
        if r.get("zone_id") != zone_id or r.get("type") != rtype:
            continue
        st = r.get("status")
        if st == "pending":
            return True
        if key is not None and (r.get("action") or {}).get("artist_id") != key:
            continue
        dm = r.get("decided_clock_min")
        if dm is None:
            continue
        if st == "approved" and ctx.clock_min - dm < (r.get("action") or {}).get("duration_min", 30):
            return True
        if st == "rejected" and ctx.clock_min - dm < REJECT_COOLDOWN_MIN:
            return True
    return False


def _draft(ctx: RulesCtx, f: dict, rtype: str, priority: str, title: str, reason: str, action: dict,
           announcement: str | None, last_resort: bool = False) -> dict[str, Any]:
    return {
        "zone_id": f["zone_id"], "zone": f["name"], "type": rtype, "priority": priority, "title": title, "reason": reason,
        "data_used": data_used(f, ctx.clock_min), "proposed_announcement": announcement, "action": action,
        "last_resort": last_resort, "status": "pending", "created_at": ctx.now_iso, "created_clock": fmt_clock(ctx.clock_min),
        "created_clock_min": ctx.clock_min, "decided_at": None, "decided_by": None, "reaction_seconds": None,
    }


# ---------- șabloane de anunț ----------
def announcement_redirect(src: str, dst: str, pct: float, minutes: float) -> str:
    return (f"{src} este aglomerată. Vă invităm la {dst}: ocupare estimată {round(pct)}%, "
            f"aproximativ {round(minutes)} min de mers. Mulțumim!")


def announcement_playbook(zone: str, corridor: str | None) -> str:
    c = f" Vă rugăm să lăsați liber coridorul de urgență ({corridor})." if corridor else ""
    return f"Atenție la {zone}: zonă foarte aglomerată. Urmați indicațiile personalului și evitați să vă apropiați de scenă.{c}"


def announcement_schedule(artist: str, minutes: int) -> str:
    return f"Programul se modifică: {artist} începe cu {minutes} min mai târziu. Vă mulțumim pentru înțelegere."


# ---------- redirect ----------
def _redirect(ctx: RulesCtx, f: dict, z: dict) -> dict | None:
    if z.get("type") not in ("stage", "food", "bar"):
        return None
    f15, f30 = _fc(f, 15), _fc(f, 30)
    hot = f["level"] in ("warning", "critical") or f15["level"] in ("warning", "critical") or f30["level"] in ("warning", "critical")
    if not hot:
        return None
    need_pct = clamp(max(f["now_pct"], f15["pct"], f30["pct"]) - C.TARGET_PCT, 5.0, 25.0)
    delta_projected = round(need_pct * ctx.compliance, 1)
    by_id = {x["id"]: x for x in ctx.zones}
    fmap = {x["zone_id"]: x for x in ctx.forecasts}
    need = {"stage": "stage", "food": "food", "bar": "bar"}[z["type"]]
    al = allocate(need, z["id"], ctx.zones, fmap, {}, 0.0, "rule")
    if not al:
        return None
    options = [(al["zone_id"], al["est_pct_15"], al["walk_minutes"])]
    options += [(a["zone_id"], a["est_pct"], a["walk_minutes"]) for a in al["alternatives"]]
    for dest_id, est, walk in options:
        d = by_id[dest_id]
        gain = delta_projected * z["max_capacity_people"] / max(1, d["max_capacity_people"])
        if est + gain <= 85 and level_for(d, est + gain) != "critical":
            return {"dest": d, "dest_pct": est, "walk": walk, "need": round(need_pct, 1), "delta": delta_projected, "gain": round(gain, 1)}
    return None


def _redirect_rec(ctx: RulesCtx, f: dict, z: dict, r: dict) -> dict:
    d = r["dest"]
    crit = f["level"] == "critical"
    return _draft(
        ctx, f, "redirect", "critical" if crit else ("high" if f["level"] == "warning" else "medium"),
        f"Redirecționare {z['name']} → {d['name']}",
        f"{z['name']}: {f['now_pct']}% acum ({f['density']} pers/m²), prognoză +30 min {_fc(f, 30)['pct']}%. "
        f"{d['name']} are loc: ~{round(r['dest_pct'])}% la +15 min.",
        {"kind": "redirect", "to_zone_id": d["id"], "delta_pct": -r["delta"], "full_delta_pct": -r["need"],
         "dest_gain_pct": r["gain"], "compliance_rate": ctx.compliance, "duration_min": C.EFFECT_PARAMS["redirect"]["duration_min"]},
        announcement_redirect(z["name"], d["name"], r["dest_pct"], r["walk"]),
    )


# ---------- celelalte reguli ----------
def _staff_rec(ctx: RulesCtx, f: dict, z: dict) -> dict | None:
    if f["level"] not in ("warning", "critical") and _fc(f, 30)["level"] != "critical":
        return None
    best = None
    for o in ctx.forecasts:
        if o["zone_id"] == z["id"] or o["level"] != "ok":
            continue
        sec = (zone_staff(next(x for x in ctx.zones if x["id"] == o["zone_id"])).get("security") or 0)
        if sec >= 4 and (best is None or sec > best[0]):
            best = (sec, o)
    if not best:
        return None
    n = min(2, best[0] - 3)
    o = best[1]
    return _draft(
        ctx, f, "staff", "high" if f["level"] == "critical" else "medium",
        f"+{n} agenți de securitate la {z['name']}",
        f"{z['name']} are densitate {f['density']} pers/m² ({f['level']}). {o['name']} are {o['density']} pers/m² și personal disponibil.",
        {"kind": "staff", "from_zone_id": o["zone_id"], "to_zone_id": z["id"], "security": n, "duration_min": 60}, None,
    )


def _counter_rec(ctx: RulesCtx, f: dict, z: dict) -> dict | None:
    if z.get("type") not in ("food", "bar"):
        return None
    wait = f.get("wait_time_minutes") or 0
    if wait < 12 or f["now_pct"] < 70:
        return None
    p = C.EFFECT_PARAMS["open_counter"]
    return _draft(
        ctx, f, "open_counter", "high" if wait >= 20 else "medium", f"Deschide un ghișeu suplimentar la {z['name']}",
        f"Așteptare {wait} min la {f['now_pct']}% ocupare.",
        {"kind": "open_counter", "delta_pct": p["delta_pct"], "duration_min": p["duration_min"], "ramp_min": p["ramp_min"]}, None,
    )


def _gate_rec(ctx: RulesCtx, f: dict, z: dict) -> dict | None:
    if z.get("type") != "gate":
        return None
    if f["level"] not in ("warning", "critical") and (f.get("wait_time_minutes") or 0) < 8:
        return None
    p = C.EFFECT_PARAMS["open_gate"]
    return _draft(
        ctx, f, "open_gate", "high", f"Deschide o poartă/culoar suplimentar la {z['name']}",
        f"{z['name']}: {f['now_pct']}% ({f['density']} pers/m²), așteptare {f.get('wait_time_minutes') or 0} min.",
        {"kind": "open_gate", "delta_pct": p["delta_pct"], "duration_min": p["duration_min"], "ramp_min": p["ramp_min"]}, None,
    )


def _playbook_rec(ctx: RulesCtx, f: dict, z: dict) -> dict | None:
    if f["level"] != "critical":
        return None
    p = C.EFFECT_PARAMS["playbook"]
    corridors = emergency_corridors(ctx.zones)
    corridor = corridors[0] if corridors else None
    _, crit = thresholds(z)
    steps = [
        f"Opriți temporar accesul spre {z['name']} la intrările zonei.",
        "Mutați personalul de securitate pe perimetru și deschideți culoarele laterale.",
        f"Mențineți liber coridorul de urgență{f' ({corridor})' if corridor else ''}.",
        "Redirecționați publicul spre zonele cu loc (vezi recomandarea de redirecționare).",
        "Echipa medicală în alertă; verificați punctele de hidratare.",
    ]
    return _draft(
        ctx, f, "playbook", "critical", f"Playbook de intervenție: {z['name']}",
        f"Densitate {f['density']} pers/m² ≥ prag critic {crit} ({f['now_pct']}% din capacitate).",
        {"kind": "playbook", "delta_pct": p["delta_pct"], "duration_min": p["duration_min"], "steps": steps,
         "emergency_corridor": corridor},
        announcement_playbook(z["name"], corridor),
    )


def _schedule_rec(ctx: RulesCtx, f: dict, z: dict) -> dict | None:
    if z.get("type") != "stage" or f["level"] != "critical":
        return None
    pb = [r for r in ctx.existing if r.get("zone_id") == z["id"] and r.get("type") == "playbook" and r.get("status") == "approved"
          and r.get("decided_clock_min") is not None and ctx.clock_min - r["decided_clock_min"] >= C.SCHEDULE_AFTER_PLAYBOOK_MIN]
    if not pb:
        return None
    nxt = None
    for a in ctx.lineup:
        if a.get("stage_id") != z["id"] or a.get("status") == "cancelled":
            continue
        s, _e = window(a)
        ahead = (s - ctx.clock_min) % C.DAY_MIN
        if 0 < ahead <= 90 and (nxt is None or ahead < nxt[0]):
            nxt = (ahead, a)
    if not nxt:
        return None
    a = nxt[1]
    m = C.EFFECT_PARAMS["schedule"]["delay_minutes"]
    rec = _draft(
        ctx, f, "schedule", "critical", f"Ultima instanță: întârzie {a['name']} cu {m} min",
        f"Playbook-ul aprobat nu a coborât densitatea ({f['density']} pers/m² la {f['now_pct']}%). "
        f"Întârzierea următorului slot reduce afluxul. Acțiune de ultimă instanță.",
        {"kind": "delay_next_artist", "artist_id": a["id"], "artist": a["name"], "delay_minutes": m, "duration_min": 60},
        announcement_schedule(a["name"], m), last_resort=True,
    )
    return rec


def generate(ctx: RulesCtx) -> list[dict[str, Any]]:
    """Recomandări noi (neinserate încă), deduplicate față de cele existente și între ele."""
    by_id = {z["id"]: z for z in ctx.zones}
    out: list[dict] = []
    seen: set[tuple[str, str]] = set()

    def add(d: dict | None, key: str | None = None) -> None:
        if not d:
            return
        k = (d["zone_id"], d["type"])
        if k in seen or is_suppressed(ctx, d["zone_id"], d["type"], key):
            return
        seen.add(k)
        out.append(d)

    for f in ctx.forecasts:
        z = by_id[f["zone_id"]]
        if f["level"] == "closed":
            continue
        add(_playbook_rec(ctx, f, z))
        r = _redirect(ctx, f, z)
        if r:
            add(_redirect_rec(ctx, f, z, r))
        add(_staff_rec(ctx, f, z))
        add(_gate_rec(ctx, f, z))
        add(_counter_rec(ctx, f, z))
        sch = _schedule_rec(ctx, f, z)
        add(sch, sch["action"]["artist_id"] if sch else None)
    out.sort(key=lambda d: (PRIORITY_RANK[d["priority"]], d["zone_id"]))
    return out
