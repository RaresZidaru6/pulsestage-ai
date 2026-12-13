"""Interfața de stare (StateStore) și implementarea în memorie (MemoryStore).

Toate valorile sunt dict-uri JSON-serializabile, compatibile cu data/*.json.
Routerele și serviciile accesează starea DOAR prin această interfață.
"""
from __future__ import annotations

import copy
import threading
from datetime import datetime, timezone
from typing import Any, Protocol, runtime_checkable

from app.seed import load_seed


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _dt(value: str) -> datetime:
    """ISO 8601 cu sau fără „Z”, întotdeauna cu fus (comparații pentru retenție)."""
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


@runtime_checkable
class StateStore(Protocol):
    def get_state(self) -> dict: ...  # {"zones", "lineup", "incidents" (publice), "meta"}
    def list_zones(self) -> list[dict]: ...
    def get_zone(self, zone_id: str) -> dict | None: ...
    def save_zone(self, zone: dict) -> None: ...
    def list_lineup(self) -> list[dict]: ...
    def save_artist(self, artist: dict) -> None: ...
    def list_incidents(self, include_private: bool = False) -> list[dict]: ...
    def add_incident(self, incident: dict) -> dict: ...
    def update_incident(self, incident_id: str, patch: dict) -> dict | None: ...
    def get_meta(self, key: str) -> str | None: ...
    def set_meta(self, key: str, value: str) -> None: ...
    def upsert_plan(self, client_id: str, plan: dict) -> None: ...
    def list_plans(self) -> list[dict]: ...
    def add_recommendation(self, rec: dict) -> dict: ...
    def update_recommendation(self, rec_id: str, patch: dict) -> dict | None: ...
    def list_recommendations(self, status: str | None = None) -> list[dict]: ...
    def add_decision(self, decision: dict) -> dict: ...
    def list_decisions(self) -> list[dict]: ...
    def add_help_request(self, req: dict) -> dict: ...
    def list_help_requests(self) -> list[dict]: ...
    def append_event(self, type: str, audience: str, data: dict) -> int: ...  # audience: public|admin|staff
    def list_events(self, after_id: int = 0, audience: str | None = None) -> list[dict]: ...
    def latest_event_id(self) -> int: ...  # cel mai mare id existent (0 dacă nu există evenimente)
    def add_zone_snapshot(self, snap: dict) -> None: ...
    def list_zone_snapshots(self) -> list[dict]: ...
    def add_forecast_log(self, entry: dict) -> None: ...
    def list_forecast_log(self) -> list[dict]: ...
    # grupuri (cod de 6 caractere, expiră; membri anonimi: client_id + zone_id)
    def create_group(self, group: dict) -> dict: ...  # {"code", "created_at", "expires_at"}
    def get_group(self, code: str) -> dict | None: ...
    def upsert_group_member(self, code: str, member: dict) -> None: ...  # {"client_id", "zone_id", "joined_at"}
    def list_group_members(self, code: str) -> list[dict]: ...
    def purge_groups(self, now: str) -> int: ...  # șterge grupurile cu expires_at <= now (și membrii)
    # coadă virtuală (bonuri; `token` e secret și nu iese în evenimente publice)
    def add_queue_ticket(self, zone_id: str, token: str, created_at: str) -> dict: ...  # atribuie `number`
    def get_queue_ticket(self, token: str) -> dict | None: ...
    def list_queue_tickets(self, zone_id: str) -> list[dict]: ...  # sortate după number
    def call_next_queue_ticket(self, zone_id: str, called_at: str) -> dict | None: ...  # cel mai mic număr „waiting”
    def purge_queue_tickets(self, before: str) -> int: ...  # șterge bonurile create înainte de `before`
    def upsert_push_subscription(self, sub: dict) -> None: ...  # {"endpoint", "p256dh", "auth"}; anonim
    def list_push_subscriptions(self) -> list[dict]: ...
    def delete_push_subscription(self, endpoint: str) -> bool: ...
    def reset(self) -> None: ...  # revine la seed din data/*.json


def _c(value: Any) -> Any:
    return copy.deepcopy(value)


