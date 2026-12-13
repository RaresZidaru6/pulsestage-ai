"""Coadă virtuală la zonele de mâncare (IDEAS #3): bonuri anonime, ETA determinist cu interval.

Bonul are `token` (secret, doar la emitere și în URL-ul bonului) și `number` (public).
Evenimentul `queue.called` conține doar zona și numărul. Funcțiile pure sunt `served_rate`,
`eta_interval` și `ticket_view`; restul trec prin `StateStore`.
"""
from __future__ import annotations

import math
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Sequence

from app.store import StateStore
from services.ops.engine import OpsError

FOOD_ZONE_TYPE = "food"
CALLED_EVENT = "queue.called"
TICKET_TTL_HOURS = 12            # retenția bonurilor
DEFAULT_RATE_PER_MIN = 1.5       # ritmul de servire presupus când nu există date (presupunere demo)
RATE_WINDOW_MIN = 20             # fereastra în care se măsoară ritmul observat
MIN_RATE_SAMPLES = 3             # sub acest număr de chemări în fereastră, se folosește ritmul presupus
ETA_LOW = 0.7                    # interval în jurul estimării
ETA_HIGH = 1.4


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _parse(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def served_rate(called_at: Sequence[datetime], now: datetime) -> float:
    """Ritmul de servire (chemări pe minut) din fereastra observată; presupus dacă nu sunt suficiente date."""
    start = now - timedelta(minutes=RATE_WINDOW_MIN)
    n = sum(1 for t in called_at if start <= t <= now)
    if n < MIN_RATE_SAMPLES:
        return DEFAULT_RATE_PER_MIN
    return n / RATE_WINDOW_MIN


def eta_interval(ahead: int, rate_per_min: float) -> dict[str, int]:
    """Interval (minute) până la chemare pentru `ahead` persoane înaintea bonului."""
    if ahead <= 0:
        return {"low_min": 0, "high_min": 0}
    base = ahead / rate_per_min
    return {"low_min": int(math.floor(base * ETA_LOW)), "high_min": int(math.ceil(base * ETA_HIGH))}


def ticket_view(ticket: dict, zone_tickets: Sequence[dict], now: datetime) -> dict[str, Any]:
    """Poziția și ETA unui bon, din lista bonurilor zonei. Funcție pură."""
    if ticket["status"] == "called":
        return {"number": ticket["number"], "zone_id": ticket["zone_id"], "status": "called",
                "position": 0, "eta_min": {"low_min": 0, "high_min": 0}, "updated_at": _iso(now)}
    ahead = sum(1 for t in zone_tickets if t["status"] == "waiting" and t["number"] < ticket["number"])
    called_times = [_parse(t["called_at"]) for t in zone_tickets if t.get("called_at")]
    rate = served_rate(called_times, now)
    return {"number": ticket["number"], "zone_id": ticket["zone_id"], "status": "waiting",
            "position": ahead + 1, "eta_min": eta_interval(ahead, rate), "updated_at": _iso(now)}


def _require_food_zone(store: StateStore, zone_id: str) -> None:
    zone = store.get_zone(zone_id)
    if zone is None:
        raise OpsError(404, "Zona nu există.")
    if zone.get("type") != FOOD_ZONE_TYPE:
        raise OpsError(400, "Coada virtuală este disponibilă doar la zonele de mâncare.")


def _purge(store: StateStore, now: datetime) -> None:
    store.purge_queue_tickets(_iso(now - timedelta(hours=TICKET_TTL_HOURS)))


def issue_ticket(store: StateStore, zone_id: str, now: datetime | None = None) -> dict[str, Any]:
    now = now or _now()
    _require_food_zone(store, zone_id)
    _purge(store, now)
    token = secrets.token_urlsafe(24)
    ticket = store.add_queue_ticket(zone_id, token, _iso(now))
    view = ticket_view(ticket, store.list_queue_tickets(zone_id), now)
    return {"number": view["number"], "token": token, "zone_id": zone_id, "status": view["status"],
            "position": view["position"], "eta_min": view["eta_min"]}


def ticket_status(store: StateStore, token: str, now: datetime | None = None) -> dict[str, Any]:
    now = now or _now()
    _purge(store, now)
    ticket = store.get_queue_ticket(token)
    if ticket is None:
        raise OpsError(404, "Bonul nu există sau a expirat.")
    return ticket_view(ticket, store.list_queue_tickets(ticket["zone_id"]), now)


def call_next(store: StateStore, zone_id: str, now: datetime | None = None) -> dict[str, Any]:
    """Cheamă bonul cu cel mai mic număr care așteaptă. Emite `queue.called` fără token."""
    now = now or _now()
    _require_food_zone(store, zone_id)
    called = store.call_next_queue_ticket(zone_id, _iso(now))
    if called is not None:
        store.append_event(CALLED_EVENT, "public", {"zone_id": zone_id, "number": called["number"]})
    waiting = sum(1 for t in store.list_queue_tickets(zone_id) if t["status"] == "waiting")
    return {"zone_id": zone_id, "called_number": called["number"] if called else None, "waiting": waiting}
