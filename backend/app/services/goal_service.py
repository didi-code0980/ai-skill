"""Development-goal business logic (SKL-09, SKL-10). Routers stay thin.

- current_level auto-syncs from the user's SELF assessment score (recomputed on read).
- Create: target must exceed the current self-score (422 otherwise).
- Edit allowed only while IN_PROGRESS.
- Complete: mark COMPLETED + auto-create/update the self-assessment at target (logged).
- Suggest (manager): creates an IN_PROGRESS goal with suggested_by + GOAL_SUGGESTED notify.
- Accept/Reject (user). Anti-nag: after a reject, the same manager can't re-suggest the
  same skillset to that user for 7 days.
"""
import logging
from datetime import timedelta

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import GoalStatus, TriggerEvent, UserRole
from app.core.exceptions import ApiException
from app.core.team_scope import can_manage_user
from app.models.audit_log import AuditLog
from app.models.development_goal import DevelopmentGoal
from app.models.notification import Notification
from app.models.skill_assessment import SkillAssessment
from app.models.skillset import Skillset
from app.models.user import User
from app.schemas.request.assessment import (
    CreateGoalRequest,
    RejectGoalRequest,
    SuggestGoalRequest,
    UpdateGoalRequest,
)
from app.schemas.response.assessment import GoalResponse
from app.services.email_service import EmailService
from app.utils.time import utcnow

logger = logging.getLogger("app.goals")

RESUGGEST_COOLDOWN_DAYS = 7


