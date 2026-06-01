"""User Management business logic (USM-01..05). ADMIN-only; routers stay thin.

Rules enforced here (HLD §9 + USM spec):
- Admin cannot lock or delete their own account.
- Locking sets status=LOCKED and revokes all refresh tokens (instant sign-out).
- Delete is soft (status=DELETED + deleted_at); team/project memberships are released
  (left_at / out_date); history is preserved.
- Every action is audited; sensitive fields are masked in activity diffs.
"""
import logging

from fastapi import BackgroundTasks
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.core.enums import TriggerEvent, UserRole, UserStatus
from app.core.exceptions import ApiException
from app.models.audit_log import AuditLog
from app.models.position import Position
from app.models.project_member import ProjectMember
from app.models.refresh_token import RefreshToken
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.common import PageResponse
from app.schemas.request.user import CreateUserRequest
from app.schemas.response.user import ActivityResponse, UserDetailResponse, UserResponse
from app.services.email_service import EmailService
from app.utils.password import generate_temp_password
from app.utils.time import utcnow

logger = logging.getLogger("app.users")

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100
SENSITIVE_KEYS = frozenset(
    {"password", "password_hash", "passwordHash", "token", "token_hash",
     "reset_token", "refresh_token", "secret"}
)
MASK = "******"


def _mask(data: dict | None) -> dict | None:
    if not data:
        return data
    return {k: (MASK if k in SENSITIVE_KEYS else v) for k, v in data.items()}


