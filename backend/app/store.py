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
    def add_zone_snapshot(self, snap: dict) -> None: ...
    def list_zone_snapshots(self) -> list[dict]: ...
    def add_forecast_log(self, entry: dict) -> None: ...
    def list_forecast_log(self) -> list[dict]: ...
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

    def reset(self) -> None:
        with self._lock:
            self._seq = {}
            self._init_data()
