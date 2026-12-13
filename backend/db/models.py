"""Tabelele din design.md. Coloanele JSON `extra`/`payload` păstrează câmpurile viitoare."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Column, DateTime, UniqueConstraint
from sqlmodel import Field, SQLModel


def _json() -> Any:
    return Field(default=None, sa_column=Column(JSON))


class Zone(SQLModel, table=True):
    __tablename__ = "zones"
    id: str = Field(primary_key=True)
    name: str | None = None
    type: str | None = None
    capacity_percent: int | None = None
    status: str | None = None
    wait_time_minutes: int | None = None
    max_capacity_people: int | None = None
    area_m2: float | None = None
    map_label: str | None = None
    staff: dict | None = _json()
    extra: dict | None = _json()


class ZoneSnapshot(SQLModel, table=True):
    __tablename__ = "zone_snapshots"
    id: int | None = Field(default=None, primary_key=True)
    zone_id: str = Field(foreign_key="zones.id", index=True)
    clock_min: int | None = None
    pct: float | None = None
    density: float | None = None
    at: datetime | None = Field(default=None, sa_column=Column(DateTime))


class Artist(SQLModel, table=True):
    __tablename__ = "artists"
    id: str = Field(primary_key=True)
    name: str | None = None
    stage_id: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    status: str | None = None
    delay_minutes: int | None = None
    crowd_draw_index: float | None = None
    extra: dict | None = _json()


class Incident(SQLModel, table=True):
    __tablename__ = "incidents"
    id: str = Field(primary_key=True)
    type: str | None = None
    severity: str | None = None
    title: str | None = None
    description: str | None = None
    affected_zone_id: str | None = None
    private: bool = False
    resolved: bool = False
    source: str | None = None
    rec_id: str | None = None
    triage: dict | None = _json()
    timestamp: str | None = None
    extra: dict | None = _json()


class Plan(SQLModel, table=True):
    __tablename__ = "plans"
    client_id: str = Field(primary_key=True)
    slot_ids: list | None = _json()
    zone_id: str | None = None
    updated_at: datetime | None = Field(default=None, sa_column=Column(DateTime, index=True))


class Recommendation(SQLModel, table=True):
    __tablename__ = "recommendations"
    id: str = Field(primary_key=True)
    zone_id: str | None = None
    type: str | None = None
    priority: str | None = None
    status: str | None = None
    payload: dict | None = _json()
    created_at: str | None = None
    decided_at: str | None = None


class Decision(SQLModel, table=True):
    __tablename__ = "decisions"
    id: str = Field(primary_key=True)
    rec_id: str | None = None
    decision: str | None = None
    by: str | None = None
    clock: str | None = None
    payload: dict | None = _json()
    at: str | None = None


class HelpRequest(SQLModel, table=True):
    __tablename__ = "help_requests"
    id: str = Field(primary_key=True)
    kind: str | None = None
    zone_id: str | None = None
    note: str | None = None
    status: str | None = None
    at: datetime | None = Field(default=None, sa_column=Column(DateTime, index=True))
    extra: dict | None = _json()


class ForecastLog(SQLModel, table=True):
    __tablename__ = "forecast_log"
    id: int | None = Field(default=None, primary_key=True)
    zone_id: str | None = None
    made_clock: int | None = None
    target_clock: int | None = None
    pred: float | None = None
    actual: float | None = None
    error: float | None = None


class Event(SQLModel, table=True):
    __tablename__ = "events"
    __table_args__ = {"sqlite_autoincrement": True}
    id: int | None = Field(default=None, primary_key=True)
    type: str
    audience: str = "public"
    data: dict | None = _json()
    at: str | None = None


class PushSubscription(SQLModel, table=True):
    """Abonament Web Push ANONIM: doar endpoint-ul și cheile lui; fără client_id sau alt identificator personal."""
    __tablename__ = "push_subscriptions"
    endpoint: str = Field(primary_key=True, max_length=2048)
    p256dh: str
    auth: str
    updated_at: datetime | None = Field(default=None, sa_column=Column(DateTime, index=True))


class Meta(SQLModel, table=True):
    __tablename__ = "meta"
    key: str = Field(primary_key=True)
    value: str | None = None


class Group(SQLModel, table=True):
    """Grup cu cod (expiră după 12 h). Fără nume și fără date personale."""
    __tablename__ = "groups"
    code: str = Field(primary_key=True)
    created_at: datetime | None = Field(default=None, sa_column=Column(DateTime))
    expires_at: datetime | None = Field(default=None, sa_column=Column(DateTime, index=True))


class GroupMember(SQLModel, table=True):
    """Membru anonim (`client_id`) cu zona aleasă manual; șters odată cu grupul."""
    __tablename__ = "group_members"
    __table_args__ = (UniqueConstraint("group_code", "client_id", name="uq_group_member"),)
    id: int | None = Field(default=None, primary_key=True)
    group_code: str = Field(foreign_key="groups.code", index=True)
    client_id: str
    zone_id: str
    joined_at: datetime | None = Field(default=None, sa_column=Column(DateTime))


class QueueTicket(SQLModel, table=True):
    """Bon la coada virtuală. `token` este secret și nu apare în evenimente publice."""
    __tablename__ = "queue_tickets"
    __table_args__ = (UniqueConstraint("zone_id", "number", name="uq_queue_zone_number"),)
    token: str = Field(primary_key=True)
    zone_id: str = Field(foreign_key="zones.id", index=True)
    number: int
    status: str = "waiting"  # waiting | called
    created_at: datetime | None = Field(default=None, sa_column=Column(DateTime, index=True))
    called_at: datetime | None = Field(default=None, sa_column=Column(DateTime))


# Ordine de ștergere (copiii înaintea părinților)
ALL_TABLES = [
    QueueTicket, GroupMember, Group,
    ZoneSnapshot, ForecastLog, Event, HelpRequest, Decision, Recommendation,
    Plan, Incident, Artist, Zone, PushSubscription, Meta,
]
