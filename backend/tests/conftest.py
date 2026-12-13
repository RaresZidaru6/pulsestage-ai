import os

import pytest
from fastapi.testclient import TestClient

from app.factory import build_store, create_app
from app.settings import Settings

# Implicit, suitele rulează cu STORAGE=memory; `STORAGE=sqlite py -m pytest -q` le rulează pe SQLite (tmp_path).
os.environ.setdefault("STORAGE", "memory")


def make_settings(**kw) -> Settings:
    base = dict(gemini_api_key="", admin_pin="", rate_limit_enabled=True, cors_origins="")
    base.update(kw)
    return Settings(_env_file=None, **base)


@pytest.fixture
def store(tmp_path):
    """Stare din setări: MemoryStore sau SqliteStore pe fișier temporar, după STORAGE."""
    s = build_store(make_settings(pulsestage_db=str(tmp_path / "pulsestage.db")))
    yield s
    close = getattr(s, "close", None)
    if close:
        close()


# Clientul injectează store-ul (SQLite sau memorie, după STORAGE). Eticheta `storage` din /api/health
# rămâne „memory” în aceste fixture-uri, pentru că test_api.py o așteaptă așa; store-ul real e cel din `store`.
@pytest.fixture
def client(store):
    return TestClient(create_app(make_settings(storage="memory"), store=store))


@pytest.fixture
def secured_client(store):
    return TestClient(create_app(make_settings(admin_pin="1234", storage="memory"), store=store))
