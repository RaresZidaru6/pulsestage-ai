"""Stratul care leagă funcțiile pure de `StateStore`: ceas, tick, prognoză, calibrare, recomandări, decizii.

Starea internă (efecte, ceas, rată de respectare, jurnal de alocări) stă în `meta`, cu chei care
încep cu `_ops.` (nu apar în starea publică). Toate scrierile trec prin StateStore.
"""
from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from typing import Any, Callable

from app.store import StateStore, now_iso
from services.push import notify_approved_announcement
from services import scenarios
from services.sources import ble_sim

from . import config as C
from .effects import build_effects, delayed_artist
from .forecast import ForecastCtx, calibration, forecast_all
from .geo import density_at, people_at, zone_staff
from .model import advance_zones, clamp, fmt_clock
from .rules import RulesCtx, generate

OPS_LOCK = threading.RLock()

K_CLOCK = "clock_min"
K_SEED = "_ops.seed"
K_EFFECTS = "_ops.effects"
K_COMP = "_ops.compliance"
K_ALLOC = "_ops.alloc_log"
K_STAFF = "_ops.staff_counts"
K_TICK = "_ops.last_tick_at"
K_PEN = "_ops.penetration"


class OpsError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


# ---------- meta JSON ----------
def jget(store: StateStore, key: str, default: Any) -> Any:
    raw = store.get_meta(key)
    if raw in (None, ""):
        return default
    try:
        return json.loads(raw) if isinstance(raw, str) else raw
    except ValueError:
        return default


def jset(store: StateStore, key: str, value: Any) -> None:
    store.set_meta(key, json.dumps(value, ensure_ascii=False))


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


# ---------- ceas ----------
def get_clock_min(store: StateStore) -> int:
    raw = store.get_meta(K_CLOCK)
    if raw not in (None, ""):
        try:
            return int(float(raw))
        except ValueError:
            pass
    for key in ("last_updated", "zones.last_updated"):
        v = store.get_meta(key)
        if v and "T" in str(v):
            try:
                hh, mm = str(v).split("T", 1)[1][:5].split(":")
                return int(hh) * 60 + int(mm)
            except ValueError:
                continue
    return C.DEFAULT_CLOCK_MIN


def set_clock(store: StateStore, minute: int) -> None:
    store.set_meta(K_CLOCK, str(int(minute)))
    store.set_meta("clock", fmt_clock(minute))


def clock_info(store: StateStore) -> dict[str, Any]:
    t = get_clock_min(store)
    return {"clock": fmt_clock(t), "clock_min": t, "seed": get_seed(store), "step_min": C.STEP_MIN}


def get_seed(store: StateStore) -> int:
    raw = store.get_meta(K_SEED)
    try:
        return int(raw) if raw not in (None, "") else 42
    except ValueError:
        return 42


def set_seed(store: StateStore, seed: int) -> None:
    store.set_meta(K_SEED, str(int(seed)))


def penetration(store: StateStore) -> float:
    try:
        return float(store.get_meta(K_PEN) or C.DEFAULT_PENETRATION)
    except ValueError:
        return C.DEFAULT_PENETRATION


# ---------- efecte, rată de respectare ----------
def get_effects(store: StateStore) -> list[dict]:
    return jget(store, K_EFFECTS, [])


def compliance_state(store: StateStore) -> dict[str, Any]:
    st = jget(store, K_COMP, {"obs": []})
    obs = st.get("obs", [])
    n = len(obs)
    rate = (C.DEFAULT_COMPLIANCE * C.COMPLIANCE_PRIOR_N + sum(obs)) / (C.COMPLIANCE_PRIOR_N + n)
    return {"rate": round(rate, 3), "n": n, "prior": C.DEFAULT_COMPLIANCE, "prior_weight": C.COMPLIANCE_PRIOR_N,
            "observations": [round(o, 3) for o in obs]}


def _observe_compliance(store: StateStore, t: int, zones: list[dict]) -> None:
    effects = get_effects(store)
    by_id = {z["id"]: z for z in zones}
    changed, obs_new = False, []
    for e in effects:
        if e.get("kind") != "redirect" or e.get("role") != "source" or e.get("obs") is not None:
            continue
        if t < e["start_min"] + 15:
            continue
        need = abs(e.get("full_delta_pct") or 0)
        if need <= 0 or e["zone_id"] not in by_id or e.get("baseline_15") is None:
            e["obs"] = {"skipped": True}
            changed = True
            continue
        observed = float(by_id[e["zone_id"]].get("capacity_percent", 0))
        c = clamp((e["baseline_15"] - observed) / need, 0.0, 1.0)
        e["obs"] = {"compliance": round(c, 3), "observed_pct": observed, "baseline_pct": e["baseline_15"], "at_min": t}
        obs_new.append(c)
        changed = True
    if changed:
        jset(store, K_EFFECTS, effects)
    if obs_new:
        st = jget(store, K_COMP, {"obs": []})
        st["obs"] = (st.get("obs", []) + obs_new)[-50:]
        jset(store, K_COMP, st)


