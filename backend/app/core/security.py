"""JWT encode/decode + bcrypt password hashing.

Token payload carries `sub` (user id as str), `role`, `type` (access|refresh), and `exp`.
"""
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from passlib.context import CryptContext

from app.core.config import settings

ALGORITHM = "HS256"
ACCESS_TOKEN = "access"
REFRESH_TOKEN = "refresh"

_pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


# --- Passwords ---
def hash_password(plain: str) -> str:
    return _pwd.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return _pwd.verify(plain, hashed)


# --- Opaque tokens (refresh + password-reset) ---
# Refresh/reset tokens are random and opaque; only their SHA-256 hash is persisted,
# so the DB never stores a usable token. SHA-256 (not bcrypt) keeps them look-up-able
# by hash. The raw token is returned to the client exactly once.
def generate_opaque_token() -> str:
    return secrets.token_urlsafe(48)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


# --- JWT ---
def _encode(subject: str, role: str, token_type: str, expires: timedelta) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(subject),
        "role": role,
        "type": token_type,
        "iat": now,
        "exp": now + expires,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def create_access_token(user_id: int, role: str) -> str:
    return _encode(
        str(user_id), role, ACCESS_TOKEN,
        timedelta(minutes=settings.access_token_expire_minutes),
    )


def create_refresh_token(user_id: int, role: str) -> str:
    return _encode(
        str(user_id), role, REFRESH_TOKEN,
        timedelta(days=settings.refresh_token_expire_days),
    )


def decode_token(token: str) -> dict:
    """Raises jwt.PyJWTError on invalid/expired tokens (callers map to 401)."""
    return jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
