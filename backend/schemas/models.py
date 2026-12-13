"""Modele Pydantic = oglinda contractelor din openspec/specs/data-contracts.

Contractele sunt înghețate: se adaugă doar câmpuri opționale. `extra="allow"`
păstrează câmpurile noi pe care le adaugă alte change-uri.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

ZoneType = Literal["stage", "food", "bar", "service", "gate"]
ZoneStatus = Literal["open", "crowded", "closed"]
ArtistStatus = Literal["on_time", "delayed_15m", "delayed_30m", "cancelled"]
IncidentType = Literal[
    "schedule_change", "weather_alert", "crowd_advisory", "lost_and_found", "medical", "security",
    "fire", "crowd", "lost_child", "facility", "help_request", "redirect", "other",
]
Severity = Literal["info", "warning", "critical"]
Level = Literal["ok", "warning", "critical", "closed"]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="allow")


class Coordinates(_Contract):
    x: int | float
    y: int | float


class Zone(_Contract):
    id: str
    name: str
    type: ZoneType
    capacity_percent: int | float
    max_capacity_people: int
    wait_time_minutes: int | float
    status: ZoneStatus
    coordinates: Coordinates
    is_outdoor: bool
    amenities: list[str] = []
    # câmpuri opționale (v2)
    area_m2: int | float | None = None
    map_label: str | None = None
    staff: dict[str, int] | None = None
    service_rate_per_min: int | float | None = None

    model_config = ConfigDict(
        extra="allow",
        json_schema_extra={"examples": [{
            "id": "main_stage", "name": "Main Stage", "type": "stage", "capacity_percent": 68,
            "max_capacity_people": 15000, "wait_time_minutes": 4, "status": "open",
            "coordinates": {"x": 500, "y": 150}, "is_outdoor": True, "amenities": ["VIP Deck"],
        }]},
    )


class Artist(_Contract):
    id: str
    name: str
    stage_id: str
    stage_name: str
    genre: str
    start_time: str  # ora contractată; întârzierea se exprimă doar prin delay_minutes
    end_time: str
    status: ArtistStatus
    delay_minutes: int = 0
    is_headliner: bool = False
    vibe_tags: list[str] = []
    crowd_draw_index: int | float = 0.0
    short_bio: str = ""


class Triage(_Contract):
    keywords: list[str] = []
    reporter: str | None = None
    reports: int = 1
    suggested_actions: list[str] = []
    dispatch: Any | None = None


class Incident(_Contract):
    id: str
    type: IncidentType
    severity: Severity
    title: str
    description: str = ""
    affected_zone_id: str | None = None
    timestamp: str
    resolved: bool = False
    # câmpuri opționale (v2)
    private: bool = False
    source: Literal["admin", "decision", "triage", "help", "scenario"] | None = None
    rec_id: str | None = None
    triage: Triage | None = None


class Plan(_Contract):
    client_id: str
    slot_ids: list[str] = []
    zone_id: str | None = None


class ForecastPoint(_Contract):
    horizon_min: Literal[15, 30, 60]
    at: str
    pct: float
    low: float
    high: float
    density: float | None = None
    level: Level
    sources: list[str] = []


class ZoneForecast(_Contract):
    zone_id: str
    name: str
    map_label: str | None = None
    type: ZoneType
    status: ZoneStatus
    now_pct: float
    people: int
    density: float | None = None
    level: Level
    time_to_critical_min: float | None = None
    wait_time_minutes: float | None = None
    staff: dict[str, int] | None = None
    trend: list[float] = []
    updated_at: str
    forecast: list[ForecastPoint]
    # Adăugiri v2 (opționale): intervalul valorii curente, pragul critic și intervalul de așteptare
    now_low: float | None = None
    now_high: float | None = None
    critical_pct: float | None = None
    wait_low: float | None = None
    wait_high: float | None = None


class Recommendation(_Contract):
    id: str
    zone_id: str
    zone: str
    type: Literal["redirect", "staff", "open_gate", "open_counter", "playbook", "schedule"]
    priority: Literal["critical", "high", "medium", "low"]
    title: str
    reason: str
    data_used: dict[str, Any]
    proposed_announcement: str | None = None
    action: dict[str, Any] | None = None
    last_resort: bool = False
    status: Literal["pending", "approved", "rejected"] = "pending"
    created_at: str
    created_clock: str | None = None
    decided_at: str | None = None
    decided_by: str | None = None
    reaction_seconds: float | None = None


class DecisionLog(_Contract):
    id: str
    rec_id: str
    decision: Literal["approved", "rejected"]
    by: str
    note: str = ""
    clock: str | None = None
    at: str
    title: str
    zone_id: str
    reason: str = ""
    data_used: dict[str, Any] = {}
    applied: list[str] = []
    reaction_seconds: float | None = None


class StreamEvent(_Contract):
    id: str
    type: Literal[
        "zone.updated", "incident.published", "forecast.updated", "recommendation.created",
        "decision.made", "clock.tick", "help.created",
    ]
    audience: Literal["public", "admin"]
    at: str
    data: dict[str, Any] = {}


# --- răspunsuri API ---
class StateOut(_Contract):
    zones: list[Zone]
    lineup: list[Artist]
    incidents: list[Incident]
    meta: dict[str, Any] = {}


class ZonesOk(_Contract):
    ok: bool = True
    zones: list[Zone]


class StateOk(_Contract):
    ok: bool = True
    state: StateOut


class IncidentOk(_Contract):
    ok: bool = True
    incident: Incident


class CardItem(BaseModel):
    title: str
    subtitle: str
    badge: str


class ChatRequest(BaseModel):
    message: str = Field(max_length=2000)
    user_location: str = Field(default="main_stage", max_length=64)

    model_config = ConfigDict(json_schema_extra={"examples": [
        {"message": "Unde e mai puțină coadă la bere?", "user_location": "main_stage"}
    ]})


class ChatResponse(BaseModel):
    reply: str
    highlight_zone: str | None = None
    cards: list[CardItem] = []
    alert_level: Literal["normal", "warning", "critical"] = "normal"


class ZoneUpdatePayload(BaseModel):
    capacity_percent: int | None = Field(default=None, ge=0, le=100)
    wait_time_minutes: int | None = Field(default=None, ge=0)
    status: ZoneStatus | None = None


class IncidentCreatePayload(BaseModel):
    id: str | None = None
    type: IncidentType = "lost_and_found"
    severity: Severity = "info"
    title: str
    description: str = ""
    affected_zone_id: str = "bar_central"
    timestamp: str | None = None


class SimulatorTickPayload(BaseModel):
    zones: list[dict[str, Any]] | None = None


class LoginRequest(BaseModel):
    pin: str = ""
    role: Literal["admin", "staff"] = "admin"

    model_config = ConfigDict(json_schema_extra={"examples": [{"pin": "1234", "role": "admin"}]})


class LoginResponse(BaseModel):
    token: str
    role: str
    expires_in: int
    auth_required: bool


class HealthOut(BaseModel):
    ok: bool = True
    llm_configured: bool
    model: str
    admin_auth: bool
    storage: str


class ReadyOut(BaseModel):
    ok: bool
    checks: dict[str, bool]


class ErrorBody(BaseModel):
    code: str
    message: str
    request_id: str


class ErrorResponse(BaseModel):
    error: ErrorBody
