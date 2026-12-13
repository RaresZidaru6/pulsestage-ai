"""Contracte pentru coada virtuală (`/api/queue*` și `/api/staff/queue*`).

`token` apare doar în răspunsul de emitere; evenimentul `queue.called` nu îl conține niciodată.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class EtaOut(BaseModel):
    low_min: int = Field(ge=0, description="Limita inferioară a timpului până la chemare, în minute.")
    high_min: int = Field(ge=0, description="Limita superioară a timpului până la chemare, în minute.")


class TicketOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "number": 14, "token": "q9dGx2K7mZ0pLrT4vB8nWw", "zone_id": "food_court_nord",
        "status": "waiting", "position": 4, "eta_min": {"low_min": 4, "high_min": 8},
    }]})

    number: int
    token: str = Field(description="Secret local al bonului. Nu se trimite în evenimente.")
    zone_id: str
    status: Literal["waiting", "called"]
    position: int = Field(description="Câți sunt înaintea ta, plus unu; 0 dacă ți-a sosit rândul.")
    eta_min: EtaOut


class TicketStatusOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "number": 14, "zone_id": "food_court_nord", "status": "waiting", "position": 4,
        "eta_min": {"low_min": 4, "high_min": 8}, "updated_at": "2026-08-15T18:20:00Z",
    }]})

    number: int
    zone_id: str
    status: Literal["waiting", "called"]
    position: int
    eta_min: EtaOut
    updated_at: str


class QueueAdvanceOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "zone_id": "food_court_nord", "called_number": 14, "waiting": 6,
    }]})

    zone_id: str
    called_number: int | None = Field(description="Numărul chemat; null dacă nu e nimeni la coadă.")
    waiting: int
