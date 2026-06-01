"""Profile business logic (AUT-06..10). Routers stay thin; rules live here.

Scope: every method acts on the authenticated user only (self). Writes are audited.
Avatars go to R2 (jpg/png/webp <= 2 MB); the previous object is purged on replace.
"""
import logging
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import ApiException
from app.models.audit_log import AuditLog
from app.models.department import Department
from app.models.position import Position
from app.models.skill_assessment import SkillAssessment
from app.models.skillset import Skillset
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.common import PageResponse
from app.schemas.request.profile import UpdateProfileRequest, UpdateSettingsRequest
from app.schemas.response.auth import UserProfileResponse
from app.schemas.response.profile import (
    AssessmentHistoryResponse,
    MyTeamResponse,
    MyTeamSummary,
    TeammateResponse,
    TopSkillResponse,
)
from app.utils import storage
from app.utils.display import initials, user_code
from app.utils.scoring import resolve_score

logger = logging.getLogger("app.profile")

ALLOWED_LANGUAGES = {"vi", "en"}
AVATAR_CONTENT_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
AVATAR_MAX_BYTES = 2 * 1024 * 1024  # 2 MB
TOP_SKILLS_LIMIT = 3
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


class ProfileService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id: int, action: str, old_data=None, new_data=None) -> None:
        self.db.add(
            AuditLog(
                actor_id=actor_id,
                action=action,
                entity_type="user",
                entity_id=actor_id,
                old_data=old_data,
                new_data=new_data,
            )
        )

    # --- AUT-06 update profile ---
    def update_profile(self, user: User, body: UpdateProfileRequest) -> UserProfileResponse:
        old = {"fullName": user.full_name, "phone": user.phone}
        if body.full_name is not None:
            user.full_name = body.full_name
        if body.phone is not None:
            user.phone = body.phone
        self._audit(
            actor_id=user.id,
            action="PROFILE_UPDATED",
            old_data=old,
            new_data={"fullName": user.full_name, "phone": user.phone},
        )
        self.db.commit()
        self.db.refresh(user)
        return UserProfileResponse.from_user(user)

    # --- AUT-08 settings ---
    def update_settings(self, user: User, body: UpdateSettingsRequest) -> UserProfileResponse:
        if body.language is not None and body.language not in ALLOWED_LANGUAGES:
            raise ApiException(400, "Language must be 'vi' or 'en'", "INVALID_LANGUAGE")
        old = {"emailNotifications": user.email_notifications, "language": user.language}
        if body.email_notifications is not None:
            user.email_notifications = body.email_notifications
        if body.language is not None:
            user.language = body.language
        self._audit(
            actor_id=user.id,
            action="SETTINGS_UPDATED",
            old_data=old,
            new_data={"emailNotifications": user.email_notifications, "language": user.language},
        )
        self.db.commit()
        self.db.refresh(user)
        return UserProfileResponse.from_user(user)

    # --- AUT-07 avatar ---
    def update_avatar(self, user: User, content_type: str, data: bytes) -> UserProfileResponse:
        ext = AVATAR_CONTENT_TYPES.get(content_type)
        if ext is None:
            raise ApiException(400, "Only JPG, PNG, or WebP allowed.", "INVALID_FILE_TYPE")
        if len(data) > AVATAR_MAX_BYTES:
            raise ApiException(400, "Image must be 2 MB or smaller.", "FILE_TOO_LARGE")

        old_key = user.avatar_url  # avatar_url stores the bare R2 object key
        new_key = f"avatars/{user.id}/{uuid.uuid4().hex}.{ext}"
        storage.put_object(new_key, data, content_type)
        user.avatar_url = new_key

        # Purge the previous object (best-effort — never fail the request over cleanup).
        if old_key and old_key != new_key:
            try:
                storage.delete_object(old_key)
            except Exception:  # noqa: BLE001
                logger.warning("could not purge old avatar %s", old_key)

        self._audit(actor_id=user.id, action="AVATAR_UPDATED", new_data={"avatarKey": new_key})
        self.db.commit()
        self.db.refresh(user)
        return UserProfileResponse.from_user(user)

    # --- AUT-09 assessment history (paginated) ---
    def list_assessments(self, user: User, page: int, size: int) -> PageResponse[AssessmentHistoryResponse]:
        page = max(page, 1)
        size = min(max(size, 1), MAX_PAGE_SIZE)
        base = select(SkillAssessment).where(SkillAssessment.user_id == user.id)

        total = self.db.scalar(select(func.count()).select_from(base.subquery())) or 0
        rows = list(
            self.db.scalars(
                base.order_by(SkillAssessment.updated_at.desc(), SkillAssessment.id.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )

        skillset_ids = {r.skillset_id for r in rows}
        skills = {
            s.id: s
            for s in self.db.scalars(select(Skillset).where(Skillset.id.in_(skillset_ids)))
        } if skillset_ids else {}
        dept_ids = {s.department_id for s in skills.values()}
        depts = {
            d.id: d.name
            for d in self.db.scalars(select(Department).where(Department.id.in_(dept_ids)))
        } if dept_ids else {}

        items = []
        for r in rows:
            skill = skills.get(r.skillset_id)
            score, source = resolve_score(r.self_score, r.manager_score)
            items.append(
                AssessmentHistoryResponse(
                    id=r.id,
                    skillset_id=r.skillset_id,
                    skill=skill.name if skill else f"#{r.skillset_id}",
                    department=depts.get(skill.department_id) if skill else None,
                    self_score=r.self_score,
                    manager_score=r.manager_score,
                    score=score,
                    score_source=source,
                    manager_note=r.manager_note,
                    assessed_at=r.assessed_at,
                )
            )

        total_pages = (total + size - 1) // size if total else 0
        return PageResponse(items=items, page=page, size=size, total_elements=total, total_pages=total_pages)

    # --- AUT-10 my team (public view) ---
    def my_team(self, user: User) -> MyTeamResponse:
        membership = self.db.scalar(
            select(TeamMember).where(
                TeamMember.user_id == user.id, TeamMember.left_at.is_(None)
            )
        )
        if membership is None:
            return MyTeamResponse(team=None, members=[])

        team = self.db.scalar(
            select(Team).where(Team.id == membership.team_id, Team.deleted_at.is_(None))
        )
        if team is None:
            return MyTeamResponse(team=None, members=[])

        manager = self.db.get(User, team.manager_id)
        summary = MyTeamSummary(
            id=team.id,
            code=f"TEM-{team.id:03d}",
            name=team.name,
            manager_id=team.manager_id,
            manager_name=manager.full_name if manager else None,
        )

        member_rows = list(
            self.db.scalars(
                select(TeamMember).where(
                    TeamMember.team_id == team.id, TeamMember.left_at.is_(None)
                )
            )
        )
        position_ids = {m.position_id for m in member_rows if m.position_id}
        positions = {
            p.id: p.name
            for p in self.db.scalars(select(Position).where(Position.id.in_(position_ids)))
        } if position_ids else {}

        members = []
        for m in member_rows:
            member_user = self.db.get(User, m.user_id)
            if member_user is None or member_user.deleted_at is not None:
                continue
            members.append(
                TeammateResponse(
                    id=member_user.id,
                    code=user_code(member_user.id),
                    name=member_user.full_name,
                    initials=initials(member_user.full_name),
                    position=positions.get(m.position_id),
                    top_skills=self._top_skills(member_user.id),
                )
            )
        return MyTeamResponse(team=summary, members=members)

    def _top_skills(self, user_id: int) -> list[TopSkillResponse]:
        """Top SELF-scored skills (public view never exposes manager scores)."""
        rows = list(
            self.db.scalars(
                select(SkillAssessment)
                .where(
                    SkillAssessment.user_id == user_id,
                    SkillAssessment.self_score.is_not(None),
                )
                .order_by(SkillAssessment.self_score.desc())
                .limit(TOP_SKILLS_LIMIT)
            )
        )
        if not rows:
            return []
        skills = {
            s.id: s.name
            for s in self.db.scalars(
                select(Skillset).where(Skillset.id.in_({r.skillset_id for r in rows}))
            )
        }
        return [
            TopSkillResponse(skill=skills.get(r.skillset_id, f"#{r.skillset_id}"), score=r.self_score)
            for r in rows
        ]
