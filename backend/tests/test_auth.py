"""Auth feature tests (pytest + httpx TestClient).

Runs OFFLINE on an in-memory SQLite DB (no TiDB needed). A compile hook renders
BigInteger as INTEGER on SQLite so BIGINT primary keys autoincrement via rowid.
Covers: login success / wrong password / lockout / blocked status, refresh happy +
revoked, logout-then-refresh, change-password flag clear, reset-password one-time use,
and profile/me auth.
"""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

# Render BIGINT as INTEGER on SQLite so single-column PKs alias rowid -> autoincrement.
@compiles(BigInteger, "sqlite")
def _bigint_as_integer(element, compiler, **kw):  # noqa: ANN001, D401
    return "INTEGER"

import app.db.base  # noqa: F401  (imports every model -> full metadata)
from app.core.security import generate_opaque_token, hash_password, hash_token
from app.db.session import get_db
from app.main import app
from app.models.base import Base
from app.models.password_reset_token import PasswordResetToken
from app.models.user import User

SEED_PW = "Passw0rd!1"
NEW_PW = "NewPass@123"


@pytest.fixture()
def engine():
    eng = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)


@pytest.fixture()
def Session(engine):
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


@pytest.fixture()
def db(Session):
    s = Session()
    try:
        yield s
    finally:
        s.close()


@pytest.fixture()
def api(Session):
    def _override():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.pop(get_db, None)


@pytest.fixture()
def make_user(db):
    def _make(
        email="user@example.com",
        password=SEED_PW,
        role="USER",
        status="ACTIVE",
        must_change_password=False,
    ):
        u = User(
            email=email,
            password_hash=hash_password(password),
            full_name="Test User",
            role=role,
            status=status,
            must_change_password=must_change_password,
        )
        db.add(u)
        db.commit()
        db.refresh(u)
        return u

    return _make


def _login(api, email=  "user@example.com", password=SEED_PW):
    return api.post("/api/auth/login", json={"email": email, "password": password})


# ── login ────────────────────────────────────────────────────────────────────
def test_login_success(api, make_user):
    make_user()
    r = _login(api)
    assert r.status_code == 200
    body = r.json()
    assert body["success"] is True
    data = body["data"]
    assert data["accessToken"] and data["refreshToken"]
    assert data["tokenType"] == "bearer"
    assert data["requiresPasswordChange"] is False
    assert data["user"]["email"] == "user@example.com"
    assert data["user"]["role"] == "USER"


def test_login_requires_password_change_flag(api, make_user):
    make_user(must_change_password=True)
    data = _login(api).json()["data"]
    assert data["requiresPasswordChange"] is True


def test_login_wrong_password_401(api, make_user):
    make_user()
    r = _login(api, password="wrong")
    assert r.status_code == 401
    assert r.json()["message"] == "Invalid email or password"


def test_login_unknown_email_same_401(api, make_user):
    make_user()
    r = _login(api, email="nobody@example.com")
    # Same message as wrong password — no account enumeration.
    assert r.status_code == 401
    assert r.json()["message"] == "Invalid email or password"


def test_login_blocked_status_403(api, make_user):
    make_user(status="LOCKED")
    r = _login(api)
    assert r.status_code == 403


def test_login_lockout_on_fifth_attempt_423(api, make_user):
    make_user()
    for _ in range(4):
        assert _login(api, password="wrong").status_code == 401
    # 5th consecutive failure trips the lock.
    assert _login(api, password="wrong").status_code == 423
    # While locked, even the CORRECT password is refused with 423.
    assert _login(api).status_code == 423


# ── refresh ──────────────────────────────────────────────────────────────────
def test_refresh_happy_path(api, make_user):
    make_user()
    refresh = _login(api).json()["data"]["refreshToken"]
    r = api.post("/api/auth/refresh", json={"refreshToken": refresh})
    assert r.status_code == 200
    assert r.json()["data"]["accessToken"]


def test_refresh_invalid_token_401(api, make_user):
    make_user()
    r = api.post("/api/auth/refresh", json={"refreshToken": "not-a-real-token"})
    assert r.status_code == 401


