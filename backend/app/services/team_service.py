"""Team Management business logic (TEM-01..04). Routers stay thin.

Scope (HLD §9 + brief):
- ADMIN: all teams; the only role that creates/deletes a team or sets/changes its manager.
- MANAGER: read + rename/update only the team(s) they manage; manage their members; write
  notes on their own team. Cross-team READ allowed only if CFG-02 `cross_team_read` is on.
- USER: no management access here (403).
Out-of-scope team for a manager -> 403 (never a 404 leak).

Invariants enforced here:
- One active team per user (add = MOVE: set old left_at, create new, atomically).
- A manager cannot remove themselves as their team's manager, nor touch a foreign team.
- member_notes are append-only; the subject can never read them.
- Soft-delete (team.deleted_at) / soft-leave (team_member.left_at); history preserved.
Every write is audited.
"""
import logging

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.core.exceptions import ApiException
from app.core.permissions import FEATURE_CROSS_TEAM_READ, has_permission
from app.models.assessment_log import AssessmentLog
from app.models.audit_log import AuditLog
from app.models.development_goal import DevelopmentGoal
from app.models.document_assignment import DocumentAssignment
from app.models.member_note import MemberNote
from app.models.position import Position
from app.models.skill_assessment import SkillAssessment
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.schemas.common import PageResponse
from app.schemas.request.team import (
    AddMemberRequest,
    AddNoteRequest,
    CreateTeamRequest,
    RepositionMemberRequest,
    UpdateTeamRequest,
)
from app.schemas.response.team import (
    AddMemberResult,
    ChangeLogResponse,
    MemberDetailResponse,
    MemberDocumentBrief,
    MemberGoalBrief,
    MemberNoteResponse,
    MemberSkillBrief,
    TeamMemberResponse,
    TeamMembersResponse,
    TeamResponse,
)
from app.utils.display import initials, user_code
from app.utils.scoring import resolve_score
from app.utils.time import utcnow

logger = logging.getLogger("app.teams")

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


def _team_code(team_id: int) -> str:
    return f"TEM-{team_id:03d}"


