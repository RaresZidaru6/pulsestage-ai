"""Grupuri cu cod (IDEAS #2): creare, membri anonimi, punct de întâlnire determinist.

Un membru e un `client_id` anonim plus o zonă aleasă manual. Fără nume și fără GPS.
Funcțiile pure (`new_code`, `meeting_point`) nu ating starea; restul trec prin `StateStore`.
"""
from __future__ import annotations

import heapq
import math
import secrets
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any, Sequence

from app.store import StateStore
from services.ops import config as C
from services.ops import engine
from services.ops.engine import OpsError
from services.ops.geo import build_graph

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # fără 0, O, 1, I, L (ambigue la citire)
CODE_LENGTH = 6
GROUP_TTL_HOURS = 12
MAX_MEMBERS = 12
CREATE_ATTEMPTS = 10

Graph = dict[str, list[tuple[str, float, bool]]]
_CLOSED_LEVELS = frozenset({"critical", "closed"})


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _parse(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def new_code() -> str:
    """Cod aleatoriu criptografic din alfabetul fără caractere ambigue."""
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def _dijkstra(graph: Graph, src: str) -> dict[str, float]:
    """Timpul minim de mers (minute) din `src`. Coridoarele de urgență sunt rezervate și se ocolesc."""
    dist: dict[str, float] = {src: 0.0}
    heap: list[tuple[float, str]] = [(0.0, src)]
    while heap:
        d, node = heapq.heappop(heap)
        if d > dist.get(node, math.inf):
            continue
        for nxt, metres, corridor in graph.get(node, []):
            if corridor:
                continue
            nd = d + metres / C.WALK_M_PER_MIN
            if nd < dist.get(nxt, math.inf):
                dist[nxt] = nd
                heapq.heappush(heap, (nd, nxt))
    return dist


def _zone_state(zone: dict, forecast: dict | None) -> tuple[bool, float]:
    """(zonă închisă sau critică acum ori în orizonturi, procentajul maxim așteptat)."""
    fc = forecast or {}
    horizons = fc.get("forecast") or []
    levels = {fc.get("level"), *(h.get("level") for h in horizons)}
    closed = zone.get("status") == "closed" or bool(levels & _CLOSED_LEVELS)
    pcts = [float(h["pct"]) for h in horizons if h.get("pct") is not None]
    if fc.get("now_pct") is not None:
        pcts.append(float(fc["now_pct"]))
    peak = max(pcts) if pcts else float(zone.get("capacity_percent") or 0)
    return closed, peak


def _route_total(counts: Counter, dists: dict[str, dict[str, float]], target: str) -> float | None:
    total = 0.0
    for src, n in counts.items():
        d = dists[src].get(target)
        if d is None:
            return None
        total += n * d
    return total


def meeting_point(
    zones: Sequence[dict],
    graph: Graph,
    forecast: Sequence[dict] | None,
    member_zone_ids: Sequence[str],
) -> dict[str, Any] | None:
    """Punctul de întâlnire: zona necritică, nesaturată dacă există, cu cel mai mic cost total de traseu.

    Costul total = Σ (membri în zona sursă × minute de mers până în candidată), pe graful `links`
    fără coridoare de urgență. Egalitățile se rezolvă după `zone_id` (determinist).
    Întoarce None dacă nu sunt membri sau nicio zonă nu e disponibilă.
    """
    if not member_zone_ids:
        return None
    by_id = {z["id"]: z for z in zones}
    fc_by_id = {f["zone_id"]: f for f in (forecast or [])}
    states = {zid: _zone_state(by_id[zid], fc_by_id.get(zid)) for zid in sorted(by_id)}
    open_ids = [zid for zid, (closed, _) in states.items() if not closed]
    unsaturated = [zid for zid in open_ids if states[zid][1] < C.TARGET_PCT]
    pool = unsaturated or open_ids

    counts = Counter(z for z in member_zone_ids if z in by_id)
    if not counts:
        return None
    dists = {src: _dijkstra(graph, src) for src in counts}

    best: tuple[float, str] | None = None
    for cand in pool:
        total = _route_total(counts, dists, cand)
        if total is not None and (best is None or (total, cand) < best):
            best = (total, cand)
    if best is None:
        return None
    total, cand = best
    return {"zone_id": cand, "name": by_id[cand].get("name", cand), "total_minutes": round(total, 1)}


def _norm(code: str) -> str:
    return code.strip().upper()


def _purge(store: StateStore, now: datetime) -> None:
    store.purge_groups(_iso(now))


def _active(store: StateStore, code: str, now: datetime) -> dict:
    group = store.get_group(_norm(code))
    if group is None or _parse(group["expires_at"]) <= now:
        raise OpsError(404, "Grupul nu există sau a expirat.")
    return group


def create_group(store: StateStore, now: datetime | None = None) -> dict[str, Any]:
    now = now or _now()
    _purge(store, now)
    for _ in range(CREATE_ATTEMPTS):
        code = new_code()
        if store.get_group(code) is None:
            group = store.create_group({
                "code": code, "created_at": _iso(now),
                "expires_at": _iso(now + timedelta(hours=GROUP_TTL_HOURS)),
            })
            return {**group, "max_members": MAX_MEMBERS}
    raise OpsError(503, "Nu am reușit să generez un cod. Încearcă din nou.")


def group_view(store: StateStore, code: str, now: datetime | None = None) -> dict[str, Any]:
    """Vederea publică a grupului: zone cu număr de membri și punctul propus. Fără identificatori de client."""
    now = now or _now()
    group = _active(store, code, now)
    members = store.list_group_members(group["code"])
    per_zone = Counter(m["zone_id"] for m in members)
    zones = store.list_zones()
    forecast = engine.compute_forecasts(store)["zones"]
    point = meeting_point(zones, build_graph(zones), forecast, [m["zone_id"] for m in members])
    return {
        "code": group["code"],
        "expires_at": group["expires_at"],
        "member_count": len(members),
        "max_members": MAX_MEMBERS,
        "zones": [{"zone_id": zid, "members": n} for zid, n in sorted(per_zone.items())],
        "meeting_point": point,
    }


def join_group(store: StateStore, code: str, client_id: str, zone_id: str, now: datetime | None = None) -> dict[str, Any]:
    now = now or _now()
    group = _active(store, code, now)
    if store.get_zone(zone_id) is None:
        raise OpsError(404, "Zona nu există.")
    members = store.list_group_members(group["code"])
    known = {m["client_id"] for m in members}
    if client_id not in known and len(members) >= MAX_MEMBERS:
        raise OpsError(409, f"Grupul e plin (maximum {MAX_MEMBERS} membri).")
    store.upsert_group_member(group["code"], {"client_id": client_id, "zone_id": zone_id, "joined_at": _iso(now)})
    return group_view(store, group["code"], now)
