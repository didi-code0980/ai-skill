"""Authentication business logic (all rules live here; routers stay thin).

Security notes:
- Access token = JWT (sub, role, type, exp). Refresh/reset tokens are opaque random
  strings; only their SHA-256 hash is stored, never the raw value.
- Wrong password and unknown email return the SAME 401 (no account enumeration).
- 5 consecutive failures lock the account for 15 minutes (423 while locked).
- Tokens and password hashes are never logged or returned in audit rows.
"""
import logging
from datetime import datetime, timedelta, timezone

from fastapi import BackgroundTasks
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.enums import TriggerEvent, UserStatus
from app.core.exceptions import ApiException
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.audit_log import AuditLog
from app.models.password_reset_token import PasswordResetToken
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.schemas.request.auth import (
    ChangePasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
)
from app.schemas.response.auth import AccessTokenResponse, TokenResponse, UserProfileResponse
from app.services.email_service import EmailService
from app.utils.password import validate_password

logger = logging.getLogger("app.auth")

MAX_FAILED_ATTEMPTS = 5
LOCK_MINUTES = 15
RESET_TOKEN_TTL_HOURS = 1
INVALID_CREDENTIALS = "Invalid email or password"


def _utcnow() -> datetime:
    # Naive UTC to match MySQL/TiDB DATETIME columns (and SQLite in tests).
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _frontend_base_url() -> str:
    origins = settings.cors_allowed_origins
    return origins[0].rstrip("/") if origins else "http://localhost:3000"