# ---------- context de prognoză ----------
def build_ctx(store: StateStore, clock_min: int | None = None) -> ForecastCtx:
    t = get_clock_min(store) if clock_min is None else clock_min
    log = store.list_forecast_log()
    cal = calibration(log)
    snaps = store.list_zone_snapshots()
    trend: dict[str, list[float]] = {}
    for s in snaps:
        if s.get("pct") is not None:
            trend.setdefault(s["zone_id"], []).append(float(s["pct"]))
    zones = store.list_zones()
    for z in zones:  # ultimul punct = valoarea curentă
        tr = trend.setdefault(z["id"], [])
        if not tr or tr[-1] != z.get("capacity_percent"):
            tr.append(float(z.get("capacity_percent", 0)))
    # feed-ul sursei BLE simulate: istoricul snapshot-urilor (fără date => sursa e inactivă)
    seed = get_seed(store)
    feed: dict[str, dict[float, float]] = {}
    for s in snaps:
        if s.get("pct") is not None and s.get("clock_min") is not None:
            feed.setdefault(s["zone_id"], {})[float(s["clock_min"])] = float(s["pct"])
    ble = {zid: ble_sim.reading(sorted(feed.get(zid, {}).items()), zid, seed, t) for zid in ble_sim.ble_zone_ids(zones)}
    return ForecastCtx(
        zones=zones, lineup=store.list_lineup(), plans=store.list_plans(), effects=get_effects(store), clock_min=t,
        seed=seed, ble=ble,
        bias={zid: v["bias"] for zid, v in cal["zones"].items()},
        mae={zid: v["mae_corrected"] for zid, v in cal["zones"].items()},
        trend={k: v[-3:] for k, v in trend.items()},
        staff_counts=jget(store, K_STAFF, {}), penetration=penetration(store),
        updated_at=store.get_meta(K_TICK) or now_iso(),
    )


def compute_forecasts(store: StateStore) -> dict[str, Any]:
    ctx = build_ctx(store)
    ble_ids = ble_sim.ble_zone_ids(ctx.zones)
    return {
        "clock": fmt_clock(ctx.clock_min), "clock_min": ctx.clock_min, "generated_at": now_iso(),
        "horizons": list(C.HORIZONS), "zones": forecast_all(ctx),
        "calibration": calibration(store.list_forecast_log()),
        "sources": [ble_sim.status(ble_ids, ctx.ble)] if ble_ids else [],
    }


# ---------- tick ----------
def _log_predictions(store: StateStore, ctx: ForecastCtx, forecasts: list[dict]) -> None:
    for f in forecasts:
        if f["level"] == "closed":
            continue
        p15 = next(p for p in f["forecast"] if p["horizon_min"] == 15)["pct"]
        raw = p15 + clamp(ctx.bias.get(f["zone_id"], 0.0), -C.BIAS_LIMIT_PP, C.BIAS_LIMIT_PP)
        store.add_forecast_log({
            "zone_id": f["zone_id"], "made_clock": ctx.clock_min, "target_clock": ctx.clock_min + 15, "pred": round(raw, 2),
        })


def _resolve_log(store: StateStore, t: int, zones: list[dict]) -> None:
    log = store.list_forecast_log()
    done = {(e["zone_id"], e.get("target_clock")) for e in log if e.get("actual") is not None}
    by_id = {z["id"]: z for z in zones}
    for e in log:
        if e.get("actual") is not None or e.get("target_clock") != t or (e["zone_id"], t) in done:
            continue
        z = by_id.get(e["zone_id"])
        if z is None:
            continue
        actual = float(z.get("capacity_percent", 0))
        done.add((e["zone_id"], t))
        store.add_forecast_log({
            "zone_id": e["zone_id"], "made_clock": e.get("made_clock"), "target_clock": t, "pred": e["pred"],
            "actual": actual, "error": round(float(e["pred"]) - actual, 2),
        })


