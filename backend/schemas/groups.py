"""Contracte pentru grupuri (`/api/groups*`). Răspunsurile nu conțin identificatori de client."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class GroupCreatedOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "code": "K7Q2MP", "created_at": "2026-08-15T18:00:00Z",
        "expires_at": "2026-08-16T06:00:00Z", "max_members": 12,
    }]})

    code: str = Field(description="Cod de 6 caractere fără 0, O, 1, I, L.")
    created_at: str
    expires_at: str = Field(description="Grupul expiră după 12 h.")
    max_members: int


class MemberIn(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "client_id": "cl_8f3a2b1c", "zone_id": "food_court_nord",
    }]})

    client_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$",
                           description="Identificator anonim generat local în aplicație.")
    zone_id: str = Field(min_length=1, max_length=64, description="Zona aleasă manual.")


class ZoneMembers(BaseModel):
    zone_id: str
    members: int


class MeetingPointOut(BaseModel):
    zone_id: str
    name: str
    total_minutes: float = Field(description="Suma minutelor de mers ale membrilor până în zonă.")


class GroupOut(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "code": "K7Q2MP", "expires_at": "2026-08-16T06:00:00Z", "member_count": 3, "max_members": 12,
        "zones": [{"zone_id": "food_court_nord", "members": 2}, {"zone_id": "bar_central", "members": 1}],
        "meeting_point": {"zone_id": "chill_garden", "name": "Chill Garden", "total_minutes": 6.4},
    }]})

    code: str
    expires_at: str
    member_count: int
    max_members: int
    zones: list[ZoneMembers]
    meeting_point: MeetingPointOut | None
