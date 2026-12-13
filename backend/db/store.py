"""SqliteStore: implementează protocolul StateStore (vezi backend/app/store.py)."""
from __future__ import annotations

import json
from collections.abc import Callable
from datetime import datetime
from pathlib import Path
from typing import Any

from sqlalchemy import delete, func, text
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from . import rows
from .engine import make_engine
from .migrations import migrate
from .models import (ALL_TABLES, Artist, Decision, Event, ForecastLog, Group, GroupMember, HelpRequest,
                     Incident, Meta, Plan, PushSubscription, QueueTicket, Recommendation, Zone, ZoneSnapshot)
from .retention import purge_expired, purge_groups, purge_push_subscriptions, purge_queue_tickets
from .seed import seed

_ROWID = text("rowid")


def _decode_meta(value: str | None) -> Any:
    if value and value[:1] in "{[":
        try:
            return json.loads(value)
        except ValueError:
            pass
    return value


class SqliteStore:
    def __init__(self, db_path: str | Path | None = None, *, data_dir: Path | None = None,
                 clock: Callable[[], datetime] | None = None) -> None:
        """`clock` întoarce UTC naiv; injectabil pentru teste (retenție)."""
        self.engine = make_engine(db_path)
        self.data_dir = data_dir
        self.clock = clock or rows.utcnow
        migrate(self.engine)
        with Session(self.engine) as s:
            if s.get(Meta, "seeded") is None:
                seed(s, self.data_dir)
                s.commit()

    def _s(self) -> Session:
        return Session(self.engine)

    # ---- stare agregată ----
    def get_state(self) -> dict[str, Any]:
        with self._s() as s:
            meta = {m.key: _decode_meta(m.value) for m in s.exec(select(Meta))}
        meta = {k: v for k, v in meta.items() if not str(k).startswith("_")}  # `_*` = intern
        return {"zones": self.list_zones(), "lineup": self.list_lineup(),
                "incidents": self.list_incidents(False), "meta": meta}

    # ---- zone ----
    def list_zones(self) -> list[dict]:
        with self._s() as s:
            return [rows.zone_from_row(r) for r in s.exec(select(Zone).order_by(_ROWID))]

    def get_zone(self, zone_id: str) -> dict | None:
        with self._s() as s:
            r = s.get(Zone, zone_id)
            return rows.zone_from_row(r) if r else None

    def save_zone(self, zone: dict) -> None:
        with self._s() as s:
            s.merge(rows.zone_to_row(zone))
            s.commit()

    # ---- program ----
    def list_lineup(self) -> list[dict]:
        with self._s() as s:
            return [rows.artist_from_row(r) for r in s.exec(select(Artist).order_by(_ROWID))]

    def save_artist(self, artist: dict) -> None:
        with self._s() as s:
            s.merge(rows.artist_to_row(artist))
            s.commit()

    # ---- incidente ----
    def list_incidents(self, include_private: bool = False) -> list[dict]:
        with self._s() as s:
            q = select(Incident).order_by(_ROWID)
            if not include_private:
                q = q.where(Incident.private == False)  # noqa: E712
            return [rows.incident_from_row(r) for r in s.exec(q)]

    def add_incident(self, incident: dict) -> dict:
        d = dict(incident)
        d.setdefault("id", rows.new_id("inc"))
        d.setdefault("timestamp", rows.iso(self.clock()))
        with self._s() as s:
            is_new = s.get(Incident, d["id"]) is None
            s.merge(rows.incident_to_row(d))
            if is_new:  # incidentele noi sunt primele (ca în MemoryStore): rowid sub minimul existent
                s.exec(text("UPDATE incidents SET rowid = (SELECT COALESCE(MIN(rowid), 1) - 1 FROM incidents) "
                            "WHERE id = :id").bindparams(id=d["id"]))
            s.commit()
            return rows.incident_from_row(s.get(Incident, d["id"]))

    def update_incident(self, incident_id: str, patch: dict) -> dict | None:
        with self._s() as s:
            r = s.get(Incident, incident_id)
            if r is None:
                return None
            merged = {**rows.incident_from_row(r), **patch, "id": incident_id}
            s.merge(rows.incident_to_row(merged))
            s.commit()
            return rows.incident_from_row(s.get(Incident, incident_id))

    # ---- meta ----
    def get_meta(self, key: str) -> str | None:
        with self._s() as s:
            m = s.get(Meta, key)
            return m.value if m else None

    def set_meta(self, key: str, value: str) -> None:
        with self._s() as s:
            s.merge(Meta(key=key, value=value))
            s.commit()

    # ---- planuri (anonime, cu retenție) ----
    def upsert_plan(self, client_id: str, plan: dict) -> None:
        with self._s() as s:
            s.merge(Plan(client_id=client_id, slot_ids=list(plan.get("slot_ids") or []),
                         zone_id=plan.get("zone_id"), updated_at=self.clock()))
            s.commit()

    def list_plans(self) -> list[dict]:
        with self._s() as s:
            return [rows.plan_from_row(r) for r in s.exec(select(Plan).order_by(_ROWID))]

    # ---- recomandări ----
    def add_recommendation(self, rec: dict) -> dict:
        d = dict(rec)
        d.setdefault("id", rows.new_id("rec"))
        d.setdefault("created_at", rows.iso(self.clock()))
        with self._s() as s:
            s.merge(rows.rec_to_row(d))
            s.commit()
            return rows.rec_from_row(s.get(Recommendation, d["id"]))

    def update_recommendation(self, rec_id: str, patch: dict) -> dict | None:
        with self._s() as s:
            r = s.get(Recommendation, rec_id)
            if r is None:
                return None
            merged = {**rows.rec_from_row(r), **patch, "id": rec_id}
            s.merge(rows.rec_to_row(merged))
            s.commit()
            return rows.rec_from_row(s.get(Recommendation, rec_id))

    def list_recommendations(self, status: str | None = None) -> list[dict]:
        with self._s() as s:
            q = select(Recommendation).order_by(_ROWID)
            if status is not None:
                q = q.where(Recommendation.status == status)
            return [rows.rec_from_row(r) for r in s.exec(q)]

    # ---- decizii (append-only) ----
    def add_decision(self, decision: dict) -> dict:
        d = dict(decision)
        d.setdefault("id", rows.new_id("dec"))
        d.setdefault("at", rows.iso(self.clock()))
        with self._s() as s:
            if s.get(Decision, d["id"]) is not None:
                raise ValueError(f"decizia {d['id']} există deja (jurnal append-only)")
            s.add(rows.decision_to_row(d))
            s.commit()
            return rows.decision_from_row(s.get(Decision, d["id"]))

    def list_decisions(self) -> list[dict]:
        with self._s() as s:
            return [rows.decision_from_row(r) for r in s.exec(select(Decision).order_by(_ROWID))]

    # ---- cereri de ajutor (private, cu retenție) ----
    def add_help_request(self, req: dict) -> dict:
        d = dict(req)
        d.setdefault("id", rows.new_id("help"))
        with self._s() as s:
            s.merge(rows.help_to_row(d, self.clock()))
            s.commit()
            return rows.help_from_row(s.get(HelpRequest, d["id"]))

    def list_help_requests(self) -> list[dict]:
        with self._s() as s:
            return [rows.help_from_row(r) for r in s.exec(select(HelpRequest).order_by(_ROWID))]

    # ---- evenimente (append-only, sursă SSE) ----
    def append_event(self, type: str, audience: str, data: dict) -> int:  # noqa: A002
        with self._s() as s:
            ev = Event(type=type, audience=audience, data=data, at=rows.iso(self.clock()))
            s.add(ev)
            s.commit()
            return int(ev.id)  # type: ignore[arg-type]

    def latest_event_id(self) -> int:
        with self._s() as s:
            return int(s.exec(select(func.max(Event.id))).one() or 0)  # type: ignore[arg-type]

    def list_events(self, after_id: int = 0, audience: str | None = None) -> list[dict]:
        """Filtrul de audiență e exact (public vezi doar public); None = toate."""
        with self._s() as s:
            q = select(Event).where(Event.id > after_id).order_by(Event.id)  # type: ignore[arg-type]
            if audience is not None:
                q = q.where(Event.audience == audience)
            return [{"id": e.id, "type": e.type, "audience": e.audience, "at": e.at,
                     "data": e.data or {}} for e in s.exec(q)]

    # ---- istoric pentru prior / calibrare ----
    def add_zone_snapshot(self, snap: dict) -> None:
        with self._s() as s:
            data = {k: v for k, v in snap.items() if k not in ("id", "at")}
            s.add(ZoneSnapshot(**data, at=rows.parse_dt(snap.get("at"), self.clock())))
            s.commit()

    def list_zone_snapshots(self) -> list[dict]:
        with self._s() as s:
            return [{"zone_id": r.zone_id, "clock_min": r.clock_min, "pct": r.pct,
                     "density": r.density, "at": r.at.isoformat() if isinstance(r.at, datetime) else r.at}
                    for r in s.exec(select(ZoneSnapshot).order_by(ZoneSnapshot.id))]  # type: ignore[arg-type]

    def add_forecast_log(self, entry: dict) -> None:
        with self._s() as s:
            s.add(ForecastLog(**{k: v for k, v in entry.items() if k != "id"}))
            s.commit()

    def list_forecast_log(self) -> list[dict]:
        with self._s() as s:
            return [{"zone_id": r.zone_id, "made_clock": r.made_clock, "target_clock": r.target_clock,
                     "pred": r.pred, "actual": r.actual, "error": r.error}
                    for r in s.exec(select(ForecastLog).order_by(ForecastLog.id))]  # type: ignore[arg-type]

    # ---- grupuri (cu expirare; doar client_id anonim) ----
    @staticmethod
    def _group_out(g: Group) -> dict[str, Any]:
        return {"code": g.code, "created_at": rows.iso(g.created_at), "expires_at": rows.iso(g.expires_at)}

    def create_group(self, group: dict) -> dict:
        with self._s() as s:
            s.add(Group(code=group["code"], created_at=rows.parse_dt(group["created_at"]),
                        expires_at=rows.parse_dt(group["expires_at"])))
            s.commit()
            return self._group_out(s.get(Group, group["code"]))  # type: ignore[arg-type]

    def get_group(self, code: str) -> dict | None:
        with self._s() as s:
            g = s.get(Group, code)
            return self._group_out(g) if g else None

    def upsert_group_member(self, code: str, member: dict) -> None:
        with self._s() as s:
            row = s.exec(select(GroupMember).where(GroupMember.group_code == code,  # type: ignore[arg-type]
                                                   GroupMember.client_id == member["client_id"])).first()
            if row is None:
                s.add(GroupMember(group_code=code, client_id=member["client_id"], zone_id=member["zone_id"],
                                  joined_at=rows.parse_dt(member.get("joined_at"))))
            else:
                row.zone_id = member["zone_id"]
                s.add(row)
            s.commit()

    def list_group_members(self, code: str) -> list[dict]:
        with self._s() as s:
            q = select(GroupMember).where(GroupMember.group_code == code).order_by(GroupMember.id)  # type: ignore[arg-type]
            return [{"client_id": m.client_id, "zone_id": m.zone_id, "joined_at": rows.iso(m.joined_at)}
                    for m in s.exec(q)]

    # ---- coadă virtuală (bonuri anonime; token secret) ----
    @staticmethod
    def _ticket_out(t: QueueTicket) -> dict[str, Any]:
        return {"token": t.token, "zone_id": t.zone_id, "number": t.number, "status": t.status,
                "created_at": rows.iso(t.created_at), "called_at": rows.iso(t.called_at)}

    def add_queue_ticket(self, zone_id: str, token: str, created_at: str) -> dict:
        """Numărul e atribuit în tranzacție (max+1 pe zonă); la conflict concurent se reîncearcă."""
        for attempt in range(3):
            try:
                with self._s() as s:
                    last = s.exec(select(func.max(QueueTicket.number)).where(QueueTicket.zone_id == zone_id)).one()  # type: ignore[arg-type]
                    row = QueueTicket(token=token, zone_id=zone_id, number=int(last or 0) + 1, status="waiting",
                                      created_at=rows.parse_dt(created_at))
                    s.add(row)
                    s.commit()
                    return self._ticket_out(row)
            except IntegrityError:
                if attempt == 2:
                    raise
        raise RuntimeError("unreachable")

    def get_queue_ticket(self, token: str) -> dict | None:
        with self._s() as s:
            t = s.get(QueueTicket, token)
            return self._ticket_out(t) if t else None

    def list_queue_tickets(self, zone_id: str) -> list[dict]:
        with self._s() as s:
            q = select(QueueTicket).where(QueueTicket.zone_id == zone_id).order_by(QueueTicket.number)  # type: ignore[arg-type]
            return [self._ticket_out(t) for t in s.exec(q)]

    def call_next_queue_ticket(self, zone_id: str, called_at: str) -> dict | None:
        with self._s() as s:
            q = (select(QueueTicket).where(QueueTicket.zone_id == zone_id, QueueTicket.status == "waiting")  # type: ignore[arg-type]
                 .order_by(QueueTicket.number))  # type: ignore[arg-type]
            row = s.exec(q).first()
            if row is None:
                return None
            row.status = "called"
            row.called_at = rows.parse_dt(called_at)
            s.add(row)
            s.commit()
            return self._ticket_out(row)

    def purge_groups(self, now: str) -> int:
        with self._s() as s:
            n = purge_groups(s, rows.parse_dt(now))
            s.commit()
            return n

    def purge_queue_tickets(self, before: str) -> int:
        with self._s() as s:
            n = purge_queue_tickets(s, rows.parse_dt(before))
            s.commit()
            return n
    # ---- abonamente Web Push (anonime, cu retenție) ----
    def upsert_push_subscription(self, sub: dict) -> None:
        with self._s() as s:
            s.merge(PushSubscription(endpoint=str(sub["endpoint"]), p256dh=str(sub["p256dh"]),
                                     auth=str(sub["auth"]), updated_at=self.clock()))
            s.commit()

    def list_push_subscriptions(self) -> list[dict]:
        with self._s() as s:
            return [{"endpoint": r.endpoint, "p256dh": r.p256dh, "auth": r.auth}
                    for r in s.exec(select(PushSubscription).order_by(PushSubscription.endpoint))]  # type: ignore[arg-type]

    def delete_push_subscription(self, endpoint: str) -> bool:
        with self._s() as s:
            row = s.get(PushSubscription, endpoint)
            if row is None:
                return False
            s.delete(row)
            s.commit()
            return True

    # ---- retenție ----
    def purge_retention(self, retention_hours: float = 24) -> dict[str, int]:
        with self._s() as s:
            counts = purge_expired(s, self.clock(), retention_hours)
            # Abonamentele push expiră la fel; contorul lor nu se adaugă în dict (contract existent).
            purge_push_subscriptions(s, self.clock(), retention_hours)
            s.commit()
            return counts

    # ---- reset ----
    def reset(self) -> None:
        """Tranzacție unică: golește tot și re-seed din data/*.json."""
        with self._s() as s:
            for model in ALL_TABLES:
                if model is Meta:
                    s.exec(delete(Meta).where(Meta.key != "schema_version"))  # type: ignore[arg-type]
                else:
                    s.exec(delete(model))
            seed(s, self.data_dir)
            s.commit()

    def close(self) -> None:
        self.engine.dispose()