class GoalService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_id=None, old_data=None, new_data=None):
        self.db.add(AuditLog(actor_id=actor_id, action=action, entity_type="development_goal",
                             entity_id=entity_id, old_data=old_data, new_data=new_data))

    def _self_score(self, user_id: int, skillset_id: int) -> int | None:
        a = self.db.scalar(select(SkillAssessment).where(
            SkillAssessment.user_id == user_id, SkillAssessment.skillset_id == skillset_id
        ))
        return a.self_score if a else None

    def _skill_name(self, skillset_id: int) -> str:
        s = self.db.get(Skillset, skillset_id)
        return s.name if s else f"#{skillset_id}"

    def _to_response(self, g: DevelopmentGoal) -> GoalResponse:
        # current_level auto-syncs from the latest self score.
        current = self._self_score(g.user_id, g.skillset_id)
        if current != g.current_level:
            g.current_level = current  # keep the row fresh on read
        gap = (g.target_level - current) if current is not None else g.target_level
        suggester = self.db.get(User, g.suggested_by) if g.suggested_by else None
        progress = 0.0
        if g.target_level:
            progress = min(max((current or 0) / g.target_level, 0.0), 1.0)
        return GoalResponse(
            id=g.id, user_id=g.user_id, skillset_id=g.skillset_id, skill=self._skill_name(g.skillset_id),
            current_level=current, target_level=g.target_level, gap=gap, note=g.note,
            suggested_by=g.suggested_by, suggested_by_name=suggester.full_name if suggester else None,
            status=g.status, completed_at=g.completed_at, progress=progress,
        )

    # ── SKL-09 list / create / edit ───────────────────────────────────────────
    def list_mine(self, user: User) -> list[GoalResponse]:
        rows = self.db.scalars(select(DevelopmentGoal).where(DevelopmentGoal.user_id == user.id)
                               .order_by(DevelopmentGoal.created_at.desc())).all()
        out = [self._to_response(g) for g in rows]
        self.db.commit()  # persist any current_level refreshes
        return out

    def create_mine(self, user: User, body: CreateGoalRequest) -> GoalResponse:
        if self.db.get(Skillset, body.skillset_id) is None:
            raise ApiException(404, "Skillset not found", "SKILLSET_NOT_FOUND")
        current = self._self_score(user.id, body.skillset_id)
        if current is not None and body.target_level <= current:
            raise ApiException(422, "Goals should aim higher than your current level.", "TARGET_TOO_LOW")
        g = DevelopmentGoal(user_id=user.id, skillset_id=body.skillset_id, target_level=body.target_level,
                            current_level=current, note=body.note, status=GoalStatus.IN_PROGRESS)
        self.db.add(g)
        self.db.flush()
        self._audit(actor_id=user.id, action="GOAL_CREATED", entity_id=g.id,
                    new_data={"skillsetId": body.skillset_id, "targetLevel": body.target_level})
        self.db.commit()
        self.db.refresh(g)
        return self._to_response(g)

    def _own_goal(self, user: User, goal_id: int) -> DevelopmentGoal:
        g = self.db.get(DevelopmentGoal, goal_id)
        if g is None or g.user_id != user.id:
            raise ApiException(404, "Goal not found", "GOAL_NOT_FOUND")
        return g

    def update_mine(self, user: User, goal_id: int, body: UpdateGoalRequest) -> GoalResponse:
        g = self._own_goal(user, goal_id)
        if g.status != GoalStatus.IN_PROGRESS:
            raise ApiException(422, "Only in-progress goals can be edited.", "GOAL_READ_ONLY")
        old = {"targetLevel": g.target_level, "note": g.note}
        if body.target_level is not None:
            g.target_level = body.target_level
        if body.note is not None:
            g.note = body.note
        self._audit(actor_id=user.id, action="GOAL_UPDATED", entity_id=g.id, old_data=old,
                    new_data={"targetLevel": g.target_level})
        self.db.commit()
        self.db.refresh(g)
        return self._to_response(g)

    def complete_mine(self, user: User, goal_id: int) -> GoalResponse:
        g = self._own_goal(user, goal_id)
        if g.status != GoalStatus.IN_PROGRESS:
            raise ApiException(422, "Only in-progress goals can be completed.", "GOAL_READ_ONLY")
        g.status = GoalStatus.COMPLETED
        g.completed_at = utcnow()
        # Auto-create/update the self-assessment at the target level (logged in history).
        from app.services.assessment_service import AssessmentService
        from app.schemas.request.assessment import SelfAssessRequest
        AssessmentService(self.db).upsert_self(user, g.skillset_id, SelfAssessRequest(self_score=g.target_level))
        g.current_level = g.target_level
        self._audit(actor_id=user.id, action="GOAL_COMPLETED", entity_id=g.id,
                    new_data={"targetLevel": g.target_level})
        self.db.commit()
        self.db.refresh(g)
        return self._to_response(g)

    # ── SKL-10 suggest / accept / reject ──────────────────────────────────────
    def suggest(self, actor: User, body: SuggestGoalRequest, bg: BackgroundTasks | None) -> GoalResponse:
        if not can_manage_user(self.db, actor, body.user_id):
            raise ApiException(403, "You can only suggest goals to your own team's members.", "FORBIDDEN")
        if self.db.get(Skillset, body.skillset_id) is None:
            raise ApiException(404, "Skillset not found", "SKILLSET_NOT_FOUND")
        # Anti-nag: a recent reject of the SAME skillset blocks re-suggesting for 7 days.
        cutoff = utcnow() - timedelta(days=RESUGGEST_COOLDOWN_DAYS)
        recent_reject = self.db.scalar(
            select(DevelopmentGoal).where(
                DevelopmentGoal.user_id == body.user_id,
                DevelopmentGoal.skillset_id == body.skillset_id,
                DevelopmentGoal.suggested_by == actor.id,
                DevelopmentGoal.status == GoalStatus.CANCELLED,
                DevelopmentGoal.updated_at >= cutoff,
            )
        )
        if recent_reject is not None:
            raise ApiException(422, "This member recently declined a goal for this skillset. "
                               "Try again in a few days.", "RESUGGEST_TOO_SOON")
        current = self._self_score(body.user_id, body.skillset_id)
        g = DevelopmentGoal(user_id=body.user_id, skillset_id=body.skillset_id,
                            target_level=body.target_level, current_level=current,
                            note=body.note, suggested_by=actor.id, status=GoalStatus.IN_PROGRESS)
        self.db.add(g)
        self.db.flush()
        self.db.add(Notification(
            recipient_id=body.user_id, type=str(TriggerEvent.GOAL_SUGGESTED),
            title="A development goal was suggested",
            body=f"{actor.full_name} suggested reaching level {body.target_level} in {self._skill_name(body.skillset_id)}.",
            related_entity_type="development_goal", related_entity_id=g.id,
        ))
        self._audit(actor_id=actor.id, action="GOAL_SUGGESTED", entity_id=g.id,
                    new_data={"userId": body.user_id, "skillsetId": body.skillset_id})
        self.db.commit()
        self.db.refresh(g)
        target_user = self.db.get(User, body.user_id)
        if target_user:
            variables = {"user_name": target_user.full_name, "target_level": str(body.target_level),
                         "skillset_name": self._skill_name(body.skillset_id)}
            if bg is not None:
                bg.add_task(EmailService(self.db).send, TriggerEvent.GOAL_SUGGESTED, target_user.email, variables)
        return self._to_response(g)

    def accept(self, user: User, goal_id: int) -> GoalResponse:
        g = self._own_goal(user, goal_id)
        if g.suggested_by is None:
            raise ApiException(422, "This goal was not suggested.", "NOT_SUGGESTED")
        if g.status != GoalStatus.IN_PROGRESS:
            raise ApiException(422, "This goal can no longer be accepted.", "GOAL_READ_ONLY")
        # Accepting just keeps it IN_PROGRESS (it already is) — audit the acknowledgement.
        self._audit(actor_id=user.id, action="GOAL_ACCEPTED", entity_id=g.id)
        self.db.commit()
        self.db.refresh(g)
        return self._to_response(g)

    def reject(self, user: User, goal_id: int, body: RejectGoalRequest, bg: BackgroundTasks | None) -> GoalResponse:
        g = self._own_goal(user, goal_id)
        if g.suggested_by is None:
            raise ApiException(422, "This goal was not suggested.", "NOT_SUGGESTED")
        if g.status != GoalStatus.IN_PROGRESS:
            raise ApiException(422, "This goal can no longer be rejected.", "GOAL_READ_ONLY")
        g.status = GoalStatus.CANCELLED  # rejection cancels the suggested goal
        if body.reason:
            g.note = (g.note + " | " if g.note else "") + f"Rejected: {body.reason}"
        self.db.add(Notification(
            recipient_id=g.suggested_by, type="GOAL_REJECTED",
            title="A suggested goal was declined",
            body=f"{user.full_name} declined the goal for {self._skill_name(g.skillset_id)}."
                 + (f" Reason: {body.reason}" if body.reason else ""),
            related_entity_type="development_goal", related_entity_id=g.id,
        ))
        self._audit(actor_id=user.id, action="GOAL_REJECTED", entity_id=g.id,
                    new_data={"reason": body.reason})
        self.db.commit()
        self.db.refresh(g)
        return self._to_response(g)
