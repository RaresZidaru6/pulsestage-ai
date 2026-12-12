"""Conversii dict <-> rând. Câmpurile necunoscute merg în coloana JSON `extra`/`payload`."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from .models import Artist, Decision, HelpRequest, Incident, Plan, Recommendation, Zone


def utcnow() -> datetime:
    """UTC naiv (SQLite nu păstrează fusul)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def parse_dt(value: Any, default: datetime | None = None) -> datetime:
    if isinstance(value, datetime):
        dt = value
    elif isinstance(value, str) and value:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    else:
        return default if default is not None else utcnow()
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def iso(dt: datetime | None) -> str | None:
    return dt.isoformat(timespec="seconds") + "Z" if dt else None


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


def _split(d: dict[str, Any], cols: tuple[str, ...]) -> tuple[dict[str, Any], dict[str, Any]]:
    known = {k: d[k] for k in cols if k in d}
    extra = {k: v for k, v in d.items() if k not in cols}
    return known, extra


def _merge_out(row: Any, cols: tuple[str, ...], extra_field: str | None, keep_none: tuple[str, ...] = ()) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for c in cols:
        v = getattr(row, c)
        if v is not None or c in keep_none:
            out[c] = v
    if extra_field:
        out.update(getattr(row, extra_field) or {})
    return out


ZONE_COLS = ("id", "name", "type", "capacity_percent", "status", "wait_time_minutes",
             "max_capacity_people", "area_m2", "map_label", "staff")
ARTIST_COLS = ("id", "name", "stage_id", "start_time", "end_time", "status", "delay_minutes", "crowd_draw_index")
INCIDENT_COLS = ("id", "type", "severity", "title", "description", "affected_zone_id", "private",
                 "resolved", "source", "rec_id", "triage", "timestamp")
REC_COLS = ("id", "zone_id", "type", "priority", "status", "created_at", "decided_at")
DECISION_COLS = ("id", "rec_id", "decision", "by", "clock", "at")
HELP_COLS = ("id", "kind", "zone_id", "note", "status")


def zone_to_row(d: dict[str, Any]) -> Zone:
    known, extra = _split(d, ZONE_COLS)
    return Zone(**known, extra=extra or None)


def zone_from_row(r: Zone) -> dict[str, Any]:
    return _merge_out(r, ZONE_COLS, "extra")


def artist_to_row(d: dict[str, Any]) -> Artist:
    known, extra = _split(d, ARTIST_COLS)
    return Artist(**known, extra=extra or None)


def artist_from_row(r: Artist) -> dict[str, Any]:
    return _merge_out(r, ARTIST_COLS, "extra")


def incident_to_row(d: dict[str, Any]) -> Incident:
    known, extra = _split(d, INCIDENT_COLS)
    known["private"] = bool(known.get("private", False))
    known["resolved"] = bool(known.get("resolved", False))
    return Incident(**known, extra=extra or None)


def incident_from_row(r: Incident) -> dict[str, Any]:
    return _merge_out(r, INCIDENT_COLS, "extra", keep_none=())


def rec_to_row(d: dict[str, Any]) -> Recommendation:
    known, extra = _split(d, REC_COLS)
    return Recommendation(**known, payload=extra or None)


def rec_from_row(r: Recommendation) -> dict[str, Any]:
    return _merge_out(r, REC_COLS, "payload")


def decision_to_row(d: dict[str, Any]) -> Decision:
    known, extra = _split(d, DECISION_COLS)
    return Decision(**known, payload=extra or None)


def decision_from_row(r: Decision) -> dict[str, Any]:
    return _merge_out(r, DECISION_COLS, "payload")


def help_to_row(d: dict[str, Any], now: datetime) -> HelpRequest:
    known, extra = _split(d, HELP_COLS)
    at = parse_dt(d.get("at"), now)
    extra.pop("at", None)
    return HelpRequest(**known, at=at, extra=extra or None)


def help_from_row(r: HelpRequest) -> dict[str, Any]:
    out = _merge_out(r, HELP_COLS, "extra")
    out["at"] = iso(r.at)
    return out


def plan_from_row(r: Plan) -> dict[str, Any]:
    return {"client_id": r.client_id, "slot_ids": list(r.slot_ids or []),
            "zone_id": r.zone_id, "updated_at": iso(r.updated_at)}
