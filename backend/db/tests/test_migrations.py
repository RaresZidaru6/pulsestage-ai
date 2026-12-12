from sqlalchemy import text

from db.engine import make_engine
from db.migrations import discover, migrate


def test_migrate_sets_version_and_is_idempotent(tmp_path):
    e = make_engine(tmp_path / "m.db")
    latest = discover()[-1][0]
    assert migrate(e) == latest
    assert migrate(e) == latest
    with e.connect() as c:
        assert c.execute(text("SELECT value FROM meta WHERE key='schema_version'")).scalar() == str(latest)
        names = {r[0] for r in c.execute(text("SELECT name FROM sqlite_master WHERE type='table'"))}
    assert {"zones", "zone_snapshots", "artists", "incidents", "plans", "recommendations", "decisions",
            "help_requests", "forecast_log", "events", "meta"} <= names
