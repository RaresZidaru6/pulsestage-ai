"""Tabelele din design.md. Coloanele JSON `extra`/`payload` păstrează câmpurile viitoare."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Column, DateTime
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


class Meta(SQLModel, table=True):
    __tablename__ = "meta"
    key: str = Field(primary_key=True)
    value: str | None = None


# Ordine de ștergere (copiii înaintea părinților)
ALL_TABLES = [
    ZoneSnapshot, ForecastLog, Event, HelpRequest, Decision, Recommendation,
    Plan, Incident, Artist, Zone, Meta,
]