class UserService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_id=None, old_data=None, new_data=None,
               ip=None, user_agent=None):
        self.db.add(
            AuditLog(
                actor_id=actor_id, action=action, entity_type="user", entity_id=entity_id,
                old_data=old_data, new_data=new_data, ip_address=ip, user_agent=user_agent,
            )
        )

    # --- resolvers (logical FKs -> display names) ---
    def _position_name(self, position_id: int | None) -> str | None:
        if not position_id:
            return None
        pos = self.db.get(Position, position_id)
        return pos.name if pos else None

    def _team_for_user(self, user_id: int) -> tuple[int | None, str | None]:
        tm = self.db.scalar(
            select(TeamMember).where(
                TeamMember.user_id == user_id, TeamMember.left_at.is_(None)
            )
        )
        if tm is None:
            return None, None
        team = self.db.scalar(select(Team).where(Team.id == tm.team_id, Team.deleted_at.is_(None)))
        return (team.id, team.name) if team else (None, None)

    # --- USM-01 list ---
    def list(self, keyword=None, status=None, team_id=None, page=1, size=DEFAULT_PAGE_SIZE):
        page = max(page, 1)
        size = min(max(size, 1), MAX_PAGE_SIZE)
        stmt = select(User).where(User.deleted_at.is_(None))

        # Default view hides soft-deleted users; the DELETED filter shows them.
        if status:
            stmt = select(User)  # reset; explicit status drives the filter
            if status == UserStatus.DELETED:
                stmt = stmt.where(User.deleted_at.is_not(None))
            else:
                stmt = stmt.where(User.status == status, User.deleted_at.is_(None))
        if keyword:
            like = f"%{keyword.strip()}%"
            stmt = stmt.where(or_(User.full_name.ilike(like), User.email.ilike(like)))
        if team_id:
            member_ids = select(TeamMember.user_id).where(
                TeamMember.team_id == team_id, TeamMember.left_at.is_(None)
            )
            stmt = stmt.where(User.id.in_(member_ids))

        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = list(
            self.db.scalars(
                stmt.order_by(User.created_at.desc(), User.id.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        items = []
        for u in rows:
            _, team_name = self._team_for_user(u.id)
            items.append(UserResponse.build(u, position=self._position_name(u.position_id), team=team_name))
        total_pages = (total + size - 1) // size if total else 0
        return PageResponse(items=items, page=page, size=size, total_elements=total, total_pages=total_pages)

    # --- USM-05 create ---
    def create(self, body: CreateUserRequest, bg: BackgroundTasks | None) -> UserDetailResponse:
        if body.role not in {r.value for r in UserRole}:
            raise ApiException(422, "Invalid role", "INVALID_ROLE")
        email = str(body.email).lower()
        existing = self.db.scalar(select(User).where(User.email == email))
        if existing is not None:
            raise ApiException(409, "This email is already used by another account.", "DUPLICATE_EMAIL")

        from app.core.security import hash_password

        temp_password = "123123"
        user = User(
            email=email,
            password_hash=hash_password(temp_password),
            full_name=body.full_name,
            role=body.role,
            status=UserStatus.ACTIVE,
            must_change_password=True,
            position_id=body.position_id,
        )
        self.db.add(user)
        self.db.flush()  # assign id

        if body.team_id:
            self.db.add(TeamMember(team_id=body.team_id, user_id=user.id, join_date=utcnow().date()))

        self._audit(
            actor_id=None, action="USER_CREATED", entity_id=user.id,
            new_data={"email": email, "role": body.role},
        )
        self.db.commit()
        self.db.refresh(user)

        # ACCOUNT_CREATED is critical — always sent. Offload to background when available.
        variables = {"user_name": user.full_name, "temp_password": temp_password}
        if bg is not None:
            bg.add_task(EmailService(self.db).send, TriggerEvent.ACCOUNT_CREATED, user.email, variables)
        else:
            EmailService(self.db).send(TriggerEvent.ACCOUNT_CREATED, user.email, variables)

        team_id, team_name = self._team_for_user(user.id)
        return UserDetailResponse.build(
            user, position=self._position_name(user.position_id), team=team_name, team_id=team_id
        )

    # --- USM-01 detail ---
    def get(self, user_id: int) -> UserDetailResponse:
        user = self.db.get(User, user_id)
        if user is None:
            raise ApiException(404, "User not found", "USER_NOT_FOUND")
        team_id, team_name = self._team_for_user(user.id)
        return UserDetailResponse.build(
            user, position=self._position_name(user.position_id), team=team_name, team_id=team_id
        )

    # --- USM-02 activity ---
    def activity(self, user_id: int, page=1, size=DEFAULT_PAGE_SIZE) -> PageResponse[ActivityResponse]:
        if self.db.get(User, user_id) is None:
            raise ApiException(404, "User not found", "USER_NOT_FOUND")
        page = max(page, 1)
        size = min(max(size, 1), MAX_PAGE_SIZE)
        base = select(AuditLog).where(AuditLog.actor_id == user_id)
        total = self.db.scalar(select(func.count()).select_from(base.subquery())) or 0
        rows = list(
            self.db.scalars(
                base.order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        items = [
            ActivityResponse(
                id=r.id, action=r.action, entity_type=r.entity_type, entity_id=r.entity_id,
                old_data=_mask(r.old_data), new_data=_mask(r.new_data),
                ip_address=r.ip_address, user_agent=r.user_agent, occurred_at=r.created_at,
            )
            for r in rows
        ]
        total_pages = (total + size - 1) // size if total else 0
        return PageResponse(items=items, page=page, size=size, total_elements=total, total_pages=total_pages)

    # --- USM-03 lock / unlock ---
    def _get_active(self, user_id: int) -> User:
        user = self.db.get(User, user_id)
        if user is None or user.deleted_at is not None:
            raise ApiException(404, "User not found", "USER_NOT_FOUND")
        return user

    def lock(self, actor: User, user_id: int) -> UserResponse:
        if actor.id == user_id:
            raise ApiException(403, "You can't lock your own account.", "SELF_LOCK_FORBIDDEN")
        user = self._get_active(user_id)
        user.status = UserStatus.LOCKED
        self._revoke_tokens(user.id)
        self._audit(actor_id=actor.id, action="USER_LOCKED", entity_id=user.id,
                    new_data={"status": "LOCKED"})
        self.db.commit()
        self.db.refresh(user)
        return self._to_response(user)

    def unlock(self, actor: User, user_id: int) -> UserResponse:
        user = self._get_active(user_id)
        user.status = UserStatus.ACTIVE
        self._audit(actor_id=actor.id, action="USER_UNLOCKED", entity_id=user.id,
                    new_data={"status": "ACTIVE"})
        self.db.commit()
        self.db.refresh(user)
        return self._to_response(user)

    # --- USM-04 soft delete ---
    def delete(self, actor: User, user_id: int) -> UserResponse:
        if actor.id == user_id:
            raise ApiException(403, "You can't delete your own account.", "SELF_DELETE_FORBIDDEN")
        user = self._get_active(user_id)
        now = utcnow()
        user.status = UserStatus.DELETED
        user.deleted_at = now
        self._revoke_tokens(user.id)
        # Release rosters (no manual cleanup needed).
        self.db.execute(
            update(TeamMember)
            .where(TeamMember.user_id == user.id, TeamMember.left_at.is_(None))
            .values(left_at=now)
        )
        self.db.execute(
            update(ProjectMember)
            .where(ProjectMember.user_id == user.id, ProjectMember.out_date.is_(None))
            .values(out_date=now.date())
        )
        self._audit(actor_id=actor.id, action="USER_DELETED", entity_id=user.id,
                    new_data={"status": "DELETED"})
        self.db.commit()
        self.db.refresh(user)
        return self._to_response(user)

    # --- status endpoint (API_CONTRACT.md §2) ---
    def set_status(self, actor: User, user_id: int, action: str) -> UserResponse:
        action = (action or "").upper()
        if action == "LOCK":
            return self.lock(actor, user_id)
        if action == "UNLOCK":
            return self.unlock(actor, user_id)
        if action == "DELETE":
            return self.delete(actor, user_id)
        raise ApiException(422, "action must be LOCK, UNLOCK or DELETE", "INVALID_ACTION")

    # --- helpers ---
    def _revoke_tokens(self, user_id: int) -> None:
        self.db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=utcnow())
        )

    def _to_response(self, user: User) -> UserResponse:
        _, team_name = self._team_for_user(user.id)
        return UserResponse.build(user, position=self._position_name(user.position_id), team=team_name)