class TeamService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_type, entity_id=None, old_data=None, new_data=None):
        self.db.add(
            AuditLog(actor_id=actor_id, action=action, entity_type=entity_type,
                     entity_id=entity_id, old_data=old_data, new_data=new_data)
        )

    # ── scope helpers ─────────────────────────────────────────────────────────
    def _get_team(self, team_id: int) -> Team:
        t = self.db.get(Team, team_id)
        if t is None or t.deleted_at is not None:
            raise ApiException(404, "Team not found", "TEAM_NOT_FOUND")
        return t

    def _require_read_scope(self, actor: User, team: Team) -> None:
        if actor.role == UserRole.ADMIN:
            return
        if actor.role == UserRole.MANAGER:
            if team.manager_id == actor.id:
                return
            if has_permission(self.db, actor.role, FEATURE_CROSS_TEAM_READ):
                return
        raise ApiException(403, "You don't have access to this team.", "FORBIDDEN")

    def _require_manage_scope(self, actor: User, team: Team) -> None:
        # Writes: ADMIN any; MANAGER only their own team. No cross-team write ever.
        if actor.role == UserRole.ADMIN:
            return
        if actor.role == UserRole.MANAGER and team.manager_id == actor.id:
            return
        raise ApiException(403, "You can only manage your own team.", "FORBIDDEN")

    @staticmethod
    def _require_admin(actor: User) -> None:
        if actor.role != UserRole.ADMIN:
            raise ApiException(403, "Only an admin can do this.", "FORBIDDEN")

    # ── response builders ─────────────────────────────────────────────────────
    def _manager_name(self, manager_id: int) -> str | None:
        u = self.db.get(User, manager_id)
        return u.full_name if u else None

    def _member_count(self, team_id: int) -> int:
        return self.db.scalar(
            select(func.count()).select_from(TeamMember).where(
                TeamMember.team_id == team_id, TeamMember.left_at.is_(None)
            )
        ) or 0

    def _team_resp(self, t: Team) -> TeamResponse:
        return TeamResponse(
            id=t.id, code=_team_code(t.id), name=t.name, description=t.description,
            manager_id=t.manager_id, manager_name=self._manager_name(t.manager_id),
            member_count=self._member_count(t.id),
        )

    def _position_name(self, position_id: int | None) -> str | None:
        if not position_id:
            return None
        p = self.db.get(Position, position_id)
        return p.name if p else None

    def _member_resp(self, tm: TeamMember, team: Team) -> TeamMemberResponse:
        u = self.db.get(User, tm.user_id)
        name = u.full_name if u else f"#{tm.user_id}"
        return TeamMemberResponse(
            id=tm.user_id, code=user_code(tm.user_id), name=name, initials=initials(name),
            job_title=self._position_name(tm.position_id), position_id=tm.position_id,
            join_date=tm.join_date, left_at=tm.left_at,
            team_role="Manager" if team.manager_id == tm.user_id else "Member",
        )

    # ── TEM-01 CRUD ───────────────────────────────────────────────────────────
    def list_teams(self, actor: User, page=1, size=DEFAULT_PAGE_SIZE) -> PageResponse[TeamResponse]:
        page = max(page, 1)
        size = min(max(size, 1), MAX_PAGE_SIZE)
        stmt = select(Team).where(Team.deleted_at.is_(None))
        # MANAGER without cross_team_read sees only their own teams.
        if actor.role == UserRole.MANAGER and not has_permission(self.db, actor.role, FEATURE_CROSS_TEAM_READ):
            stmt = stmt.where(Team.manager_id == actor.id)
        elif actor.role == UserRole.USER:
            raise ApiException(403, "You don't have team-management access.", "FORBIDDEN")

        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = list(self.db.scalars(
            stmt.order_by(Team.created_at.desc(), Team.id.desc())
            .offset((page - 1) * size).limit(size)
        ))
        items = [self._team_resp(t) for t in rows]
        total_pages = (total + size - 1) // size if total else 0
        return PageResponse(items=items, page=page, size=size, total_elements=total, total_pages=total_pages)

    def get_team(self, actor: User, team_id: int) -> TeamResponse:
        team = self._get_team(team_id)
        self._require_read_scope(actor, team)
        return self._team_resp(team)

    def create_team(self, actor: User, body: CreateTeamRequest) -> TeamResponse:
        self._require_admin(actor)  # ADMIN-only create
        if self.db.scalar(
            select(Team).where(func.lower(Team.name) == body.name.strip().lower(), Team.deleted_at.is_(None))
        ):
            raise ApiException(409, "A team with this name already exists.", "DUPLICATE_NAME")
        manager = self.db.get(User, body.manager_id)
        if manager is None or manager.deleted_at is not None:
            raise ApiException(422, "Manager not found", "INVALID_MANAGER")
        team = Team(name=body.name.strip(), description=body.description, manager_id=body.manager_id)
        self.db.add(team)
        self.db.flush()
        self._audit(actor_id=actor.id, action="TEAM_CREATED", entity_type="team", entity_id=team.id,
                    new_data={"name": team.name, "managerId": team.manager_id})
        self.db.commit()
        self.db.refresh(team)
        return self._team_resp(team)

    def update_team(self, actor: User, team_id: int, body: UpdateTeamRequest) -> TeamResponse:
        team = self._get_team(team_id)
        self._require_manage_scope(actor, team)  # ADMIN any; MANAGER own
        if body.manager_id is not None and body.manager_id != team.manager_id:
            self._require_admin(actor)  # only ADMIN reassigns the manager
            mgr = self.db.get(User, body.manager_id)
            if mgr is None or mgr.deleted_at is not None:
                raise ApiException(422, "Manager not found", "INVALID_MANAGER")
        old = {"name": team.name, "description": team.description, "managerId": team.manager_id}
        if body.name is not None:
            if self.db.scalar(select(Team).where(
                func.lower(Team.name) == body.name.strip().lower(),
                Team.deleted_at.is_(None), Team.id != team.id,
            )):
                raise ApiException(409, "A team with this name already exists.", "DUPLICATE_NAME")
            team.name = body.name.strip()
        if body.description is not None:
            team.description = body.description
        if body.manager_id is not None:
            team.manager_id = body.manager_id
        self._audit(actor_id=actor.id, action="TEAM_UPDATED", entity_type="team", entity_id=team.id,
                    old_data=old, new_data={"name": team.name, "managerId": team.manager_id})
        self.db.commit()
        self.db.refresh(team)
        return self._team_resp(team)

    def delete_team(self, actor: User, team_id: int) -> None:
        self._require_admin(actor)  # ADMIN-only delete
        team = self._get_team(team_id)
        now = utcnow()
        team.deleted_at = now
        # Detach all active members.
        self.db.execute(
            update(TeamMember).where(
                TeamMember.team_id == team.id, TeamMember.left_at.is_(None)
            ).values(left_at=now)
        )
        self._audit(actor_id=actor.id, action="TEAM_DELETED", entity_type="team", entity_id=team.id,
                    old_data={"name": team.name})
        self.db.commit()

    # ── TEM-02 members ────────────────────────────────────────────────────────
    def list_members(self, actor: User, team_id: int) -> TeamMembersResponse:
        team = self._get_team(team_id)
        self._require_read_scope(actor, team)
        rows = list(self.db.scalars(select(TeamMember).where(TeamMember.team_id == team.id)))
        active = [self._member_resp(m, team) for m in rows if m.left_at is None]
        past = [self._member_resp(m, team) for m in rows if m.left_at is not None]
        active.sort(key=lambda m: m.join_date or m.name)
        return TeamMembersResponse(active=active, past=past)

    def add_member(self, actor: User, team_id: int, body: AddMemberRequest) -> AddMemberResult:
        team = self._get_team(team_id)
        self._require_manage_scope(actor, team)
        user = self.db.get(User, body.user_id)
        if user is None or user.deleted_at is not None:
            raise ApiException(422, "User not found", "USER_NOT_FOUND")

        # Already an active member here? No-op-ish guard.
        existing_here = self.db.scalar(select(TeamMember).where(
            TeamMember.team_id == team.id, TeamMember.user_id == user.id, TeamMember.left_at.is_(None)
        ))
        if existing_here is not None:
            raise ApiException(409, "User is already a member of this team.", "ALREADY_MEMBER")

        # Single active team invariant: move out of any other active team.
        now = utcnow()
        moved = False
        moved_from = None
        other = self.db.scalar(select(TeamMember).where(
            TeamMember.user_id == user.id, TeamMember.left_at.is_(None)
        ))
        if other is not None:
            other.left_at = now
            moved = True
            moved_from = other.team_id
            self._audit(actor_id=actor.id, action="MEMBER_MOVED", entity_type="team_member",
                        entity_id=user.id, old_data={"teamId": other.team_id},
                        new_data={"teamId": team.id})

        tm = TeamMember(team_id=team.id, user_id=user.id, position_id=body.position_id,
                        join_date=body.join_date or now.date())
        self.db.add(tm)
        self._audit(actor_id=actor.id, action="MEMBER_ADDED", entity_type="team_member",
                    entity_id=user.id, new_data={"teamId": team.id, "positionId": body.position_id})
        self.db.commit()
        self.db.refresh(tm)
        return AddMemberResult(member=self._member_resp(tm, team), moved=moved, moved_from_team_id=moved_from)

    def _active_membership(self, team_id: int, user_id: int) -> TeamMember:
        tm = self.db.scalar(select(TeamMember).where(
            TeamMember.team_id == team_id, TeamMember.user_id == user_id, TeamMember.left_at.is_(None)
        ))
        if tm is None:
            raise ApiException(404, "Member not found in this team", "MEMBER_NOT_FOUND")
        return tm

    def reposition_member(self, actor: User, team_id: int, user_id: int,
                          body: RepositionMemberRequest) -> TeamMemberResponse:
        team = self._get_team(team_id)
        self._require_manage_scope(actor, team)
        tm = self._active_membership(team.id, user_id)
        old = {"positionId": tm.position_id}
        tm.position_id = body.position_id
        self._audit(actor_id=actor.id, action="MEMBER_REPOSITIONED", entity_type="team_member",
                    entity_id=user_id, old_data=old, new_data={"positionId": body.position_id})
        self.db.commit()
        self.db.refresh(tm)
        return self._member_resp(tm, team)

    def remove_member(self, actor: User, team_id: int, user_id: int) -> None:
        team = self._get_team(team_id)
        self._require_manage_scope(actor, team)
        if user_id == team.manager_id:
            raise ApiException(403, "You can't remove the team's manager.", "CANNOT_REMOVE_MANAGER")
        tm = self._active_membership(team.id, user_id)
        tm.left_at = utcnow()
        self._audit(actor_id=actor.id, action="MEMBER_REMOVED", entity_type="team_member",
                    entity_id=user_id, old_data={"teamId": team.id})
        self.db.commit()

    # ── TEM-03 member detail + notes ──────────────────────────────────────────
    def member_detail(self, actor: User, team_id: int, user_id: int) -> MemberDetailResponse:
        team = self._get_team(team_id)
        self._require_read_scope(actor, team)
        self._active_membership(team.id, user_id)  # must belong to this team
        user = self.db.get(User, user_id)
        if user is None:
            raise ApiException(404, "User not found", "USER_NOT_FOUND")

        profile = {
            "id": user.id, "code": user_code(user.id), "fullName": user.full_name,
            "email": user.email, "phone": user.phone, "status": user.status,
            "avatarUrl": user.avatar_url, "positionId": user.position_id,
        }
        skills = []
        for a in self.db.scalars(select(SkillAssessment).where(SkillAssessment.user_id == user_id)):
            score, source = resolve_score(a.self_score, a.manager_score)
            skills.append(MemberSkillBrief(skillset_id=a.skillset_id, self_score=a.self_score,
                                           manager_score=a.manager_score, score=score, score_source=source))
        goals = [
            MemberGoalBrief(id=g.id, skillset_id=g.skillset_id, target_level=g.target_level,
                            current_level=g.current_level, status=g.status)
            for g in self.db.scalars(select(DevelopmentGoal).where(DevelopmentGoal.user_id == user_id))
        ]
        documents = [
            MemberDocumentBrief(id=d.id, document_id=d.document_id, status=d.status, deadline=d.deadline)
            for d in self.db.scalars(select(DocumentAssignment).where(DocumentAssignment.user_id == user_id))
        ]
        notes = self._notes(team.id, user_id)
        return MemberDetailResponse(profile=profile, skills=skills, goals=goals,
                                    documents=documents, notes=notes)

    def _notes(self, team_id: int, user_id: int) -> list[MemberNoteResponse]:
        rows = self.db.scalars(
            select(MemberNote).where(MemberNote.team_id == team_id, MemberNote.user_id == user_id)
            .order_by(MemberNote.created_at.desc(), MemberNote.id.desc())
        ).all()
        out = []
        for n in rows:
            author = self.db.get(User, n.manager_id)
            out.append(MemberNoteResponse(id=n.id, author=author.full_name if author else None,
                                          author_id=n.manager_id, text=n.content, created_at=n.created_at))
        return out

    def list_notes(self, actor: User, team_id: int, user_id: int) -> list[MemberNoteResponse]:
        team = self._get_team(team_id)
        # Notes are MANAGER/ADMIN only; the subject can NEVER read them.
        if actor.id == user_id:
            raise ApiException(403, "Member notes are private.", "FORBIDDEN")
        self._require_manage_scope(actor, team)
        return self._notes(team.id, user_id)

    def add_note(self, actor: User, team_id: int, user_id: int, body: AddNoteRequest) -> MemberNoteResponse:
        team = self._get_team(team_id)
        if actor.id == user_id:
            raise ApiException(403, "Member notes are private.", "FORBIDDEN")
        self._require_manage_scope(actor, team)
        note = MemberNote(team_id=team.id, user_id=user_id, manager_id=actor.id, content=body.text)
        self.db.add(note)
        self._audit(actor_id=actor.id, action="MEMBER_NOTE_ADDED", entity_type="member_note",
                    entity_id=user_id, new_data={"teamId": team.id})
        self.db.commit()
        self.db.refresh(note)
        return MemberNoteResponse(id=note.id, author=actor.full_name, author_id=actor.id,
                                  text=note.content, created_at=note.created_at)

    # ── TEM-04 member activity (audit_logs + assessment_logs merged) ──────────
    def member_activity(self, actor: User, team_id: int, user_id: int,
                        action: str | None = None, page=1, size=DEFAULT_PAGE_SIZE) -> PageResponse[ChangeLogResponse]:
        team = self._get_team(team_id)
        self._require_read_scope(actor, team)
        page = max(page, 1)
        size = min(max(size, 1), MAX_PAGE_SIZE)

        events: list[ChangeLogResponse] = []

        # 1) audit_logs about this member (entity_id == user_id, member/team actions).
        audit_rows = self.db.scalars(
            select(AuditLog).where(
                AuditLog.entity_id == user_id,
                or_(AuditLog.entity_type == "team_member", AuditLog.entity_type == "member_note"),
            )
        ).all()
        for a in audit_rows:
            actor_user = self.db.get(User, a.actor_id) if a.actor_id else None
            events.append(ChangeLogResponse(
                id=f"audit-{a.id}", action=a.action, detail=self._audit_detail(a),
                actor=actor_user.full_name if actor_user else None,
                actor_role=actor_user.role if actor_user else None,
                occurred_at=a.created_at,
                diff={"from": a.old_data, "to": a.new_data} if (a.old_data or a.new_data) else None,
            ))

        # 2) assessment_logs for this member's assessments (skill score history).
        assessment_ids = [
            a.id for a in self.db.scalars(select(SkillAssessment).where(SkillAssessment.user_id == user_id))
        ]
        if assessment_ids:
            for log in self.db.scalars(
                select(AssessmentLog).where(AssessmentLog.assessment_id.in_(assessment_ids))
            ):
                changer = self.db.get(User, log.changed_by)
                old = log.old_manager_score if log.old_manager_score is not None else log.old_self_score
                new = log.new_manager_score if log.new_manager_score is not None else log.new_self_score
                events.append(ChangeLogResponse(
                    id=f"assess-{log.id}", action="SKILL_SCORE",
                    detail="Skill score updated",
                    actor=changer.full_name if changer else None,
                    actor_role=changer.role if changer else None,
                    occurred_at=log.changed_at,
                    diff={"from": old, "to": new},
                ))

        if action:
            events = [e for e in events if e.action == action]
        events.sort(key=lambda e: (e.occurred_at is not None, e.occurred_at), reverse=True)

        total = len(events)
        start = (page - 1) * size
        items = events[start:start + size]
        total_pages = (total + size - 1) // size if total else 0
        return PageResponse(items=items, page=page, size=size, total_elements=total, total_pages=total_pages)

    @staticmethod
    def _audit_detail(a: AuditLog) -> str:
        mapping = {
            "MEMBER_ADDED": "Joined the team",
            "MEMBER_REMOVED": "Removed from the team",
            "MEMBER_MOVED": "Moved between teams",
            "MEMBER_REPOSITIONED": "Position changed",
            "MEMBER_NOTE_ADDED": "Note added",
        }
        return mapping.get(a.action, a.action)
