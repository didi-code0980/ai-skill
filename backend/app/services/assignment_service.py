"""Assignment business logic (DOC-02..07). Routers stay thin.

- Assign to user (DOC-02): one OPEN assignment per (user, doc) — blocks duplicates (409);
  in-app notification + DOCUMENT_ASSIGNED email (critical, always sent).
- Assign to team (DOC-03): fan out to ACTIVE members, SKIP anyone with an open assignment
  for that doc; return {assignedCount, skippedCount}. Idempotent.
- My upskill (DOC-04): pending/completed split; pending ordered overdue->due_soon->future->
  none; each item carries deadlineState; a summary {pending, overdue, completed}.
- Status (DOC-05): forward-only NOT_STARTED->IN_PROGRESS->COMPLETED (422 backward);
  COMPLETED sets completed_at. Owner-only. No skill-score side effects.
- Team progress (DOC-06): avg completion % + per-member rows. Scope-checked.
- Reminder (DOC-07): LEARNING_REMINDER email + learning_reminders row; 48h cooldown per
  (user, document) enforced server-side (422 within cooldown + nextAllowedAt).
"""
import logging
from datetime import date, timedelta

from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import AssignmentStatus, TriggerEvent, UserRole
from app.core.exceptions import ApiException
from app.core.team_scope import manager_team_ids
from app.models.audit_log import AuditLog
from app.models.document import Document
from app.models.document_assignment import DocumentAssignment
from app.models.learning_reminder import LearningReminder
from app.models.notification import Notification
from app.models.skillset import Skillset
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.request.document import AssignTeamRequest, AssignUserRequest, UpdateAssignmentStatusRequest
from app.schemas.response.document import (
    AssignmentResponse,
    AssignTeamResult,
    MyUpskillResponse,
    MyUpskillSummary,
    ProgressMember,
    SkillsetTag,
    TeamProgressResponse,
)
from app.services.email_service import EmailService
from app.utils.display import initials
from app.utils.time import utcnow

logger = logging.getLogger("app.assignments")

OPEN_STATUSES = (AssignmentStatus.NOT_STARTED, AssignmentStatus.IN_PROGRESS)
REMINDER_COOLDOWN_HOURS = 48
DUE_SOON_DAYS = 3
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100

# Forward-only transitions (DOC-05).
_NEXT = {
    AssignmentStatus.NOT_STARTED: {AssignmentStatus.IN_PROGRESS},
    AssignmentStatus.IN_PROGRESS: {AssignmentStatus.COMPLETED},
    AssignmentStatus.COMPLETED: set(),
    AssignmentStatus.CANCELLED: set(),
}


def _deadline_state(deadline: date | None, today: date) -> str:
    if deadline is None:
        return "none"
    if deadline < today:
        return "overdue"
    if deadline <= today + timedelta(days=DUE_SOON_DAYS):
        return "due_soon"
    return "future"


