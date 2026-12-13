"""Panoul de situație (`/api/admin/ops`), rezumatul de tură și raportul post-eveniment (JSON + Markdown).

Totul se calculează din date din store; LLM-ul (opțional) doar redactează rezumatul, cu fallback pe șablon.
"""
from __future__ import annotations

from typing import Any, Callable

from app.store import StateStore, now_iso

from . import config as C
from .engine import (K_STAFF, compliance_state, compute_forecasts, decisions_with_effects, get_effects, get_clock_min, jget,
                     pending_sorted, clock_info)
from .forecast import calibration
from .geo import density_at, level_for
from .model import fmt_clock


def ops_overview(store: StateStore) -> dict[str, Any]:
    fc = compute_forecasts(store)
    t = fc["clock_min"]
    decisions = store.list_decisions()
    rs = [d["reaction_seconds"] for d in decisions if d.get("reaction_seconds") is not None]
    plans = store.list_plans()
    staff = jget(store, K_STAFF, {})
    return {
        **{k: fc[k] for k in ("clock", "clock_min", "generated_at", "horizons")},
        "seed": clock_info(store)["seed"],
        "zones": fc["zones"],
        "recommendations": pending_sorted(store),
        "calibration": fc["calibration"],
        "compliance": compliance_state(store),
        "active_effects": [
            {k: e.get(k) for k in ("id", "rec_id", "kind", "zone_id", "delta_pct", "start_min", "duration_min")}
            for e in get_effects(store) if e["start_min"] + e["duration_min"] + e.get("ramp_min", C.EFFECT_RAMP_MIN) > t],
        "decisions_total": len(decisions),
        "avg_reaction_seconds": round(sum(rs) / len(rs), 1) if rs else None,
        "data_sources": [
            {"id": "occupancy_sim", "label": "Ocupare zone (simulator)", "kind": "simulated", "status": "activ"},
            {"id": "plans", "label": "Planuri din aplicație (anonime, cu acord)", "kind": "real",
             "status": f"{len(plans)} planuri" + ("" if len(plans) >= C.MIN_GROUP else f" (sub pragul de {C.MIN_GROUP}, nefolosite)")},
            {"id": "staff_counts", "label": "Contoare staff", "kind": "real",
             "status": f"{len(staff)} zone cu contor" if staff else "fără contoare"},
            *[{"id": s["id"], "label": s["label"], "kind": "ble_sim", "simulated": True, "status": s["status"]}
              for s in fc.get("sources", [])],
        ],
    }


def _peaks(store: StateStore) -> list[dict]:
    zones = {z["id"]: z for z in store.list_zones()}
    best: dict[str, tuple[float, int, float]] = {}
    for s in store.list_zone_snapshots():
        z = zones.get(s["zone_id"])
        if not z or s.get("pct") is None:
            continue
        d = density_at(z, s["pct"])
        if s["zone_id"] not in best or d > best[s["zone_id"]][0]:
            best[s["zone_id"]] = (d, s.get("clock_min") or 0, s["pct"])
    for zid, z in zones.items():  # starea curentă
        d = density_at(z, float(z.get("capacity_percent", 0)))
        if zid not in best or d > best[zid][0]:
            best[zid] = (d, get_clock_min(store), float(z.get("capacity_percent", 0)))
    return [{"zone_id": zid, "name": zones[zid].get("name"), "peak_density": d, "peak_pct": pct, "clock": fmt_clock(c),
             "level": level_for(zones[zid], pct)} for zid, (d, c, pct) in sorted(best.items(), key=lambda kv: -kv[1][0])]


def build_report(store: StateStore) -> dict[str, Any]:
    incidents = store.list_incidents(include_private=True)
    by_type: dict[str, int] = {}
    for i in incidents:
        by_type[i.get("type", "other")] = by_type.get(i.get("type", "other"), 0) + 1
    decs = decisions_with_effects(store)
    rs = [d["reaction_seconds"] for d in decs if d.get("reaction_seconds") is not None]
    cal = calibration(store.list_forecast_log())
    sim = jget(store, "_ops.last_sim", None)
    return {
        "generated_at": now_iso(), "clock": fmt_clock(get_clock_min(store)),
        "peaks": _peaks(store),
        "incidents": {"total": len(incidents), "private": sum(1 for i in incidents if i.get("private")),
                      "critical": sum(1 for i in incidents if i.get("severity") == "critical"), "by_type": by_type},
        "decisions": {"total": len(decs), "approved": sum(1 for d in decs if d["decision"] == "approved"),
                      "rejected": sum(1 for d in decs if d["decision"] == "rejected"),
                      "avg_reaction_seconds": round(sum(rs) / len(rs), 1) if rs else None,
                      "items": [{"id": d["id"], "clock": d.get("clock"), "title": d["title"], "decision": d["decision"],
                                 "reaction_seconds": d.get("reaction_seconds"), "applied": d.get("applied", [])} for d in decs]},
        "forecast_accuracy": {"mae": cal["mae"], "mae_corrected": cal["mae_corrected"], "n": cal["n"]},
        "compliance": compliance_state(store),
        "simulation": sim,
    }