def step_once(store: StateStore) -> None:
    t = get_clock_min(store)
    zones = store.list_zones()
    lineup = store.list_lineup()
    effects = get_effects(store)
    seed = get_seed(store)
    new = advance_zones(zones, lineup, effects, t, seed)
    for z in zones:
        if z["id"] in new:
            store.save_zone({**z, **scenarios.compute_zone_metrics(z, int(round(new[z["id"]])))})
    t2 = t + C.STEP_MIN
    set_clock(store, t2)
    store.set_meta(K_TICK, now_iso())
    zones = store.list_zones()
    for z in zones:
        pct = float(z.get("capacity_percent", 0))
        store.add_zone_snapshot({"zone_id": z["id"], "clock_min": t2, "pct": pct, "density": density_at(z, pct)})
    _resolve_log(store, t2, zones)
    _observe_compliance(store, t2, zones)
    ctx = build_ctx(store, t2)
    _log_predictions(store, ctx, forecast_all(ctx))
    # curățare efecte expirate demult
    keep = [e for e in effects if e["start_min"] + e["duration_min"] + 2 * C.EFFECT_RAMP_MIN + 30 > t2 or e.get("obs") is None]
    if len(keep) != len(effects):
        jset(store, K_EFFECTS, keep)


def advance(store: StateStore, minutes: int, evaluate_after: bool = True, compose: Callable | None = None) -> dict[str, Any]:
    steps = max(0, -(-int(minutes) // C.STEP_MIN))
    with OPS_LOCK:
        for _ in range(min(steps, 144)):
            step_once(store)
        info = clock_info(store)
        zones = store.list_zones()
        for z in zones:
            store.append_event("zone.updated", "public", {
                "zone_id": z["id"], "capacity_percent": z.get("capacity_percent"),
                "wait_time_minutes": z.get("wait_time_minutes"), "status": z.get("status")})
        store.append_event("clock.tick", "public", {"clock": info["clock"], "clock_min": info["clock_min"]})
        fc = compute_forecasts(store)
        store.append_event("forecast.updated", "public", {
            "clock": fc["clock"], "zones": [{"zone_id": f["zone_id"], "now_pct": f["now_pct"], "level": f["level"],
                                             "time_to_critical_min": f["time_to_critical_min"]} for f in fc["zones"]]})
        new_recs = evaluate(store, compose) if evaluate_after else []
    return {**info, "new_recommendations": len(new_recs)}


# ---------- recomandări ----------
def evaluate(store: StateStore, compose: Callable | None = None) -> list[dict]:
    """Rulează regulile; adaugă doar recomandări noi (deduplicate). `compose` = redactor LLM opțional pentru anunț."""
    with OPS_LOCK:
        ctx = build_ctx(store)
        forecasts = forecast_all(ctx)
        rctx = RulesCtx(
            zones=ctx.zones, lineup=ctx.lineup, forecasts=forecasts, clock_min=ctx.clock_min,
            existing=store.list_recommendations(), compliance=compliance_state(store)["rate"], now_iso=now_iso(),
        )
        created = []
        for draft in generate(rctx):
            draft["announcement_source"] = "template"
            if compose and draft.get("proposed_announcement"):
                text, used = compose("announcement", {"type": draft["type"], "zone": draft["zone"], "data": draft["data_used"]},
                                     draft["proposed_announcement"])
                draft["proposed_announcement"], draft["announcement_source"] = text, "llm" if used else "template"
            rec = store.add_recommendation(draft)
            store.append_event("recommendation.created", "admin", {
                "rec_id": rec["id"], "zone_id": rec["zone_id"], "type": rec["type"], "priority": rec["priority"], "title": rec["title"]})
            created.append(rec)
        return created


PRIORITY_RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3}


def pending_sorted(store: StateStore) -> list[dict]:
    return sorted(store.list_recommendations("pending"), key=lambda r: (PRIORITY_RANK.get(r.get("priority"), 9), r.get("created_at", "")))


def _public_incident(store: StateStore, rec: dict, itype: str, severity: str, title: str, text: str) -> dict:
    inc = store.add_incident({
        "id": new_id("inc"), "type": itype, "severity": severity, "title": title, "description": text,
        "affected_zone_id": rec["zone_id"], "timestamp": now_iso(), "resolved": False, "private": False,
        "source": "decision", "rec_id": rec["id"],
    })
    store.append_event("incident.published", "public", {k: inc.get(k) for k in ("id", "type", "severity", "title", "description", "affected_zone_id", "timestamp")})
    return inc


def apply_delay(store: StateStore, artist_id: str, add_min: int, rec_id: str | None = None) -> dict | None:
    art = next((a for a in store.list_lineup() if a["id"] == artist_id), None)
    if art is None:
        return None
    patched = delayed_artist(art, add_min, rec_id)
    if patched is not art:
        store.save_artist(patched)
    return patched


def _add_effect(store: StateStore, effect: dict) -> None:
    effects = get_effects(store)
    effects.append(effect)
    jset(store, K_EFFECTS, effects)


def _apply_rec(store: StateStore, rec: dict, announcement: str | None, clock_min: int) -> list[str]:
    action = rec.get("action") or {}
    kind = action.get("kind")
    zid = rec["zone_id"]
    zones = {z["id"]: z for z in store.list_zones()}
    applied: list[str] = []
    seed = get_seed(store)
    if kind in ("redirect", "playbook", "open_counter", "open_gate"):
        baseline = None
        if kind == "redirect":
            src_f = next(f for f in forecast_all(build_ctx(store)) if f["zone_id"] == zid)
            baseline = next(p for p in src_f["forecast"] if p["horizon_min"] == 15)["pct"]
        effs, notes = build_effects(rec, zones, clock_min, seed, baseline)
        for e in effs:
            _add_effect(store, e)
        applied += notes
    elif kind == "staff":
        n = int(action.get("security", 2))
        a, b = zones.get(action["from_zone_id"]), zones.get(action["to_zone_id"])
        if a and b:
            sa, sb = zone_staff(a), zone_staff(b)
            sa["security"] = max(0, sa.get("security", 0) - n)
            sb["security"] = sb.get("security", 0) + n
            store.save_zone({**a, "staff": sa})
            store.save_zone({**b, "staff": sb})
            applied.append(f"{n} agenți mutați de la {a['name']} la {b['name']}")
    elif kind == "delay_next_artist":
        art = apply_delay(store, action["artist_id"], int(action.get("delay_minutes", 15)), rec["id"])
        if art:
            applied.append(f"{art['name']}: întârziere totală {art['delay_minutes']} min (ora contractată {art.get('start_time_contracted')})")
    if announcement:
        itype, sev = {"redirect": ("redirect", "info"), "playbook": ("crowd_advisory", "warning"),
                      "schedule": ("schedule_change", "warning")}.get(rec["type"], ("crowd_advisory", "info"))
        _public_incident(store, rec, itype, sev, rec["title"], announcement)
        applied.append("notificare trimisă participanților")
    return applied


def _reaction_seconds(created_at: str | None, now: datetime) -> float | None:
    if not created_at:
        return None
    try:
        dt = datetime.fromisoformat(str(created_at).replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return round(max(0.0, (now - dt).total_seconds()), 1)


def decide(store: StateStore, rec_id: str, decision: str, by: str = "organizator", note: str = "",
           announcement: str | None = None, now: datetime | None = None) -> dict:
    with OPS_LOCK:
        rec = next((r for r in store.list_recommendations() if r["id"] == rec_id), None)
        if rec is None:
            raise OpsError(404, "Recomandarea nu există.")
        if rec.get("status") != "pending":
            raise OpsError(409, "Recomandarea a fost deja decisă.")
        now = now or datetime.now(timezone.utc)
        t = get_clock_min(store)
        ann = (announcement if announcement is not None else rec.get("proposed_announcement")) or None
        applied = _apply_rec(store, rec, ann, t) if decision == "approved" else ["respinsă: doar înregistrată"]
        rs = _reaction_seconds(rec.get("created_at"), now)
        store.update_recommendation(rec_id, {
            "status": decision, "decided_at": now.isoformat(), "decided_by": by, "reaction_seconds": rs,
            "decided_clock_min": t, "decided_clock": fmt_clock(t),
            **({"proposed_announcement": ann} if decision == "approved" else {}),
        })
        dec = store.add_decision({
            "rec_id": rec_id, "decision": decision, "by": by, "note": note, "clock": fmt_clock(t), "at": now.isoformat(),
            "title": rec["title"], "zone_id": rec["zone_id"], "reason": rec.get("reason", ""),
            "data_used": rec.get("data_used", {}), "applied": applied, "reaction_seconds": rs,
        })
        store.append_event("decision.made", "admin", {
            "decision_id": dec["id"], "rec_id": rec_id, "decision": decision, "zone_id": rec["zone_id"], "title": rec["title"]})
        if decision == "approved" and ann:  # anunț PUBLIC aprobat de un om → Web Push (niciodată pentru private)
            notify_approved_announcement(store, {"title": rec["title"], "description": ann, "private": False})
        return dec


def decisions_with_effects(store: StateStore) -> list[dict]:
    """Decision Log (append-only) + efectul măsurat pentru redirecționările cu observație (calculat, nu stocat)."""
    obs = {e["rec_id"]: e["obs"] for e in get_effects(store) if e.get("role") == "source" and e.get("kind") == "redirect" and e.get("obs")}
    out = []
    for d in store.list_decisions():
        o = obs.get(d["rec_id"])
        out.append({**d, "measured_effect": o if o and not o.get("skipped") else None})
    return out
