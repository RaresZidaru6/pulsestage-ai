"""Motor SQLite: WAL, check_same_thread=False, chei străine active."""
from __future__ import annotations

import os
from pathlib import Path

from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool
from sqlmodel import create_engine

BACKEND_DIR = Path(__file__).resolve().parent.parent


def default_db_path() -> Path:
    """Calea implicită; poate fi suprascrisă cu variabila PULSESTAGE_DB."""
    env = os.getenv("PULSESTAGE_DB")
    return Path(env) if env else BACKEND_DIR / "var" / "pulsestage.db"


def make_engine(db_path: str | Path | None = None) -> Engine:
    path = str(db_path) if db_path is not None else str(default_db_path())
    in_memory = path == ":memory:"
    if not in_memory:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    kwargs: dict = {"connect_args": {"check_same_thread": False}}
    if in_memory:
        kwargs["poolclass"] = StaticPool
    engine = create_engine(f"sqlite:///{path}", **kwargs)

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_conn, _record):  # noqa: ANN001
        cur = dbapi_conn.cursor()
        if not in_memory:
            cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA synchronous=NORMAL")
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA busy_timeout=5000")
        cur.close()

    return engine
