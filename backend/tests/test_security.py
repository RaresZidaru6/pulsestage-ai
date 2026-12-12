from app.security import issue_token, verify_token

ADMIN_ROUTES = [
    ("post", "/api/admin/scenarios/saturate-main"),
    ("post", "/api/admin/reset"),
    ("get", "/api/admin/state"),
    ("post", "/api/admin/incidents"),
]


def test_no_token_401(secured_client):
    for method, path in ADMIN_ROUTES:
        r = getattr(secured_client, method)(path)
        assert r.status_code == 401, path
        assert r.json()["error"]["code"] == "unauthorized"
    assert secured_client.post("/api/admin/clock").status_code in (401, 404)  # clock vine cu add-ops-engine
    assert secured_client.get("/api/health").json()["admin_auth"] is True
    assert secured_client.get("/api/state").status_code == 200  # public rămâne deschis


def test_login_and_token(secured_client):
    assert secured_client.post("/api/admin/login", json={"pin": "0000"}).status_code == 401
    r = secured_client.post("/api/admin/login", json={"pin": "1234"}).json()
    assert r["auth_required"] and r["expires_in"] == 12 * 3600
    h = {"Authorization": f"Bearer {r['token']}"}
    assert secured_client.post("/api/admin/scenarios/saturate-main", headers=h).status_code == 200
    assert secured_client.post("/api/admin/scenarios/saturate-main", headers={"Authorization": "Bearer x.y"}).status_code == 401


def test_staff_role_cannot_use_admin(secured_client):
    t = secured_client.post("/api/admin/login", json={"pin": "1234", "role": "staff"}).json()["token"]
    assert secured_client.post("/api/admin/reset", headers={"Authorization": f"Bearer {t}"}).status_code == 403


def test_token_expiry_and_tamper():
    tok = issue_token("s", "admin", 60, now=1000)
    assert verify_token("s", tok, now=1030)["role"] == "admin"
    assert verify_token("s", tok, now=1100) is None
    assert verify_token("other", tok, now=1030) is None
    p, sig = tok.split(".")
    assert verify_token("s", p + "." + sig[:-2] + "AA", now=1030) is None


def test_demo_mode_open(client):
    assert client.post("/api/admin/reset").status_code == 200
    r = client.post("/api/admin/login", json={}).json()
    assert r["auth_required"] is False