class MemoryStore:
    """Stare în memorie, thread-safe. Returnează mereu copii (nu referințe interne).

    Convenții: incidentele noi se inserează la început; `list_events(audience=X)`
    returnează exact evenimentele cu audiența X (None = toate); id-ul evenimentului
    e un întreg strict crescător, care nu se resetează la `reset()`.
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._event_seq = 0
        self._seq: dict[str, int] = {}
        self._init_data()

    def _init_data(self) -> None:
        seed = load_seed()
        self._zones: list[dict] = seed["zones"]
        self._lineup: list[dict] = seed["lineup"]
        self._incidents: list[dict] = seed["incidents"]
        self._meta: dict[str, str] = {k: str(v) for k, v in seed["meta"].items()}
        self._plans: dict[str, dict] = {}
        self._recs: list[dict] = []
        self._decisions: list[dict] = []
        self._help: list[dict] = []
        self._events: list[dict] = []
        self._snapshots: list[dict] = []
        self._forecast_log: list[dict] = []
        self._groups: dict[str, dict] = {}
        self._group_members: dict[str, dict[str, dict]] = {}
        self._tickets: list[dict] = []
        self._queue_seq: dict[str, int] = {}
        self._push: dict[str, dict] = {}

    def _next_id(self, prefix: str) -> str:
        self._seq[prefix] = self._seq.get(prefix, 0) + 1
        return f"{prefix}_{self._seq[prefix]:04d}"

    # --- stare ---
    def get_state(self) -> dict:
        with self._lock:
            return {
                "zones": _c(self._zones),
                "lineup": _c(self._lineup),
                "incidents": [_c(i) for i in self._incidents if not i.get("private")],
                "meta": {k: v for k, v in _c(self._meta).items() if not k.startswith("_")},  # `_*` = intern
            }

    # --- zone ---
    def list_zones(self) -> list[dict]:
        with self._lock:
            return _c(self._zones)

    def get_zone(self, zone_id: str) -> dict | None:
        with self._lock:
            return next((_c(z) for z in self._zones if z.get("id") == zone_id), None)

    @staticmethod
    def _upsert(items: list[dict], item: dict) -> None:
        for idx, existing in enumerate(items):
            if existing.get("id") == item.get("id"):
                items[idx] = _c(item)
                return
        items.append(_c(item))

    def save_zone(self, zone: dict) -> None:
        with self._lock:
            self._upsert(self._zones, zone)

    # --- program ---
    def list_lineup(self) -> list[dict]:
        with self._lock:
            return _c(self._lineup)

    def save_artist(self, artist: dict) -> None:
        with self._lock:
            self._upsert(self._lineup, artist)

    # --- incidente ---
    def list_incidents(self, include_private: bool = False) -> list[dict]:
        with self._lock:
            return [_c(i) for i in self._incidents if include_private or not i.get("private")]

    def add_incident(self, incident: dict) -> dict:
        with self._lock:
            inc = _c(incident)
            inc.setdefault("id", f"inc_{int(datetime.now(timezone.utc).timestamp() * 1000)}")
            inc.setdefault("timestamp", now_iso())
            inc.setdefault("resolved", False)
            self._incidents.insert(0, inc)
            return _c(inc)

    def update_incident(self, incident_id: str, patch: dict) -> dict | None:
        with self._lock:
            for inc in self._incidents:
                if inc.get("id") == incident_id:
                    inc.update(_c(patch))
                    return _c(inc)
            return None

    # --- meta ---
    def get_meta(self, key: str) -> str | None:
        with self._lock:
            return self._meta.get(key)

    def set_meta(self, key: str, value: str) -> None:
        with self._lock:
            self._meta[key] = str(value)

    # --- planuri ---
    def upsert_plan(self, client_id: str, plan: dict) -> None:
        with self._lock:
            self._plans[client_id] = {**_c(plan), "client_id": client_id}

    def list_plans(self) -> list[dict]:
        with self._lock:
            return _c(list(self._plans.values()))

    # --- recomandări / decizii ---
    def add_recommendation(self, rec: dict) -> dict:
        with self._lock:
            r = _c(rec)
            r.setdefault("id", self._next_id("rec"))
            self._recs.append(r)
            return _c(r)

    def update_recommendation(self, rec_id: str, patch: dict) -> dict | None:
        with self._lock:
            for r in self._recs:
                if r.get("id") == rec_id:
                    r.update(_c(patch))
                    return _c(r)
            return None

    def list_recommendations(self, status: str | None = None) -> list[dict]:
        with self._lock:
            return [_c(r) for r in self._recs if status is None or r.get("status") == status]

    def add_decision(self, decision: dict) -> dict:
        with self._lock:
            d = _c(decision)
            d.setdefault("id", self._next_id("dec"))
            self._decisions.append(d)
            return _c(d)

    def list_decisions(self) -> list[dict]:
        with self._lock:
            return _c(self._decisions)

    # --- cereri de ajutor ---
    def add_help_request(self, req: dict) -> dict:
        with self._lock:
            h = _c(req)
            h.setdefault("id", self._next_id("help"))
            h.setdefault("created_at", now_iso())
            self._help.append(h)
            return _c(h)

    def list_help_requests(self) -> list[dict]:
        with self._lock:
            return _c(self._help)

    # --- evenimente ---
    def append_event(self, type: str, audience: str, data: dict) -> int:
        with self._lock:
            self._event_seq += 1
            self._events.append(
                {"id": self._event_seq, "type": type, "audience": audience, "at": now_iso(), "data": _c(data)}
            )
            return self._event_seq

    def latest_event_id(self) -> int:
        with self._lock:
            return int(self._events[-1]["id"]) if self._events else 0

    def list_events(self, after_id: int = 0, audience: str | None = None) -> list[dict]:
        with self._lock:
            return [
                _c(e)
                for e in self._events
                if e["id"] > after_id and (audience is None or e["audience"] == audience)
            ]

    # --- istoric pentru prognoză / calibrare ---
    def add_zone_snapshot(self, snap: dict) -> None:
        with self._lock:
            self._snapshots.append({**_c(snap), "at": snap.get("at") or now_iso()})

    def list_zone_snapshots(self) -> list[dict]:
        with self._lock:
            return _c(self._snapshots)

    def add_forecast_log(self, entry: dict) -> None:
        with self._lock:
            e = _c(entry)
            e.setdefault("actual", None)
            e.setdefault("error", None)
            self._forecast_log.append(e)

    def list_forecast_log(self) -> list[dict]:
        with self._lock:
            return _c(self._forecast_log)

    # --- grupuri ---
    def create_group(self, group: dict) -> dict:
        with self._lock:
            g = {"code": group["code"], "created_at": group["created_at"], "expires_at": group["expires_at"]}
            self._groups[g["code"]] = g
            self._group_members[g["code"]] = {}
            return _c(g)

    def get_group(self, code: str) -> dict | None:
        with self._lock:
            g = self._groups.get(code)
            return _c(g) if g else None

    def upsert_group_member(self, code: str, member: dict) -> None:
        with self._lock:
            members = self._group_members[code]  # KeyError dacă grupul nu există (serviciul verifică înainte)
            cid = member["client_id"]
            joined = members.get(cid, {}).get("joined_at") or member.get("joined_at")
            members[cid] = {"client_id": cid, "zone_id": member["zone_id"], "joined_at": joined}

    def list_group_members(self, code: str) -> list[dict]:
        with self._lock:
            return [_c(m) for m in self._group_members.get(code, {}).values()]

    def purge_groups(self, now: str) -> int:
        with self._lock:
            cutoff = _dt(now)
            expired = [c for c, g in self._groups.items() if _dt(g["expires_at"]) <= cutoff]
            for code in expired:
                del self._groups[code]
                self._group_members.pop(code, None)
            return len(expired)

    # --- coadă virtuală ---
    def add_queue_ticket(self, zone_id: str, token: str, created_at: str) -> dict:
        with self._lock:
            number = self._queue_seq.get(zone_id, 0) + 1
            self._queue_seq[zone_id] = number
            t = {"token": token, "zone_id": zone_id, "number": number, "status": "waiting",
                 "created_at": created_at, "called_at": None}
            self._tickets.append(t)
            return _c(t)

    def get_queue_ticket(self, token: str) -> dict | None:
        with self._lock:
            return next((_c(t) for t in self._tickets if t["token"] == token), None)

    def list_queue_tickets(self, zone_id: str) -> list[dict]:
        with self._lock:
            return sorted((_c(t) for t in self._tickets if t["zone_id"] == zone_id), key=lambda t: t["number"])

    def call_next_queue_ticket(self, zone_id: str, called_at: str) -> dict | None:
        with self._lock:
            waiting = [t for t in self._tickets if t["zone_id"] == zone_id and t["status"] == "waiting"]
            if not waiting:
                return None
            nxt = min(waiting, key=lambda t: t["number"])
            nxt["status"] = "called"
            nxt["called_at"] = called_at
            return _c(nxt)

    def purge_queue_tickets(self, before: str) -> int:
        with self._lock:
            cutoff = _dt(before)
            kept = [t for t in self._tickets if _dt(t["created_at"]) >= cutoff]
            removed = len(self._tickets) - len(kept)
            self._tickets = kept
            return removed
    # --- abonamente Web Push (anonime) ---
    def upsert_push_subscription(self, sub: dict) -> None:
        with self._lock:
            self._push[str(sub["endpoint"])] = {"endpoint": str(sub["endpoint"]), "p256dh": str(sub["p256dh"]),
                                                "auth": str(sub["auth"])}

    def list_push_subscriptions(self) -> list[dict]:
        with self._lock:
            return _c(sorted(self._push.values(), key=lambda s: s["endpoint"]))

    def delete_push_subscription(self, endpoint: str) -> bool:
        with self._lock:
            return self._push.pop(endpoint, None) is not None

    def reset(self) -> None:
        with self._lock:
            self._push = {}
            self._seq = {}
            self._init_data()