class AssignmentService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_id=None, old_data=None, new_data=None):
        self.db.add(AuditLog(actor_id=actor_id, action=action, entity_type="document_assignment",
                             entity_id=entity_id, old_data=old_data, new_data=new_data))

    def _doc(self, document_id: int) -> Document:
        d = self.db.get(Document, document_id)
        if d is None or d.deleted_at is not None:
            raise ApiException(404, "Document not found", "DOCUMENT_NOT_FOUND")
        return d

    def _tags(self, ids: list[int] | None) -> list[SkillsetTag]:
        ids = ids or []
        if not ids:
            return []
        names = {s.id: s.name for s in self.db.scalars(select(Skillset).where(Skillset.id.in_(ids)))}
        return [SkillsetTag(id=i, name=names.get(i, f"#{i}")) for i in ids]

    def _to_response(self, a: DocumentAssignment, doc: Document | None = None, today: date | None = None) -> AssignmentResponse:
        doc = doc or self.db.get(Document, a.document_id)
        today = today or date.today()
        return AssignmentResponse(
            id=a.id, code=f"ASN-{a.id:03d}", document_id=a.document_id,
            title=doc.title if doc else f"#{a.document_id}",
            type=doc.type if doc else "LINK",
            skillset_tags=self._tags(doc.skillset_tags if doc else None),
            deadline=a.deadline, deadline_state=_deadline_state(a.deadline, today),
            status=a.status, assigned_by=a.assigned_by,
            assigned_at=a.assigned_at, completed_at=a.completed_at,
        )

    # ── scope ─────────────────────────────────────────────────────────────────
    @staticmethod
    def _require_curator(actor: User) -> None:
        if actor.role not in (UserRole.ADMIN, UserRole.MANAGER):
            raise ApiException(403, "Only managers and admins can assign documents.", "FORBIDDEN")

    def _require_manages(self, actor: User, user_id: int) -> None:
        if actor.role == UserRole.ADMIN:
            return
        from app.core.team_scope import manager_manages_user
        if not (actor.role == UserRole.MANAGER and manager_manages_user(self.db, actor.id, user_id)):
            raise ApiException(403, "You can only assign to your own team's members.", "FORBIDDEN")

    def _open_assignment(self, user_id: int, document_id: int) -> DocumentAssignment | None:
        return self.db.scalar(select(DocumentAssignment).where(
            DocumentAssignment.user_id == user_id,
            DocumentAssignment.document_id == document_id,
            DocumentAssignment.status.in_(OPEN_STATUSES),
        ))

    # ── DOC-02 assign to user ─────────────────────────────────────────────────
    def assign_user(self, actor: User, body: AssignUserRequest, bg: BackgroundTasks | None) -> AssignmentResponse:
        self._require_curator(actor)
        doc = self._doc(body.document_id)
        target = self.db.get(User, body.user_id)
        if target is None or target.deleted_at is not None or target.status != "ACTIVE":
            raise ApiException(422, "Target user is not available.", "INVALID_USER")
        self._require_manages(actor, body.user_id)
        if self._open_assignment(body.user_id, body.document_id) is not None:
            raise ApiException(409, "This user already has an open assignment for this document.", "ALREADY_ASSIGNED")
        a = self._create_assignment(actor, doc, body.user_id, body.deadline)
        self.db.commit()
        self.db.refresh(a)
        self._notify_assigned(doc, target, bg)
        return self._to_response(a, doc)

    def _create_assignment(self, actor: User, doc: Document, user_id: int, deadline) -> DocumentAssignment:
        a = DocumentAssignment(document_id=doc.id, user_id=user_id, assigned_by=actor.id,
                               deadline=deadline, status=AssignmentStatus.NOT_STARTED,
                               assigned_at=utcnow())
        self.db.add(a)
        self.db.flush()
        self.db.add(Notification(
            recipient_id=user_id, type=str(TriggerEvent.DOCUMENT_ASSIGNED),
            title="A learning document was assigned to you",
            body=f'"{doc.title}" was assigned to you.',
            related_entity_type="document_assignment", related_entity_id=a.id,
        ))
        self._audit(actor_id=actor.id, action="DOCUMENT_ASSIGNED", entity_id=a.id,
                    new_data={"documentId": doc.id, "userId": user_id})
        return a

    def _notify_assigned(self, doc: Document, target: User, bg: BackgroundTasks | None) -> None:
        # DOCUMENT_ASSIGNED is critical — always sent.
        variables = {"user_name": target.full_name, "document_title": doc.title}
        if bg is not None:
            bg.add_task(EmailService(self.db).send, TriggerEvent.DOCUMENT_ASSIGNED, target.email, variables)

    # ── DOC-03 assign to team (fan-out) ───────────────────────────────────────
    def assign_team(self, actor: User, body: AssignTeamRequest, bg: BackgroundTasks | None) -> AssignTeamResult:
        self._require_curator(actor)
        doc = self._doc(body.document_id)
        team = self.db.get(Team, body.team_id)
        if team is None or team.deleted_at is not None:
            raise ApiException(404, "Team not found", "TEAM_NOT_FOUND")
        if actor.role == UserRole.MANAGER and team.id not in manager_team_ids(self.db, actor.id):
            raise ApiException(403, "You can only assign to your own team.", "FORBIDDEN")

        member_ids = self.db.scalars(select(TeamMember.user_id).where(
            TeamMember.team_id == team.id, TeamMember.left_at.is_(None)
        )).all()
        assigned = skipped = 0
        for uid in member_ids:
            u = self.db.get(User, uid)
            if u is None or u.deleted_at is not None or u.status != "ACTIVE":
                continue
            if self._open_assignment(uid, doc.id) is not None:
                skipped += 1
                continue
            a = self._create_assignment(actor, doc, uid, body.deadline)
            assigned += 1
            self._notify_assigned(doc, u, bg)
        self.db.commit()
        return AssignTeamResult(assigned_count=assigned, skipped_count=skipped)

    # ── DOC-04 my upskill ─────────────────────────────────────────────────────
    def my_upskill(self, user: User) -> MyUpskillResponse:
        rows = self.db.scalars(select(DocumentAssignment).where(DocumentAssignment.user_id == user.id)).all()
        docs = {d.id: d for d in self.db.scalars(select(Document))}
        today = date.today()
        pending, completed = [], []
        overdue = 0
        for a in rows:
            resp = self._to_response(a, docs.get(a.document_id), today)
            if a.status == AssignmentStatus.COMPLETED:
                completed.append(resp)
            elif a.status == AssignmentStatus.CANCELLED:
                continue
            else:
                pending.append(resp)
                if resp.deadline_state == "overdue":
                    overdue += 1
        # Order: overdue -> upcoming(by deadline) -> no-deadline.
        order = {"overdue": 0, "due_soon": 1, "future": 1, "none": 2}
        pending.sort(key=lambda r: (order[r.deadline_state], r.deadline or date.max))
        completed.sort(key=lambda r: r.completed_at or utcnow(), reverse=True)
        return MyUpskillResponse(
            pending=pending, completed=completed,
            summary=MyUpskillSummary(pending=len(pending), overdue=overdue, completed=len(completed)),
        )

    # ── DOC-05 status (forward-only, owner-only) ──────────────────────────────
    def update_status(self, user: User, assignment_id: int, body: UpdateAssignmentStatusRequest) -> AssignmentResponse:
        a = self.db.get(DocumentAssignment, assignment_id)
        if a is None:
            raise ApiException(404, "Assignment not found", "ASSIGNMENT_NOT_FOUND")
        if a.user_id != user.id:
            raise ApiException(403, "You can only update your own assignments.", "FORBIDDEN")
        try:
            target = AssignmentStatus(body.status)
        except ValueError:
            raise ApiException(422, "Invalid status.", "INVALID_STATUS")
        current = AssignmentStatus(a.status)
        if target not in _NEXT.get(current, set()):
            raise ApiException(422, f"Cannot move from {current} to {target}.", "ILLEGAL_TRANSITION")
        old = a.status
        a.status = target
        if target == AssignmentStatus.COMPLETED:
            a.completed_at = utcnow()
        self._audit(actor_id=user.id, action="ASSIGNMENT_STATUS_CHANGE", entity_id=a.id,
                    old_data={"status": old}, new_data={"status": a.status})
        self.db.commit()
        self.db.refresh(a)
        return self._to_response(a)

    # ── DOC-06 team progress ──────────────────────────────────────────────────
    def team_progress(self, actor: User, team_id: int) -> TeamProgressResponse:
        team = self.db.get(Team, team_id)
        if team is None or team.deleted_at is not None:
            raise ApiException(404, "Team not found", "TEAM_NOT_FOUND")
        if actor.role == UserRole.MANAGER and team.id not in manager_team_ids(self.db, actor.id):
            from app.core.permissions import FEATURE_CROSS_TEAM_READ, has_permission
            if not has_permission(self.db, actor.role, FEATURE_CROSS_TEAM_READ):
                raise ApiException(403, "You don't manage this team.", "FORBIDDEN")
        elif actor.role == UserRole.USER:
            raise ApiException(403, "You don't have access to this dashboard.", "FORBIDDEN")

        member_ids = self.db.scalars(select(TeamMember.user_id).where(
            TeamMember.team_id == team.id, TeamMember.left_at.is_(None)
        )).all()
        today = date.today()
        members = []
        total_pct = 0
        for uid in member_ids:
            u = self.db.get(User, uid)
            rows = self.db.scalars(select(DocumentAssignment).where(
                DocumentAssignment.user_id == uid
            )).all()
            assigned = len(rows)
            completed = sum(1 for r in rows if r.status == AssignmentStatus.COMPLETED)
            overdue = sum(1 for r in rows if r.status in OPEN_STATUSES and r.deadline and r.deadline < today)
            pct = round(completed / assigned * 100) if assigned else 0
            total_pct += pct
            members.append(ProgressMember(
                user_id=uid, name=u.full_name if u else f"#{uid}",
                initials=initials(u.full_name if u else None),
                assigned=assigned, completed=completed, overdue=overdue, progress_pct=pct,
            ))
        members.sort(key=lambda m: m.progress_pct)  # who needs help floats up
        avg = round(total_pct / len(members)) if members else 0
        return TeamProgressResponse(team_id=team.id, team_name=team.name, team_avg_pct=avg, members=members)

    # ── DOC-07 reminder (48h cooldown) ────────────────────────────────────────
    def remind(self, actor: User, assignment_id: int, bg: BackgroundTasks | None) -> dict:
        self._require_curator(actor)
        a = self.db.get(DocumentAssignment, assignment_id)
        if a is None:
            raise ApiException(404, "Assignment not found", "ASSIGNMENT_NOT_FOUND")
        self._require_manages(actor, a.user_id)
        if a.status == AssignmentStatus.COMPLETED:
            raise ApiException(422, "This assignment is already completed.", "ALREADY_COMPLETED")

        cutoff = utcnow() - timedelta(hours=REMINDER_COOLDOWN_HOURS)
        last = self.db.scalar(
            select(func.max(LearningReminder.sent_at)).where(
                LearningReminder.user_id == a.user_id,
                LearningReminder.assignment_id == a.id,
            )
        )
        if last is not None and last > cutoff:
            next_allowed = last + timedelta(hours=REMINDER_COOLDOWN_HOURS)
            hours_ago = int((utcnow() - last).total_seconds() // 3600)
            raise ApiException(
                422,
                f"Reminded {hours_ago}h ago — try again later. nextAllowedAt={next_allowed.isoformat()}",
                "REMINDER_COOLDOWN",
            )

        now = utcnow()
        self.db.add(LearningReminder(assignment_id=a.id, user_id=a.user_id, sent_by=actor.id, sent_at=now))
        self._audit(actor_id=actor.id, action="ASSIGNMENT_REMINDED", entity_id=a.id,
                    new_data={"userId": a.user_id})
        self.db.commit()

        target = self.db.get(User, a.user_id)
        doc = self.db.get(Document, a.document_id)
        if target and doc:
            variables = {"user_name": target.full_name, "document_title": doc.title,
                         "deadline": a.deadline.isoformat() if a.deadline else "no deadline"}
            if bg is not None:
                bg.add_task(EmailService(self.db).send, TriggerEvent.LEARNING_REMINDER, target.email, variables)
        return {"sentAt": now.isoformat(), "nextAllowedAt": (now + timedelta(hours=REMINDER_COOLDOWN_HOURS)).isoformat()}
