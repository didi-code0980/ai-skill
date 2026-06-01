"""Shared team-scope helper: does a manager manage the team a user belongs to?

Centralizes the "MANAGER -> own team" rule used by assessments, goals, documents, and
projects so scope logic isn't re-implemented per feature. Honors CFG-02 `cross_team_read`
for READ paths via the caller passing allow_cross_read.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.core.permissions import FEATURE_CROSS_TEAM_READ, has_permission
from app.models.team import Team
from app.models.team_member import TeamMember


def active_team_id(db: Session, user_id: int) -> int | None:
    tm = db.scalar(
        select(TeamMember).where(TeamMember.user_id == user_id, TeamMember.left_at.is_(None))
    )
    return tm.team_id if tm else None


def manager_team_ids(db: Session, manager_id: int) -> set[int]:
    rows = db.scalars(
        select(Team.id).where(Team.manager_id == manager_id, Team.deleted_at.is_(None))
    ).all()
    return set(rows)


def manager_manages_user(db: Session, manager_id: int, user_id: int) -> bool:
    """True if user is an active member of any team this manager leads."""
    tid = active_team_id(db, user_id)
    return tid is not None and tid in manager_team_ids(db, manager_id)


def can_read_user(db: Session, actor, user_id: int) -> bool:
    if actor.role == UserRole.ADMIN:
        return True
    if actor.id == user_id:
        return True
    if actor.role == UserRole.MANAGER:
        if manager_manages_user(db, actor.id, user_id):
            return True
        if has_permission(db, actor.role, FEATURE_CROSS_TEAM_READ):
            return True
    return False


def can_manage_user(db: Session, actor, user_id: int) -> bool:
    """Write scope: ADMIN any; MANAGER only their own active team members. No self-special."""
    if actor.role == UserRole.ADMIN:
        return True
    if actor.role == UserRole.MANAGER:
        return manager_manages_user(db, actor.id, user_id)
    return False
