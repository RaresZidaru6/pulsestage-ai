"""Geometrie, praguri și graf de zone (funcții pure)."""
from __future__ import annotations

import heapq
import math
import re
import unicodedata
from typing import Any

from . import config as C


def norm_text(text: str) -> str:
    """Litere mici, fără diacritice (pentru alias-uri și cuvinte-cheie)."""
    t = unicodedata.normalize("NFKD", text or "")
    return "".join(ch for ch in t if not unicodedata.combining(ch)).lower()


def zone_area(z: dict) -> float:
    a = z.get("area_m2") or C.ZONE_GEO.get(z.get("id", ""), {}).get("area_m2")
    if a:
        return float(a)
    return max(1.0, float(z.get("max_capacity_people", 1)) / C.DEFAULT_AREA_DIVISOR)


def zone_staff(z: dict) -> dict[str, int]:
    return dict(z.get("staff") or C.ZONE_GEO.get(z.get("id", ""), {}).get("staff") or {})


def thresholds(z: dict) -> tuple[float, float]:
    t = z.get("thresholds") or {}
    return float(t.get("warning", C.WARN_DENSITY)), float(t.get("critical", C.CRIT_DENSITY))


def people_at(z: dict, pct: float) -> float:
    return float(z.get("max_capacity_people", 0)) * pct / 100.0


def density_at(z: dict, pct: float) -> float:
    return round(people_at(z, pct) / zone_area(z), 2)


def level_for(z: dict, pct: float) -> str:
    if z.get("status") == "closed":
        return "closed"
    warn, crit = thresholds(z)
    d = people_at(z, pct) / zone_area(z)
    return "critical" if d >= crit else ("warning" if d >= warn else "ok")


def zone_aliases(z: dict) -> list[str]:
    names = {norm_text(z.get("name", "")), norm_text(z.get("id", "").replace("_", " "))}
    names |= {norm_text(a) for a in (z.get("aliases") or []) + C.ZONE_GEO.get(z.get("id", ""), {}).get("aliases", [])}
    return sorted((n for n in names if n), key=len, reverse=True)


def detect_zone(text: str, zones: list[dict]) -> str | None:
    """Zona menționată în text (alias-uri), cel mai lung alias câștigă."""
    t = norm_text(text)
    best: tuple[int, str] | None = None
    for z in zones:
        for alias in zone_aliases(z):
            if re.search(rf"\b{re.escape(alias)}\b", t):
                if best is None or len(alias) > best[0]:
                    best = (len(alias), z["id"])
    return best[1] if best else None


# ---------- graf ----------
def _dist(a: dict, b: dict) -> float:
    ca, cb = a.get("coordinates") or {}, b.get("coordinates") or {}
    return math.hypot(ca.get("x", 0) - cb.get("x", 0), ca.get("y", 0) - cb.get("y", 0))


def build_graph(zones: list[dict]) -> dict[str, list[tuple[str, float, bool]]]:
    """Listă de adiacență: nod -> [(vecin, metri, coridor_urgență)]. Folosește `links` din zone dacă există."""
    by_id = {z["id"]: z for z in zones}
    links: list[tuple[str, str, bool]] = []
    for z in zones:
        for lk in z.get("links") or []:
            if isinstance(lk, str):
                links.append((z["id"], lk, False))
            elif isinstance(lk, dict) and lk.get("to"):
                links.append((z["id"], lk["to"], bool(lk.get("emergency_corridor"))))
    if not links:
        links = list(C.LINKS)
    g: dict[str, list[tuple[str, float, bool]]] = {zid: [] for zid in by_id}
    for a, b, em in links:
        if a in by_id and b in by_id and a != b:
            d = _dist(by_id[a], by_id[b])
            g[a].append((b, d, em))
            g[b].append((a, d, em))
    return g


def shortest_path(
    zones: list[dict], src: str, dst: str, *, allow_corridor: bool, avoid: set[str] | None = None
) -> dict[str, Any] | None:
    """Dijkstra pe graf. `avoid` = noduri (zone critice) ocolite dacă există alternativă."""
    by_id = {z["id"]: z for z in zones}
    if src not in by_id or dst not in by_id:
        return None
    if src == dst:
        return {"path": [src], "distance_m": 0.0, "uses_corridor": False}
    g = build_graph(zones)
    avoid = {a for a in (avoid or set()) if a not in (src, dst)}
    heap: list[tuple[float, str]] = [(0.0, src)]
    best = {src: 0.0}
    prev: dict[str, tuple[str, bool]] = {}
    while heap:
        d, u = heapq.heappop(heap)
        if u == dst:
            break
        if d > best.get(u, math.inf):
            continue
        for v, w, em in g.get(u, []):
            if em and not allow_corridor:
                continue
            if v in avoid:
                continue
            nd = d + w
            if nd < best.get(v, math.inf):
                best[v] = nd
                prev[v] = (u, em)
                heapq.heappush(heap, (nd, v))
    if dst not in best:
        return None
    path, uses = [dst], False
    cur = dst
    while cur != src:
        cur, em = prev[cur]
        uses = uses or em
        path.append(cur)
    path.reverse()
    return {"path": path, "distance_m": round(best[dst], 1), "uses_corridor": uses}


def route(zones: list[dict], src: str, dst: str, *, dispatch: bool = False, critical: set[str] | None = None) -> dict[str, Any] | None:
    """Ruta publică exclude coridorul de urgență; dispeceratul îl poate folosi și ocolește zonele critice."""
    if dispatch:
        r = shortest_path(zones, src, dst, allow_corridor=True, avoid=critical)
        through_critical = False
        if r is None and critical:
            r = shortest_path(zones, src, dst, allow_corridor=True)
            through_critical = r is not None
    else:
        r = shortest_path(zones, src, dst, allow_corridor=False)
        through_critical = False
    if r is None:
        # zonă neconectată în graf: linie dreaptă (+30%), marcată
        by_id = {z["id"]: z for z in zones}
        if src in by_id and dst in by_id:
            r = {"path": [src, dst], "distance_m": round(_dist(by_id[src], by_id[dst]) * 1.3, 1), "uses_corridor": False, "straight_line": True}
        else:
            return None
    speed = C.PARAMEDIC_M_PER_MIN if dispatch else C.WALK_M_PER_MIN
    r["minutes"] = round(r["distance_m"] / speed, 1)
    r["through_critical"] = through_critical
    return r