class AuthService:
    def __init__(self, db: Session):
        self.db = db

    # --- audit helper ---
    def _audit(self, *, actor_id, action, entity_id=None, new_data=None, ip=None, user_agent=None):
        self.db.add(
            AuditLog(
                actor_id=actor_id,
                action=action,
                entity_type="user",
                entity_id=entity_id,
                new_data=new_data,
                ip_address=ip,
                user_agent=user_agent,
            )
        )

    # --- login ---
    def login(self, body: LoginRequest, ip: str | None = None, user_agent: str | None = None) -> TokenResponse:
        email = str(body.email).lower()
        user = self.db.scalar(
            select(User).where(User.email == email, User.deleted_at.is_(None))
        )

        # Unknown email — same 401 as a wrong password (no enumeration).
        if user is None:
            self._audit(actor_id=None, action="LOGIN_FAILURE",
                        new_data={"email": email, "reason": "unknown_email"}, ip=ip, user_agent=user_agent)
            self.db.commit()
            raise ApiException(401, INVALID_CREDENTIALS, "INVALID_CREDENTIALS")

        # Locked out?
        if user.locked_until is not None and user.locked_until > _utcnow():
            self._audit(actor_id=user.id, action="LOGIN_LOCKED", entity_id=user.id, ip=ip, user_agent=user_agent)
            self.db.commit()
            raise ApiException(423, "Account locked. Try again in 15 minutes.", "ACCOUNT_LOCKED")

        # Blocked status (LOCKED / DELETED).
        if user.status != UserStatus.ACTIVE:
            self._audit(actor_id=user.id, action="LOGIN_FAILURE", entity_id=user.id,
                        new_data={"reason": "inactive"}, ip=ip, user_agent=user_agent)
            self.db.commit()
            raise ApiException(403, "Account is not active", "ACCOUNT_INACTIVE")

        # Wrong password.
        if not verify_password(body.password, user.password_hash):
            user.failed_attempts += 1
            locked = user.failed_attempts >= MAX_FAILED_ATTEMPTS
            if locked:
                user.locked_until = _utcnow() + timedelta(minutes=LOCK_MINUTES)
            self._audit(actor_id=user.id, action="LOGIN_LOCKED" if locked else "LOGIN_FAILURE",
                        entity_id=user.id, new_data={"failedAttempts": user.failed_attempts},
                        ip=ip, user_agent=user_agent)
            self.db.commit()
            if locked:
                raise ApiException(423, "Account locked. Try again in 15 minutes.", "ACCOUNT_LOCKED")
            raise ApiException(401, INVALID_CREDENTIALS, "INVALID_CREDENTIALS")

        # Success — reset counters, issue tokens.
        user.failed_attempts = 0
        user.locked_until = None
        access = create_access_token(user.id, user.role)
        raw_refresh = generate_opaque_token()
        self.db.add(
            RefreshToken(
                user_id=user.id,
                token_hash=hash_token(raw_refresh),
                expires_at=_utcnow() + timedelta(days=settings.refresh_token_expire_days),
            )
        )
        self._audit(actor_id=user.id, action="LOGIN_SUCCESS", entity_id=user.id, ip=ip, user_agent=user_agent)
        self.db.commit()
        return TokenResponse(
            access_token=access,
            refresh_token=raw_refresh,
            requires_password_change=user.must_change_password,
            user=UserProfileResponse.from_user(user),
        )

    # --- refresh ---
    def refresh(self, raw_refresh_token: str) -> AccessTokenResponse:
        row = self.db.scalar(
            select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_refresh_token))
        )
        if row is None or row.revoked_at is not None or row.expires_at <= _utcnow():
            raise ApiException(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN")
        user = self.db.get(User, row.user_id)
        if user is None or user.deleted_at is not None or user.status != UserStatus.ACTIVE:
            raise ApiException(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN")
        return AccessTokenResponse(access_token=create_access_token(user.id, user.role))

    # --- logout ---
    def logout(self, user: User, raw_refresh_token: str | None) -> None:
        if raw_refresh_token:
            row = self.db.scalar(
                select(RefreshToken).where(
                    RefreshToken.token_hash == hash_token(raw_refresh_token),
                    RefreshToken.user_id == user.id,
                )
            )
            if row is not None and row.revoked_at is None:
                row.revoked_at = _utcnow()
        self.db.commit()

    # --- forgot password ---
    def request_password_reset(self, email: str, bg: BackgroundTasks | None = None) -> None:
        email = email.lower()
        user = self.db.scalar(select(User).where(User.email == email, User.deleted_at.is_(None)))
        if user is not None:
            raw = generate_opaque_token()
            self.db.add(
                PasswordResetToken(
                    user_id=user.id,
                    token_hash=hash_token(raw),
                    expires_at=_utcnow() + timedelta(hours=RESET_TOKEN_TTL_HOURS),
                )
            )
            self._audit(actor_id=user.id, action="PASSWORD_RESET_REQUESTED", entity_id=user.id)
            self.db.commit()

            reset_link = f"{_frontend_base_url()}/reset-password?token={raw}"
            logger.info("[password reset] link for %s: %s", email, reset_link)  # never log the hash
            variables = {"user_name": user.full_name, "reset_link": reset_link}
            if bg is not None:
                bg.add_task(EmailService(self.db).send, TriggerEvent.PASSWORD_RESET, user.email, variables)
            else:
                EmailService(self.db).send(TriggerEvent.PASSWORD_RESET, user.email, variables)
        # Always succeed silently — no enumeration.

    # --- reset password ---
    def reset_password(self, body: ResetPasswordRequest) -> None:
        validate_password(body.new_password)
        row = self.db.scalar(
            select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(body.token))
        )
        if row is None or row.used_at is not None or row.expires_at <= _utcnow():
            raise ApiException(400, "This reset link is invalid or has expired.", "INVALID_RESET_TOKEN")
        user = self.db.get(User, row.user_id)
        if user is None or user.deleted_at is not None:
            raise ApiException(400, "This reset link is invalid or has expired.", "INVALID_RESET_TOKEN")

        user.password_hash = hash_password(body.new_password)
        user.must_change_password = False
        user.failed_attempts = 0
        user.locked_until = None
        row.used_at = _utcnow()
        # Invalidate all existing sessions for this user.
        self.db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=_utcnow())
        )
        self._audit(actor_id=user.id, action="PASSWORD_RESET_COMPLETED", entity_id=user.id)
        self.db.commit()

    # --- change password ---
    def change_password(self, user: User, body: ChangePasswordRequest) -> None:
        if not verify_password(body.current_password, user.password_hash):
            raise ApiException(400, "Current password is incorrect", "WRONG_PASSWORD")
        if verify_password(body.new_password, user.password_hash):
            raise ApiException(400, "New password must differ from the current one", "SAME_PASSWORD")
        validate_password(body.new_password)
        user.password_hash = hash_password(body.new_password)
        user.must_change_password = False
        self._audit(actor_id=user.id, action="PASSWORD_CHANGED", entity_id=user.id)
        self.db.commit()
