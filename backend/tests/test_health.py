"""Health endpoint returns the wrapped ok response and appears in the OpenAPI schema."""


def test_health_ok(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ok"


def test_health_in_openapi(client):
    schema = client.get("/openapi.json").json()
    assert "/api/health" in schema["paths"]
    # Bearer scheme injected so /docs shows the Authorize button.
    assert "BearerAuth" in schema["components"]["securitySchemes"]
    assert schema["components"]["securitySchemes"]["BearerAuth"]["scheme"] == "bearer"
