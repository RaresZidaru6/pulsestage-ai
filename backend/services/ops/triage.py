"""Triaj din text liber (reguli de cuvinte-cheie, fără diacritice), dispecerat crowd-aware, scenariul medical."""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

from app.store import StateStore, now_iso

from . import config as C
from .engine import OPS_LOCK, OpsError, build_ctx, new_id
from .forecast import forecast_all
from .geo import detect_zone, norm_text, route

SEV_RANK = {"critical": 0, "warning": 1, "info": 2}
LABELS = {
    "medical": "Incident medical", "fire": "Incendiu / fum", "security": "Incident de securitate", "crowd": "Aglomerație",
    "lost_child": "Copil pierdut", "facility": "Problemă tehnică", "lost_and_found": "Obiect pierdut/găsit", "other": "Raport staff",
}
ACTIONS = {
    "medical": ["Trimite echipa medicală", "Eliberează culoarul de acces", "Notifică securitatea din zonă"],
    "fire": ["Alertează pompierii", "Evacuează zona", "Închide alimentarea electrică din zonă"],
    "security": ["Trimite doi agenți de securitate", "Separă persoanele implicate"],
    "crowd": ["Redirecționează fluxul", "Verifică recomandările de redirecționare"],
    "lost_child": ["Anunță securitatea la toate porțile", "Păstrează copilul într-un punct vizibil"],
    "facility": ["Trimite echipa tehnică"],
    "lost_and_found": ["Notează obiectul la punctul de informații"],
    "other": ["Verifică manual raportul"],
}


def _hit(text: str, kw: str) -> bool:
    pat = r"\b" + re.escape(kw) + (r"\w*" if len(kw) >= 5 else r"\b")
    return re.search(pat, text) is not None


def classify(text: str) -> dict[str, Any]:
    t = norm_text(text)
    best: tuple[int, int, str, str, list[str]] | None = None
    for idx, (typ, sev, kws) in enumerate(C.TRIAGE_RULES):
        found = [k for k in kws if _hit(t, k)]
        if found:
            cand = (SEV_RANK[sev], idx, typ, sev, found)
            if best is None or cand[:2] < best[:2]:
                best = cand
    if best is None:
        return {"type": "other", "severity": "info", "keywords": []}
    return {"type": best[2], "severity": best[3], "keywords": best[4]}


def find_medical_post(zones: list[dict]) -> dict | None:
    for z in zones:
        if z.get("type") == "service" and (
            "medical" in z.get("id", "") or any("paramedic" in norm_text(a) for a in z.get("amenities", []))):
            return z
    return None


def dispatch_for(store: StateStore, target_zone: str) -> dict[str, Any] | None:
    """Ruta dispeceratului: poate folosi coridorul de urgență și ocolește zonele critice; ETA ține cont de mulțime."""
    ctx = build_ctx(store)
    post = find_medical_post(ctx.zones)
    if post is None:
        return None
    fmap = {f["zone_id"]: f for f in forecast_all(ctx)}
    critical = {zid for zid, f in fmap.items() if f["level"] == "critical"}
    r = route(ctx.zones, post["id"], target_zone, dispatch=True, critical=critical)
    if r is None:
        return None
    names = {z["id"]: z.get("name", z["id"]) for z in ctx.zones}
    crowded = [zid for zid in r["path"][1:] if (fmap.get(zid) or {}).get("density", 0) >= 2.0]
    eta = round(r["minutes"] + C.CROWD_PENALTY_MIN * len(crowded), 1)
    return {
        "from_zone_id": post["id"], "to_zone_id": target_zone, "route": r["path"], "route_names": [names[p] for p in r["path"]],
        "distance_m": r["distance_m"], "eta_min": eta, "crowd_delay_min": round(C.CROWD_PENALTY_MIN * len(crowded), 1),
        "avoided_critical": sorted(critical - {post["id"], target_zone}), "through_critical": r["through_critical"],
        "uses_emergency_corridor": r["uses_corridor"],
    }


def _parse_ts(ts: str | None) -> datetime | None:
    try:
        dt = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except (ValueError, TypeError):
        return None


def create_triage(store: StateStore, text: str, reporter: str = "staff", zone_id: str | None = None,
                  now: datetime | None = None) -> dict[str, Any]:
    """Incident privat din text liber; comasează duplicatele (același tip + aceeași zonă în 10 min)."""
    from .publicops import clean_text

    with OPS_LOCK:
        text = clean_text(text, 500)
        if not text:
            raise OpsError(422, "Textul raportului e gol.")
        now = now or datetime.now(timezone.utc)
        zones = store.list_zones()
        zid = zone_id if zone_id and any(z["id"] == zone_id for z in zones) else detect_zone(text, zones)
        c = classify(text)
        for inc in store.list_incidents(include_private=True):
            if inc.get("source") != "triage" or inc.get("resolved") or inc.get("type") != c["type"] or inc.get("affected_zone_id") != zid:
                continue
            ts = _parse_ts(inc.get("timestamp"))
            if ts and 0 <= (now - ts).total_seconds() <= C.TRIAGE_DEDUP_MIN * 60:
                tri = dict(inc.get("triage") or {})
                tri["reports"] = int(tri.get("reports", 1)) + 1
                tri["keywords"] = sorted(set(tri.get("keywords", [])) | set(c["keywords"]))
                sev = c["severity"] if SEV_RANK[c["severity"]] < SEV_RANK.get(inc.get("severity", "info"), 2) else inc["severity"]
                upd = store.update_incident(inc["id"], {"triage": tri, "severity": sev})
                return {"incident": upd, "merged": True}
        name = next((z.get("name") for z in zones if z["id"] == zid), None)
        disp = dispatch_for(store, zid) if c["type"] == "medical" and zid else None
        inc = store.add_incident({
            "id": new_id("inc"), "type": c["type"], "severity": c["severity"],
            "title": f"{LABELS[c['type']]}{' · ' + name if name else ''}", "description": text, "affected_zone_id": zid,
            "timestamp": now.isoformat(), "resolved": False, "private": True, "source": "triage",
            "triage": {"keywords": c["keywords"], "reporter": clean_text(reporter, 40) or "staff", "reports": 1,
                       "suggested_actions": ACTIONS[c["type"]], "dispatch": disp},
        })
        store.append_event("incident.published", "admin", {k: inc.get(k) for k in ("id", "type", "severity", "title", "affected_zone_id", "private")})
        return {"incident": inc, "merged": False}


def medical_scenario(store: StateStore, zone_id: str = "techno_tent", now: datetime | None = None) -> dict[str, Any]:
    zones = store.list_zones()
    z = next((x for x in zones if x["id"] == zone_id), None)
    if z is None:
        raise OpsError(404, "Zona nu există.")
    res = create_triage(store, f"Persoană leșinată lângă {z.get('name', zone_id)}, nu răspunde, necesită medic", "scenariu", zone_id, now)
    return {"ok": True, "incident": res["incident"], "merged": res["merged"],
            "dispatch": (res["incident"].get("triage") or {}).get("dispatch")}
