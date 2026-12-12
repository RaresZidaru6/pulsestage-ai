"""Export pentru raport/ediția următoare: fără planuri individuale, fără cereri de ajutor."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any


def build_export(store: Any) -> dict[str, Any]:
    """Funcție pură peste interfața StateStore (ruta HTTP se leagă în Valul 2)."""
    state = store.get_state()  # incidentele private lipsesc deja
    optional = lambda name: getattr(store, name, lambda: [])()  # noqa: E731
    events = [e for e in store.list_events(0, "public")]
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "meta": state.get("meta", {}),
        "zones": state["zones"],
        "lineup": state["lineup"],
        "incidents": state["incidents"],
        "recommendations": store.list_recommendations(),
        "decisions": store.list_decisions(),
        "zone_snapshots": optional("list_zone_snapshots"),
        "forecast_log": optional("list_forecast_log"),
        "events": events,
    }
