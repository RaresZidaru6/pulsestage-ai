"""Scheme Pydantic pentru motorul operațional (cereri și răspunsuri). Extind aditiv contractele."""
from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from schemas.models import DecisionLog, Incident, Recommendation, ZoneForecast


class _Out(BaseModel):
    model_config = ConfigDict(extra="allow")


# ---------- prognoză ----------
class ZoneCalibration(_Out):
    n: int
    mae: float | None = None
    mae_corrected: float | None = None
    bias: float | None = None


class Calibration(_Out):
    n: int
    mae: float | None = None
    mae_corrected: float | None = None
    window: int
    bias_limit_pp: float
    zones: dict[str, ZoneCalibration] = {}


class ForecastOut(_Out):
    clock: str
    clock_min: int
    generated_at: str
    horizons: list[int]
    zones: list[ZoneForecast]
    calibration: Calibration
    sources: list[dict[str, Any]] = []  # Adăugiri v2: surse suplimentare (ex. BLE simulat), cu `simulated` și `status`

    model_config = ConfigDict(extra="allow", json_schema_extra={"examples": [{
        "clock": "20:15", "clock_min": 1215, "generated_at": "2026-08-15T20:15:03Z", "horizons": [15, 30, 60],
        "zones": [{"zone_id": "main_stage", "name": "Main Stage", "type": "stage", "status": "open", "now_pct": 68.0,
                   "people": 10200, "density": 2.17, "level": "ok", "time_to_critical_min": 35, "trend": [61, 64, 68],
                   "updated_at": "2026-08-15T20:15:00Z",
                   "forecast": [{"horizon_min": 15, "at": "20:30", "pct": 74.7, "low": 63.9, "high": 85.5, "density": 2.38,
                                 "level": "ok", "sources": ["program + atractivitate artiști"]}]}],
        "calibration": {"n": 0, "window": 12, "bias_limit_pp": 10.0, "zones": {}}}]})


# ---------- ceas ----------
class ClockPayload(BaseModel):
    advance_min: int | None = Field(default=None, ge=5, le=720, description="Avansează ceasul cu atâtea minute (multiplu de 5).")
    set_clock: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5][05]$", description="Setează ceasul la HH:MM (minutele multiplu de 5).")
    seed: int | None = Field(default=None, ge=0, le=2**31 - 1)
    evaluate: bool = True
    auto: bool | None = Field(default=None, description="Pornește/oprește avansarea automată.")
    interval_seconds: float = Field(default=10.0, ge=0.05, le=3600)
    step_min: int = Field(default=5, ge=5, le=60)

    model_config = ConfigDict(json_schema_extra={"examples": [{"advance_min": 15}, {"set_clock": "21:30", "seed": 7}]})


class ClockOut(_Out):
    ok: bool = True
    clock: str
    clock_min: int
    seed: int
    step_min: int
    new_recommendations: int = 0
    auto: bool = False


# ---------- alocare / rută ----------
class AllocateRequest(BaseModel):
    need: Literal["food", "bar", "drink", "stage", "toilets", "quiet"] = "food"
    from_zone: str | None = Field(default=None, max_length=64)
    client_id: str | None = Field(default=None, max_length=64)

    model_config = ConfigDict(json_schema_extra={"examples": [{"need": "food", "from_zone": "main_stage", "client_id": "a1b2c3d4"}]})


class AllocationAlt(_Out):
    zone_id: str
    name: str | None = None
    score: float
    est_pct: float
    walk_minutes: float
    level: str


class AllocationOut(_Out):
    zone_id: str
    name: str | None = None
    map_label: str | None = None
    need: str
    wait_time_minutes: float | None = None
    walk_minutes: float
    est_pct_15: float
    level_15: str
    score: float
    all_critical: bool
    limited_data: bool
    route: list[str] | None = None
    excluded: list[str] = []
    alternatives: list[AllocationAlt] = []
    window_allocations: int
    computed_at: str
    people_per_request: float


class RouteOut(_Out):
    from_zone: str
    to_zone: str
    path: list[str]
    names: list[str]
    distance_m: float
    minutes: float
    avoids_emergency_corridor: bool


# ---------- planuri ----------
class PlanIn(BaseModel):
    client_id: str = Field(min_length=8, max_length=64, description="UUID local, fără date personale")
    slot_ids: list[str] = Field(default=[], max_length=20)
    zone_id: str | None = Field(default=None, max_length=64)

    model_config = ConfigDict(json_schema_extra={"examples": [{"client_id": "7c9e6679-7425-40de", "slot_ids": ["art_03"], "zone_id": "bar_central"}]})


class PlanSummary(_Out):
    k_min: int
    total_plans: int | None = None
    by_artist: dict[str, dict[str, Any]] = {}
    by_zone: dict[str, int] = {}
    hidden_groups: int


# ---------- ajutor ----------
class HelpRequest(BaseModel):
    zone_id: str | None = Field(default=None, max_length=64, description="Opțional: fără zonă, cererea e „zonă nepartajată”.")
    kind: Literal["medical", "security", "other"] = "other"
    note: str | None = Field(default=None, max_length=200)

    model_config = ConfigDict(json_schema_extra={"examples": [{"zone_id": "techno_tent", "kind": "medical", "note": ""}]})


