"""Runner simplu: aplică `NNN_*.py` (funcția `upgrade(conn)`) peste meta.schema_version."""
from __future__ import annotations

import importlib
import pkgutil
import re

from sqlalchemy import text
from sqlalchemy.engine import Engine

_PATTERN = re.compile(r"^(\d{3})_")


def discover() -> list[tuple[int, object]]:
    found = []
    for mod in pkgutil.iter_modules(__path__):  # type: ignore[name-defined]
        m = _PATTERN.match(mod.name)
        if m:
            found.append((int(m.group(1)), importlib.import_module(f"{__name__}.{mod.name}")))
    return sorted(found, key=lambda x: x[0])


def current_version(conn) -> int:  # noqa: ANN001
    has = conn.execute(text("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'")).first()
    if not has:
        return 0
    row = conn.execute(text("SELECT value FROM meta WHERE key='schema_version'")).first()
    return int(row[0]) if row and row[0] is not None else 0


def migrate(engine: Engine) -> int:
    """Aplică migrațiile lipsă, fiecare într-o tranzacție. Întoarce versiunea finală."""
    version = 0
    for number, module in discover():
        with engine.begin() as conn:
            version = current_version(conn)
            if number <= version:
                continue
            module.upgrade(conn)  # type: ignore[attr-defined]
            conn.execute(
                text("INSERT INTO meta(key, value) VALUES('schema_version', :v) "
                     "ON CONFLICT(key) DO UPDATE SET value=excluded.value"),
                {"v": str(number)},
            )
            version = number
    return version
