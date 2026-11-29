import pytest
from fastapi.testclient import TestClient
from app.core.config import Settings
from app.main import create_app


def make_client(tmp_path, **over):
    s = Settings(database_url=f"sqlite:///{tmp_path / 'test.db'}", artifacts_dir=tmp_path / "artifacts", **over)
    return TestClient(create_app(s)), s


@pytest.fixture
def client(tmp_path):
    c, _ = make_client(tmp_path)
    return c


@pytest.fixture
def trained(client):
    r = client.post("/api/model/train", json={"n_synthetic_samples": 600})
    assert r.status_code == 201, r.text
    return client


GOOD = {"soil_moisture": 20, "temperature": 30, "humidity": 50, "light_intensity": 60}
