import pytest
from fastapi.testclient import TestClient

from app.factory import create_app
from app.settings import Settings
from app.store import MemoryStore


def make_settings(**kw) -> Settings:
    base = dict(gemini_api_key="", admin_pin="", rate_limit_enabled=True, cors_origins="")
    base.update(kw)
    return Settings(_env_file=None, **base)


@pytest.fixture
def store():
    return MemoryStore()


@pytest.fixture
def client(store):
    return TestClient(create_app(make_settings(), store=store))


@pytest.fixture
def secured_client(store):
    return TestClient(create_app(make_settings(admin_pin="1234"), store=store))