class HelpOut(_Out):
    ok: bool = True
    request_id: str
    zone_id: str | None = None
    zone: str | None = None
    eta_minutes: int | None = None
    eta_low: int | None = None   # Adăugiri v2: intervalul ETA
    eta_high: int | None = None
    message: str


# ---------- admin ----------
class DataSource(_Out):
    id: str
    label: str
    kind: Literal["real", "simulated", "ble_sim"]
    status: str
    simulated: bool | None = None  # Adăugiri v2


class OpsOut(_Out):
    clock: str
    clock_min: int
    generated_at: str
    horizons: list[int]
    seed: int
    zones: list[ZoneForecast]
    recommendations: list[Recommendation]
    calibration: Calibration
    compliance: dict[str, Any]
    active_effects: list[dict[str, Any]]
    decisions_total: int
    avg_reaction_seconds: float | None = None
    data_sources: list[DataSource]


class EvaluateOut(_Out):
    ok: bool = True
    created: list[Recommendation]
    pending: list[Recommendation]


class DecidePayload(BaseModel):
    note: str = Field(default="", max_length=300)
    announcement: str | None = Field(default=None, max_length=600, description="Textul editat al notificării")
    by: str = Field(default="organizator", max_length=40)

    model_config = ConfigDict(json_schema_extra={"examples": [{"note": "ok", "announcement": None}]})


class DecisionOut(_Out):
    ok: bool = True
    decision: DecisionLog
    recommendation: Recommendation | None = None


class TriagePayload(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    reporter: str = Field(default="staff", max_length=40)
    zone_id: str | None = Field(default=None, max_length=64)

    model_config = ConfigDict(json_schema_extra={"examples": [{"text": "Cineva a leșinat lângă Techno Tent", "reporter": "staff"}]})


class TriageOut(_Out):
    ok: bool = True
    merged: bool
    incident: Incident


class MedicalScenarioPayload(BaseModel):
    zone_id: str = "techno_tent"


class MedicalScenarioOut(_Out):
    ok: bool = True
    merged: bool
    incident: Incident
    dispatch: dict[str, Any] | None = None


class SimulatePayload(BaseModel):
    seed: int = Field(default=42, ge=0, le=2**31 - 1)
    duration_min: int = Field(default=150, ge=15, le=480)
    start: Literal["saturated", "current"] = "saturated"
    include_timeline: bool = Field(default=False, description="Adaugă seria temporală (replay), ~un pas la 5 min.")
    penetration: float = Field(default=1.0, ge=0, le=1,
                               description="Adoptarea aplicației: redirecționarea reală = rată reală × penetrare. Implicit 1,0 = comportamentul anterior.")
    compliance: float | None = Field(default=None, ge=0, le=1,
                                     description="Rata reală de respectare a recomandărilor. Implicit (null): valoarea ascunsă din seed.")
    explorer_compliance_uplift: float = Field(default=0.0, ge=0, le=0.3,
                                              description="IPOTEZĂ: creșterea ratei reale de respectare (insigna de explorator). Implicit 0.")
    penetrations: list[Annotated[float, Field(ge=0, le=1)]] | None = Field(
        default=None, min_length=1, max_length=5,
        description="Mod „efect vs penetrare”: o simulare per valoare (max 5), răspuns fără timeline și fără without/with.")

    @model_validator(mode="after")
    def _no_timeline_in_sweep(self) -> "SimulatePayload":
        if self.penetrations is not None and self.include_timeline:
            raise ValueError("`include_timeline` nu se combină cu `penetrations`.")
        return self

    model_config = ConfigDict(json_schema_extra={"examples": [
        {"seed": 42, "duration_min": 150, "start": "saturated"},
        {"seed": 42, "duration_min": 120, "start": "saturated", "include_timeline": True},
        {"seed": 42, "duration_min": 150, "start": "saturated", "compliance": 0.6, "penetrations": [0.1, 0.3, 0.5]}]})


class SimulateOut(_Out):
    seed: int
    start_clock: str
    duration_min: int
    # Absente în modul „penetrations” (de aceea opționale; serializarea le omite când lipsesc).
    without: dict[str, Any] | None = None
    with_: dict[str, Any] | None = Field(default=None, alias="with")
    delta: dict[str, Any] | None = None
    assumptions: list[str] | None = None
    timeline: dict[str, list[dict[str, Any]]] | None = None  # Adăugiri v2: doar cu include_timeline
    params: dict[str, Any] | None = None  # Adăugiri v2: penetration, compliance, explorer_compliance_uplift, assumptions
    penetration_sweep: list[dict[str, Any]] | None = None  # Adăugiri v2: doar cu penetrations

    model_config = ConfigDict(extra="allow", populate_by_name=True)


class SummaryOut(_Out):
    clock: str
    summary: str
    summary_source: Literal["llm", "template"]
    report: dict[str, Any]


class HelpListOut(_Out):
    items: list[dict[str, Any]]
