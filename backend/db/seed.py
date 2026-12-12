"""Seed idempotent din data/*.json (upsert după cheie primară)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from sqlmodel import Session

from .models import Artist, Incident, Meta, Zone
from .rows import artist_to_row, incident_to_row, zone_to_row

DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"


def _load(data_dir: Path, name: str) -> dict[str, Any]:
    path = data_dir / name
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def _set_meta(session: Session, key: str, value: Any) -> None:
    if value is None:
        return
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    session.merge(Meta(key=key, value=text))


def seed(session: Session, data_dir: Path | None = None) -> None:
    """Încarcă zone, lineup, incidente. Rulat de două ori = aceeași stare."""
    data_dir = Path(data_dir) if data_dir else DEFAULT_DATA_DIR
    zones = _load(data_dir, "zones.json")
    for z in zones.get("zones", []):
        session.merge(zone_to_row(z))
    _set_meta(session, "zones.map_dimensions", zones.get("map_dimensions"))
    _set_meta(session, "zones.last_updated", zones.get("last_updated"))

    lineup = _load(data_dir, "lineup.json")
    for a in lineup.get("artists", []):
        session.merge(artist_to_row(a))
    _set_meta(session, "lineup.festival", lineup.get("festival"))
    _set_meta(session, "lineup.day", lineup.get("day"))
    _set_meta(session, "lineup.last_updated", lineup.get("last_updated"))

    incidents = _load(data_dir, "incidents.json")
    for i in incidents.get("incidents", []):
        session.merge(incident_to_row(i))
    _set_meta(session, "incidents.last_updated", incidents.get("last_updated"))
    session.merge(Meta(key="seeded", value="1"))
