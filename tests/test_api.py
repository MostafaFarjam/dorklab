import sys, types
from unittest.mock import AsyncMock, MagicMock

# Stand-in for the Workers runtime, which only exists inside Cloudflare.
w = types.ModuleType("workers")
w.asgi = types.SimpleNamespace(entrypoint=lambda app: None)
w.fetch = AsyncMock()
sys.modules["workers"] = w

from fastapi.testclient import TestClient
from main import app

env = types.SimpleNamespace(CACHE=MagicMock(get=AsyncMock(return_value=None), put=AsyncMock()),
                            ADMIN_TOKEN="t", ALLOWED_DOMAINS="", DB=None)

async def with_env(scope, receive, send):
    await app({**scope, "env": env}, receive, send)

client = TestClient(with_env)

def test_generate():
    r = client.post("/api/generate", json={"domain": "example.com", "categories": ["Login pages"]})
    assert r.status_code == 200 and len(r.json()["queries"]) == 3

def test_admin_required():
    assert client.get("/api/templates").status_code == 401

def test_rate_limit():
    env.CACHE.get.return_value = "30"
    assert client.post("/api/generate", json={"domain": "example.com"}).status_code == 429
    env.CACHE.get.return_value = None