def shift_summary_template(r: dict[str, Any]) -> str:
    top = r["peaks"][0] if r["peaks"] else None
    parts = [f"Rezumat de tură la {r['clock']}."]
    if top:
        parts.append(f"Vârful de densitate: {top['name']} cu {top['peak_density']} pers/m² la {top['clock']}.")
    inc = r["incidents"]
    parts.append(f"Incidente: {inc['total']} (din care {inc['critical']} critice).")
    d = r["decisions"]
    parts.append(f"Decizii: {d['approved']} aprobate, {d['rejected']} respinse"
                 + (f"; timp mediu de reacție {d['avg_reaction_seconds']} s." if d["avg_reaction_seconds"] is not None else "."))
    acc = r["forecast_accuracy"]
    parts.append(f"Eroarea medie a prognozei: {acc['mae']} p.p. din {acc['n']} comparații." if acc["n"] else "Prognoza nu are încă comparații.")
    return " ".join(parts)


def shift_summary(store: StateStore, compose: Callable | None = None) -> dict[str, Any]:
    r = build_report(store)
    text, source = shift_summary_template(r), "template"
    if compose:
        text, used = compose("shift_summary", {k: r[k] for k in ("clock", "peaks", "incidents", "decisions", "forecast_accuracy")}, text)
        source = "llm" if used else "template"
    return {"clock": r["clock"], "summary": text, "summary_source": source, "report": r}


def to_markdown(r: dict[str, Any]) -> str:
    L = [f"# Raport PulseStage · ceas festival {r['clock']}", "", f"_Generat la {r['generated_at']} doar din date calculate de sistem._", "",
         "## Vârfuri de densitate", "", "| Zonă | Densitate maximă (pers/m²) | Ocupare | Ceas | Nivel |", "|---|---|---|---|---|"]
    for p in r["peaks"]:
        L.append(f"| {p['name']} | {p['peak_density']} | {p['peak_pct']:.0f}% | {p['clock']} | {p['level']} |")
    inc = r["incidents"]
    L += ["", "## Incidente", "", f"Total: {inc['total']} (private: {inc['private']}, critice: {inc['critical']}).", ""]
    L += [f"- {k}: {v}" for k, v in sorted(inc["by_type"].items())]
    d = r["decisions"]
    L += ["", "## Decizii și timp de reacție", "",
          f"Aprobate: {d['approved']}, respinse: {d['rejected']}. Timp mediu de reacție: "
          f"{d['avg_reaction_seconds'] if d['avg_reaction_seconds'] is not None else 'n/a'} s.", ""]
    for it in d["items"]:
        L.append(f"- {it['clock']} · {it['title']} → {it['decision']} (reacție {it['reaction_seconds']} s)")
        L += [f"  - {a}" for a in it["applied"]]
    a = r["forecast_accuracy"]
    L += ["", "## Acuratețea prognozei", "",
          f"Eroare medie absolută (+15 min): {a['mae']} p.p. (după corecția de bias: {a['mae_corrected']} p.p.), {a['n']} comparații." if a["n"]
          else "Nu există încă comparații prognoză–realitate.",
          "", "## Rata de respectare estimată", "",
          f"{round(r['compliance']['rate'] * 100)}% din {r['compliance']['n']} observații (prior {round(r['compliance']['prior'] * 100)}%)."]
    L += ["", "## Simulare", ""]
    s = r.get("simulation")
    if s:
        L += [f"Seed {s['seed']}, {s['duration_min']} min din {s['start_clock']}.",
              f"- Minute cu densitate critică: fără {s['without']['minutes_critical_total']}, cu {s['with']['minutes_critical_total']}",
              f"- Minute peste pragul de avertizare: fără {s['without']['minutes_warning_total']}, cu {s['with']['minutes_warning_total']}",
              "", "Ipoteze:"] + [f"- {x}" for x in s["assumptions"]]
    else:
        L.append("Nicio simulare rulată în această sesiune.")
    return "\n".join(L) + "\n"