def test_logout_then_refresh_401(api, make_user):
    make_user()
    login = _login(api).json()["data"]
    access, refresh = login["accessToken"], login["refreshToken"]
    out = api.post(
        "/api/auth/logout",
        json={"refreshToken": refresh},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert out.status_code == 200
    # The revoked refresh token can no longer mint access tokens.
    r = api.post("/api/auth/refresh", json={"refreshToken": refresh})
    assert r.status_code == 401


# ── change password ──────────────────────────────────────────────────────────
def test_change_password_clears_flag(api, db, make_user):
    user = make_user(must_change_password=True)
    access = _login(api).json()["data"]["accessToken"]
    r = api.post(
        "/api/auth/change-password",
        json={"currentPassword": SEED_PW, "newPassword": NEW_PW},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert r.status_code == 200
    db.expire_all()
    refreshed = db.get(User, user.id)
    assert refreshed.must_change_password is False
    # New password works; old one no longer does.
    assert _login(api, password=NEW_PW).status_code == 200
    assert _login(api, password=SEED_PW).status_code == 401


def test_change_password_wrong_current_400(api, make_user):
    make_user()
    access = _login(api).json()["data"]["accessToken"]
    r = api.post(
        "/api/auth/change-password",
        json={"currentPassword": "wrong", "newPassword": NEW_PW},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert r.status_code == 400


# ── forgot / reset password ──────────────────────────────────────────────────
def test_forgot_password_always_generic(api, make_user):
    make_user()
    r1 = api.post("/api/auth/forgot-password", json={"email": "user@example.com"})
    r2 = api.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert r1.status_code == r2.status_code == 200
    # Identical body whether or not the email exists.
    assert r1.json()["message"] == r2.json()["message"]


def _make_reset_token(db, user_id, hours=1):
    raw = generate_opaque_token()
    db.add(
        PasswordResetToken(
            user_id=user_id,
            token_hash=hash_token(raw),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=hours),
        )
    )
    db.commit()
    return raw


def test_reset_password_one_time_use(api, db, make_user):
    user = make_user()
    raw = _make_reset_token(db, user.id)
    ok = api.post("/api/auth/reset-password", json={"token": raw, "newPassword": NEW_PW})
    assert ok.status_code == 200
    # Token is single-use: a second attempt is rejected.
    again = api.post("/api/auth/reset-password", json={"token": raw, "newPassword": NEW_PW})
    assert again.status_code == 400
    # The new password now logs in.
    assert _login(api, password=NEW_PW).status_code == 200


def test_reset_password_expired_400(api, db, make_user):
    user = make_user()
    raw = _make_reset_token(db, user.id, hours=-1)  # already expired
    r = api.post("/api/auth/reset-password", json={"token": raw, "newPassword": NEW_PW})
    assert r.status_code == 400


def test_reset_password_weak_password_422(api, db, make_user):
    user = make_user()
    raw = _make_reset_token(db, user.id)
    r = api.post("/api/auth/reset-password", json={"token": raw, "newPassword": "weak"})
    assert r.status_code == 422
    assert r.json()["errorCode"] == "WEAK_PASSWORD"


def test_reset_password_revokes_refresh_tokens(api, db, make_user):
    user = make_user()
    refresh = _login(api).json()["data"]["refreshToken"]
    raw = _make_reset_token(db, user.id)
    api.post("/api/auth/reset-password", json={"token": raw, "newPassword": NEW_PW})
    # Sessions are invalidated after a reset.
    assert api.post("/api/auth/refresh", json={"refreshToken": refresh}).status_code == 401


# ── profile/me ───────────────────────────────────────────────────────────────
def test_profile_me_requires_token(api, make_user):
    make_user()
    assert api.get("/api/profile/me").status_code == 401


def test_profile_me_returns_current_user(api, make_user):
    make_user()
    access = _login(api).json()["data"]["accessToken"]
    r = api.get("/api/profile/me", headers={"Authorization": f"Bearer {access}"})
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["email"] == "user@example.com"
    assert data["role"] == "USER"
    assert "passwordHash" not in data  # never leak the hash
