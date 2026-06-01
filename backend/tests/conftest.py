"""Test fixtures.

These tests run OFFLINE (no TiDB/MySQL needed): the get_db dependency is overridden
with a stub session whose only job is to answer the health check's `SELECT 1`.
"""
import pytest
from fastapi.testclient import TestClient

from app.db.session import get_db
from app.main import app


class _StubSession:
    """Minimal Session stand-in: enough for endpoints that only run `SELECT 1`."""

    def execute(self, *args, **kwargs):
        return None

    def close(self):
        pass


def _override_get_db():
    db = _StubSession()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client() -> TestClient:
    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
