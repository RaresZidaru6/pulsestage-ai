"""Logica interfeței de staff: contoare manuale, raportare idempotentă, sarcini din decizii aprobate.

Scrierile trec prin StateStore și prin meta-ul motorului (`engine.jget/jset`). Totul sub `OPS_LOCK`.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.store import StateStore, now_iso
from services.ops import config as C
from services.ops import engine
from services.ops.engine import OPS_LOCK, OpsError, get_clock_min, jget, jset
from services.ops.geo import people_at
from services.ops.model import fmt_clock
from services.ops.publicops import clean_text
from services.ops.triage import create_triage

K_REPORTS = "_staff.reports"  # client_id -> id incident (idempotență pentru coada offline)
K_COUNTS = "_staff.counts"  # client_id -> rezultatul contorului (idempotență pentru deltele din coadă)
MAX_REPORT_KEYS = 500
CONFIRM_KIND = "task_confirmed"

TEMPLATES: dict[str, str] = {
    "medical": "Medical",
    "cearta": "Ceartă",
    "aglomeratie": "Aglomerație",
    "obiect": "Obiect găsit",
    "tehnic": "Problemă tehnică",
    "alta": "Alt raport",
}
# Ce rol primește sarcina pentru fiecare tip de decizie aprobată.
TASK_ROLES: dict[str, str] = {"staff": "paza", "playbook": "toate", "open_gate": "poarta", "open_counter": "bar"}


def _seconds_between(start: str | None, end: datetime) -> float | None:
    if not start:
        return None
    try:
        dt = datetime.fromisoformat(str(start).replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return round(max(0.0, (end - dt).total_seconds()), 1)


# ---------- contoare ----------
def _current_people(zone: dict, count: dict | None, clock_min: int, cap: float) -> float:
    """Persoanele estimate acum: contorul staff dacă e proaspăt, altfel ocuparea observată."""
    if count:
        age = clock_min - int(count.get("clock_min", -10**9))
        if 0 <= age <= C.STAFF_COUNT_MAX_AGE_MIN:
            return float(count.get("people", 0))
    return people_at(zone, float(zone.get("capacity_percent", 0)))


def set_count(store: StateStore, zone_id: str, delta: int | None = None, pct: float | None = None,
              client_id: str | None = None) -> dict[str, Any]:
    with OPS_LOCK:
        seen: dict[str, dict] = jget(store, K_COUNTS, {})
        if client_id and client_id in seen:
            return {**seen[client_id], "duplicate": True}
        zone = store.get_zone(zone_id)
        if zone is None:
            raise OpsError(404, "Zona nu există.")
        cap = float(zone.get("max_capacity_people") or 0)
        if cap <= 0:
            raise OpsError(422, "Zona nu are capacitate maximă setată.")
        t = get_clock_min(store)
        counts = jget(store, engine.K_STAFF, {})
        if pct is not None:
            people = cap * pct / 100.0
        else:
            people = _current_people(zone, counts.get(zone_id), t, cap) + (delta or 0)
        people = int(max(0, min(round(people), round(cap * 1.1))))
        counts[zone_id] = {"people": people, "clock_min": t, "at": now_iso()}
        jset(store, engine.K_STAFF, counts)
        store.append_event("zone.updated", "public", {
            "zone_id": zone_id, "capacity_percent": zone.get("capacity_percent"),
            "wait_time_minutes": zone.get("wait_time_minutes"), "status": zone.get("status"),
        })
        out = {"ok": True, "duplicate": False, "zone_id": zone_id, "people": people, "pct": round(people / cap * 100, 1),
               "clock": fmt_clock(t), "clock_min": t, "source": "staff_count"}
        if client_id:
            seen[client_id] = out
            for key in list(seen)[: max(0, len(seen) - MAX_REPORT_KEYS)]:
                seen.pop(key, None)
            jset(store, K_COUNTS, seen)
        return out


# ---------- raportare ----------
def create_report(store: StateStore, text: str, zone_id: str | None, template: str,
                  client_id: str | None = None, reporter: str = "staff") -> dict[str, Any]:
    """Incident PRIVAT (triaj). Un `client_id` deja văzut întoarce incidentul existent, fără duplicat."""
    with OPS_LOCK:
        seen: dict[str, str] = jget(store, K_REPORTS, {})
        if client_id and client_id in seen:
            inc = next((i for i in store.list_incidents(include_private=True) if i["id"] == seen[client_id]), None)
            if inc is not None:
                return {"ok": True, "duplicate": True, "merged": False, "incident": inc}
        body = clean_text(text, 500)
        label = TEMPLATES.get(template, TEMPLATES["alta"])
        res = create_triage(store, f"{label}: {body}" if body else label, reporter=clean_text(reporter, 40) or "staff",
                            zone_id=zone_id or None)
        if client_id:
            seen[client_id] = res["incident"]["id"]
            if len(seen) > MAX_REPORT_KEYS:
                for key in list(seen)[: len(seen) - MAX_REPORT_KEYS]:
                    seen.pop(key, None)
            jset(store, K_REPORTS, seen)
        return {"ok": True, "duplicate": False, "merged": res["merged"], "incident": res["incident"]}


# ---------- sarcini ----------
def _instruction(rec: dict, decision: dict, names: dict[str, str]) -> str:
    action = rec.get("action") or {}
    if action.get("kind") == "staff":
        n = int(action.get("security", 0))
        src = names.get(action.get("from_zone_id", ""), action.get("from_zone_id", ""))
        dst = names.get(action.get("to_zone_id", ""), action.get("to_zone_id", ""))
        return f"Mută {n} agenți de la {src} la {dst}."
    applied = decision.get("applied") or []
    return applied[0] if applied else rec.get("title", "")


def list_tasks(store: StateStore, zone_id: str | None = None, role: str | None = None) -> list[dict[str, Any]]:
    """Sarcini derivate determinist din deciziile aprobate de tip staff/playbook/open_gate/open_counter.

    ID-ul sarcinii e `task_<rec_id>`, deci derivarea e idempotentă. Confirmările sunt intrări în Decision Log.
    """
    with OPS_LOCK:
        recs = {r["id"]: r for r in store.list_recommendations()}
        names = {z["id"]: z.get("name", z["id"]) for z in store.list_zones()}
        decisions = store.list_decisions()
        confirms: dict[str, dict] = {}
        for d in decisions:
            if d.get("kind") == CONFIRM_KIND:
                confirms.setdefault(d["rec_id"], d)
        tasks: list[dict[str, Any]] = []
        done: set[str] = set()
        for d in decisions:
            if d.get("decision") != "approved" or d.get("kind") or d["rec_id"] in done:
                continue
            rec = recs.get(d["rec_id"])
            action = (rec or {}).get("action") or {}
            kind = action.get("kind")
            if kind not in TASK_ROLES:
                continue
            done.add(d["rec_id"])
            zones_of_task = {rec["zone_id"], action.get("from_zone_id")} - {None}
            conf = confirms.get(d["rec_id"])
            tasks.append({
                "id": f"task_{d['rec_id']}", "rec_id": d["rec_id"], "zone_id": rec["zone_id"],
                "zones": sorted(zones_of_task), "role": TASK_ROLES[kind], "title": rec.get("title", ""),
                "instruction": _instruction(rec, d, names), "decided_at": d.get("at"), "decided_clock": d.get("clock"),
                "status": "confirmed" if conf else "pending",
                "confirmed_at": conf.get("at") if conf else None, "confirmed_by": conf.get("by") if conf else None,
                "confirm_seconds": conf.get("reaction_seconds") if conf else None,
            })
        if zone_id:
            tasks = [t for t in tasks if zone_id in t["zones"]]
        for t in tasks:
            t.pop("zones")
        if role:
            tasks = [t for t in tasks if t["role"] in (role, "toate")]
        tasks.sort(key=lambda t: (t["status"] == "confirmed", t["decided_at"] or ""))
        return tasks


def confirm_task(store: StateStore, task_id: str, by: str = "staff", now: datetime | None = None) -> dict[str, Any]:
    """Confirmă o sarcină: scrie o intrare în Decision Log. A doua confirmare e ignorată (idempotent)."""
    with OPS_LOCK:
        task = next((t for t in list_tasks(store) if t["id"] == task_id), None)
        if task is None:
            raise OpsError(404, "Sarcina nu există.")
        if task["status"] == "confirmed":
            dec = next(d for d in store.list_decisions() if d.get("kind") == CONFIRM_KIND and d["rec_id"] == task["rec_id"])
            return {"ok": True, "duplicate": True, "task": task, "decision": dec}
        now = now or datetime.now(timezone.utc)
        by = clean_text(by, 40) or "staff"
        dec = store.add_decision({
            "rec_id": task["rec_id"], "decision": "approved", "kind": CONFIRM_KIND, "by": by,
            "note": f"Confirmare sarcină {task_id} de către staff", "clock": fmt_clock(get_clock_min(store)),
            "at": now.isoformat(), "title": task["title"], "zone_id": task["zone_id"], "reason": "",
            "data_used": {}, "applied": [f"sarcină confirmată: {task['instruction']}"],
            "reaction_seconds": _seconds_between(task["decided_at"], now),
        })
        store.append_event("decision.made", "admin", {
            "decision_id": dec["id"], "rec_id": task["rec_id"], "decision": "confirmed",
            "zone_id": task["zone_id"], "title": task["title"]})
        task = next(t for t in list_tasks(store) if t["id"] == task_id)
        return {"ok": True, "duplicate": False, "task": task, "decision": dec}
