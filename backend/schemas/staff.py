"""Contracte pentru interfața de staff (contoare, raportare, sarcini). Câmpuri noi, doar aditiv."""
from __future__ import annotations

from typing import Any, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

StaffTemplate = Literal["medical", "cearta", "aglomeratie", "obiect", "tehnic", "alta"]
StaffRole = Literal["paza", "medical", "bar", "poarta", "toate"]


class CountPayload(BaseModel):
    """Exact unul dintre `delta` (± persoane) sau `pct` (estimare rapidă, % din capacitate)."""

    zone_id: str = Field(min_length=1, max_length=64)
    delta: int | None = Field(default=None, ge=-100, le=100)
    pct: float | None = Field(default=None, ge=0, le=100)
    client_id: str | None = Field(default=None, min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")

    @model_validator(mode="after")
    def _one_of(self) -> Self:
        if (self.delta is None) == (self.pct is None):
            raise ValueError("Trimite exact unul dintre `delta` sau `pct`.")
        return self


class CountOut(BaseModel):
    model_config = ConfigDict(extra="allow")
    ok: bool = True
    duplicate: bool = False
    zone_id: str
    people: int
    pct: float
    clock: str
    clock_min: int
    source: Literal["staff_count"] = "staff_count"


class ReportPayload(BaseModel):
    text: str = Field(default="", max_length=500)
    zone_id: str | None = Field(default=None, max_length=64)
    template: StaffTemplate = "alta"
    client_id: str | None = Field(default=None, min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")


class ReportOut(BaseModel):
    model_config = ConfigDict(extra="allow")
    ok: bool = True
    duplicate: bool
    merged: bool
    incident: dict[str, Any]


class TaskOut(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    rec_id: str
    zone_id: str
    role: StaffRole
    title: str
    instruction: str
    status: Literal["pending", "confirmed"]
    decided_at: str
    decided_clock: str | None = None
    confirmed_at: str | None = None
    confirmed_by: str | None = None
    confirm_seconds: float | None = None


class AckPayload(BaseModel):
    by: str = Field(default="staff", max_length=40)
    client_id: str | None = Field(default=None, min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")


class AckOut(BaseModel):
    model_config = ConfigDict(extra="allow")
    ok: bool = True
    duplicate: bool
    task: TaskOut
    decision: dict[str, Any]
