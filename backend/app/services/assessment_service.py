"""Assessment business logic (SKL-05..08). Routers stay thin.

- Self-assess (SKL-05): one current row per (user, skillset); every score change appends an
  assessment_logs row; manager_score is never writable here.
- Manager review (SKL-06): MANAGER own-team / ADMIN set manager_score + note + assessed_by/at;
  logged; the team matrix flags "needs re-review" when self changed after the last review.
- History (SKL-07): assessment_logs timeline, newest first, split into SELF/MANAGER entries.
- Export (SKL-08): xlsx scoped USER->own / MANAGER->team / ADMIN->all.
Manager-score precedence via the shared utils.scoring.resolve_score helper.
"""
import io
import logging

from openpyxl import Workbook
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.core.exceptions import ApiException
from app.core.team_scope import can_manage_user, can_read_user, manager_team_ids
from app.models.assessment_log import AssessmentLog
from app.models.audit_log import AuditLog
from app.models.career import Career
from app.models.department import Department
from app.models.skill_assessment import SkillAssessment
from app.models.skillset import Skillset
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.request.assessment import ReviewRequest, SelfAssessRequest
from app.schemas.response.assessment import (
    AssessmentHistoryEntry,
    AssessmentResponse,
    MatrixCell,
    MatrixMember,
    TeamMatrixResponse,
)
from app.utils.display import initials, user_code
from app.utils.scoring import resolve_score
from app.utils.time import utcnow

logger = logging.getLogger("app.assessments")


def _level_description(skillset: Skillset | None, level: int | None) -> str | None:
    if skillset is None or level is None:
        return None
    return (skillset.level_descriptions or {}).get(str(level))


class AssessmentService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_id=None, old_data=None, new_data=None):
        self.db.add(AuditLog(actor_id=actor_id, action=action, entity_type="assessment",
                             entity_id=entity_id, old_data=old_data, new_data=new_data))

    def _skill(self, skillset_id: int) -> Skillset | None:
        return self.db.get(Skillset, skillset_id)

    def _to_response(self, a: SkillAssessment) -> AssessmentResponse:
        skill = self._skill(a.skillset_id)
        score, source = resolve_score(a.self_score, a.manager_score)
        return AssessmentResponse(
            id=a.id, user_id=a.user_id, skillset_id=a.skillset_id,
            skill=skill.name if skill else f"#{a.skillset_id}",
            self_score=a.self_score, manager_score=a.manager_score,
            score=score, score_source=source,
            self_note=a.self_note, manager_note=a.manager_note,
            level_description=_level_description(skill, score),
            assessed_by=a.assessed_by, assessed_at=a.assessed_at,
        )

    def _get_or_create(self, user_id: int, skillset_id: int) -> SkillAssessment:
        a = self.db.scalar(select(SkillAssessment).where(
            SkillAssessment.user_id == user_id, SkillAssessment.skillset_id == skillset_id
        ))
        if a is None:
            a = SkillAssessment(user_id=user_id, skillset_id=skillset_id)
            self.db.add(a)
            self.db.flush()
        return a

    # ── SKL-05 self-assess ────────────────────────────────────────────────────
    def list_mine(self, user: User) -> list[AssessmentResponse]:
        rows = self.db.scalars(select(SkillAssessment).where(SkillAssessment.user_id == user.id)).all()
        return [self._to_response(a) for a in rows]

    def upsert_self(self, user: User, skillset_id: int, body: SelfAssessRequest) -> AssessmentResponse:
        if self._skill(skillset_id) is None:
            raise ApiException(404, "Skillset not found", "SKILLSET_NOT_FOUND")
        a = self._get_or_create(user.id, skillset_id)
        old = a.self_score
        if old != body.self_score:
            self.db.add(AssessmentLog(assessment_id=a.id, changed_by=user.id,
                                      old_self_score=old, new_self_score=body.self_score,
                                      changed_at=utcnow()))
        a.self_score = body.self_score
        if body.self_note is not None:
            a.self_note = body.self_note
        self._audit(actor_id=user.id, action="SELF_ASSESSED", entity_id=a.id,
                    old_data={"selfScore": old}, new_data={"selfScore": body.self_score})
        self.db.commit()
        self.db.refresh(a)
        return self._to_response(a)

    # ── SKL-06 manager review ─────────────────────────────────────────────────
    def review(self, actor: User, user_id: int, skillset_id: int, body: ReviewRequest) -> AssessmentResponse:
        if not can_manage_user(self.db, actor, user_id):
            raise ApiException(403, "You can only review your own team's members.", "FORBIDDEN")
        if self._skill(skillset_id) is None:
            raise ApiException(404, "Skillset not found", "SKILLSET_NOT_FOUND")
        a = self._get_or_create(user_id, skillset_id)
        old = a.manager_score
        if old != body.manager_score:
            self.db.add(AssessmentLog(assessment_id=a.id, changed_by=actor.id,
                                      old_manager_score=old, new_manager_score=body.manager_score,
                                      changed_at=utcnow()))
        a.manager_score = body.manager_score
        if body.manager_note is not None:
            a.manager_note = body.manager_note
        a.assessed_by = actor.id
        a.assessed_at = utcnow()
        self._audit(actor_id=actor.id, action="ASSESSMENT_REVIEWED", entity_id=a.id,
                    old_data={"managerScore": old}, new_data={"managerScore": body.manager_score})
        self.db.commit()
        self.db.refresh(a)
        return self._to_response(a)

    # ── SKL-06 team matrix ────────────────────────────────────────────────────
    def team_matrix(self, actor: User, team_id: int) -> TeamMatrixResponse:
        team = self.db.get(Team, team_id)
        if team is None or team.deleted_at is not None:
            raise ApiException(404, "Team not found", "TEAM_NOT_FOUND")
        # Scope: ADMIN any; MANAGER own team (or cross_team_read).
        if actor.role == UserRole.MANAGER and team_id not in manager_team_ids(self.db, actor.id):
            from app.core.permissions import FEATURE_CROSS_TEAM_READ, has_permission
            if not has_permission(self.db, actor.role, FEATURE_CROSS_TEAM_READ):
                raise ApiException(403, "You don't manage this team.", "FORBIDDEN")
        elif actor.role == UserRole.USER:
            raise ApiException(403, "You don't have access to this matrix.", "FORBIDDEN")

        skillsets = self.db.scalars(select(Skillset).where(Skillset.deleted_at.is_(None)).order_by(Skillset.name)).all()
        member_rows = self.db.scalars(select(TeamMember).where(
            TeamMember.team_id == team_id, TeamMember.left_at.is_(None)
        )).all()
        user_ids = [m.user_id for m in member_rows]
        assessments = self.db.scalars(select(SkillAssessment).where(
            SkillAssessment.user_id.in_(user_ids)
        )).all() if user_ids else []
        by_user: dict[int, dict[int, SkillAssessment]] = {}
        for a in assessments:
            by_user.setdefault(a.user_id, {})[a.skillset_id] = a

        members = []
        for m in member_rows:
            u = self.db.get(User, m.user_id)
            cells: dict[str, MatrixCell] = {}
            for a in by_user.get(m.user_id, {}).values():
                score, source = resolve_score(a.self_score, a.manager_score)
                cells[str(a.skillset_id)] = MatrixCell(
                    self_score=a.self_score, manager_score=a.manager_score,
                    score=score, score_source=source,
                    needs_review=self._needs_review(a),
                )
            members.append(MatrixMember(
                user_id=m.user_id, code=user_code(m.user_id),
                name=u.full_name if u else f"#{m.user_id}",
                initials=initials(u.full_name if u else None), cells=cells,
            ))
        return TeamMatrixResponse(
            team_id=team.id, team_name=team.name,
            skillsets=[{"id": s.id, "name": s.name} for s in skillsets], members=members,
        )

    def _needs_review(self, a: SkillAssessment) -> bool:
        """True when the user changed their self-score AFTER the last manager review."""
        if a.manager_score is None or a.assessed_at is None:
            return False
        last_self_change = self.db.scalar(
            select(func.max(AssessmentLog.changed_at)).where(
                AssessmentLog.assessment_id == a.id, AssessmentLog.new_self_score.is_not(None)
            )
        )
        return last_self_change is not None and last_self_change > a.assessed_at

    # ── SKL-07 history ────────────────────────────────────────────────────────
    def history(self, actor: User, user_id: int, skillset_id: int) -> list[AssessmentHistoryEntry]:
        if not can_read_user(self.db, actor, user_id):
            raise ApiException(403, "You don't have access to this history.", "FORBIDDEN")
        a = self.db.scalar(select(SkillAssessment).where(
            SkillAssessment.user_id == user_id, SkillAssessment.skillset_id == skillset_id
        ))
        if a is None:
            return []
        logs = self.db.scalars(select(AssessmentLog).where(AssessmentLog.assessment_id == a.id)
                               .order_by(AssessmentLog.changed_at.desc(), AssessmentLog.id.desc())).all()
        out = []
        for log in logs:
            changer = self.db.get(User, log.changed_by)
            if log.new_self_score is not None or log.old_self_score is not None:
                out.append(AssessmentHistoryEntry(
                    id=log.id, field="SELF", old_value=log.old_self_score, new_value=log.new_self_score,
                    changed_by=log.changed_by, changed_by_name=changer.full_name if changer else None,
                    changed_at=log.changed_at))
            if log.new_manager_score is not None or log.old_manager_score is not None:
                out.append(AssessmentHistoryEntry(
                    id=log.id, field="MANAGER", old_value=log.old_manager_score, new_value=log.new_manager_score,
                    changed_by=log.changed_by, changed_by_name=changer.full_name if changer else None,
                    changed_at=log.changed_at))
        return out

    # ── SKL-08 export ─────────────────────────────────────────────────────────
    def _scope_user_ids(self, actor: User) -> set[int] | None:
        """None = all (admin). Otherwise the set of user ids the actor may export."""
        if actor.role == UserRole.ADMIN:
            return None
        if actor.role == UserRole.MANAGER:
            team_ids = manager_team_ids(self.db, actor.id)
            ids = set(self.db.scalars(select(TeamMember.user_id).where(
                TeamMember.team_id.in_(team_ids), TeamMember.left_at.is_(None)
            )).all()) if team_ids else set()
            ids.add(actor.id)
            return ids
        return {actor.id}

    def export_xlsx(self, actor: User) -> bytes:
        allowed = self._scope_user_ids(actor)
        stmt = select(SkillAssessment)
        if allowed is not None:
            if not allowed:
                allowed = {actor.id}
            stmt = stmt.where(SkillAssessment.user_id.in_(allowed))
        rows = self.db.scalars(stmt).all()

        users = {u.id: u for u in self.db.scalars(select(User))}
        skills = {s.id: s for s in self.db.scalars(select(Skillset))}
        depts = {d.id: d for d in self.db.scalars(select(Department))}
        careers = {c.id: c for c in self.db.scalars(select(Career))}

        wb = Workbook()
        ws = wb.active
        ws.title = "assessments"
        ws.append(["employee_name", "skillset", "department", "career",
                   "self_score", "manager_score", "assessed_at"])
        for a in rows:
            u = users.get(a.user_id)
            s = skills.get(a.skillset_id)
            d = depts.get(s.department_id) if s else None
            c = careers.get(d.career_id) if d else None
            ws.append([
                u.full_name if u else f"#{a.user_id}",
                s.name if s else f"#{a.skillset_id}",
                d.name if d else "", c.name if c else "",
                a.self_score, a.manager_score,
                a.assessed_at.isoformat() if a.assessed_at else "",
            ])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()
