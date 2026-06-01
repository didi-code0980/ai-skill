"""Project Management business logic (PRJ-01..06). Routers stay thin.

Scope (HLD §9 / API_CONTRACT §0.5):
- ADMIN  : all projects, all writes, full lifecycle, soft-delete.
- MANAGER: READ  → projects where created_by==actor OR actor is a project_member.
           WRITE → projects where created_by==actor only.
- USER   : READ  → projects where actor is a project_member.

Invariants enforced here (never in DB constraints):
- Status locked to PLANNING at creation regardless of request body.
- Status transitions follow: PLANNING→ACTIVE→CLOSED→ARCHIVED;
  CLOSED→ACTIVE (reopen); ARCHIVED→CLOSED is ADMIN-only.
- CLOSED/ARCHIVED: requirements read-only (ADMIN override excepted); no new members.
- No duplicate (project_id, skillset_id) per project's requirements.
- Remove member = soft (out_date=today); never hard-delete.
- ADMIN-only soft-delete (deleted_at) on projects; history preserved.
- Manager-score precedence via utils.scoring.resolve_score (no reimplementation).
- Every sensitive write → AuditLog.
"""
import logging
from datetime import date

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.enums import ProjectStatus, UserRole
from app.core.exceptions import ApiException
from app.models.audit_log import AuditLog
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.project_skill_requirement import ProjectSkillRequirement
from app.models.skill_assessment import SkillAssessment
from app.models.skillset import Skillset
from app.models.user import User
from app.schemas.common import PageResponse
from app.schemas.request.project import (
    AddMemberRequest,
    AddRequirementRequest,
    CreateProjectRequest,
    StatusTransitionRequest,
    UpdateMemberRequest,
    UpdateProjectRequest,
    UpdateRequirementRequest,
)
from app.schemas.response.project import (
    AllocationBrief,
    BringInCandidate,
    CandidateResponse,
    CoverageResponse,
    CoverageSummary,
    MemberResponse,
    MyProjectItem,
    MyProjectsResponse,
    ProjectDetailResponse,
    ProjectMembersResponse,
    ProjectResponse,
    RequirementCoverage,
    RequirementResponse,
    UpskillCandidate,
    project_code,
)
from app.utils.display import initials
from app.utils.scoring import resolve_score
from app.utils.time import utcnow

logger = logging.getLogger("app.projects")

# Allowed target statuses per current status (MANAGER / ADMIN shared base).
_BASE_TRANSITIONS: dict[str, set[str]] = {
    ProjectStatus.PLANNING: {ProjectStatus.ACTIVE},
    ProjectStatus.ACTIVE:   {ProjectStatus.CLOSED},
    ProjectStatus.CLOSED:   {ProjectStatus.ARCHIVED, ProjectStatus.ACTIVE},
    ProjectStatus.ARCHIVED: set(),
}
# Extra transitions ADMIN may make beyond the base set.
_ADMIN_EXTRA: dict[str, set[str]] = {
    ProjectStatus.ARCHIVED: {ProjectStatus.CLOSED},
}


class ProjectService:
    def __init__(self, db: Session):
        self.db = db

    # ── private helpers ───────────────────────────────────────────────────────

    def _audit(self, *, actor_id: int, action: str, entity_id: int | None = None,
               old_data: dict | None = None, new_data: dict | None = None) -> None:
        self.db.add(AuditLog(
            actor_id=actor_id, action=action, entity_type="project",
            entity_id=entity_id, old_data=old_data, new_data=new_data,
        ))

    def _get_project(self, project_id: int) -> Project:
        p = self.db.get(Project, project_id)
        if p is None or p.deleted_at is not None:
            raise ApiException(404, "Project not found", "PROJECT_NOT_FOUND")
        return p

    def _check_read(self, actor: User, project: Project) -> None:
        """403 if actor has no read access to this project."""
        if actor.role == UserRole.ADMIN:
            return
        if project.created_by == actor.id:  # manager who owns it
            return
        # Member (current or past) can read
        pm = self.db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == project.id,
                ProjectMember.user_id == actor.id,
            )
        )
        if pm is None:
            raise ApiException(403, "Access denied", "FORBIDDEN")

    def _check_write(self, actor: User, project: Project) -> None:
        """403 if actor cannot write to this project."""
        if actor.role == UserRole.ADMIN:
            return
        if actor.role == UserRole.MANAGER and project.created_by == actor.id:
            return
        raise ApiException(403, "Access denied", "FORBIDDEN")

    def _check_writable_status(self, project: Project, actor: User) -> None:
        """CLOSED/ARCHIVED projects are read-only for non-ADMINs (requirements guard)."""
        if actor.role == UserRole.ADMIN:
            return
        if project.status in (ProjectStatus.CLOSED, ProjectStatus.ARCHIVED):
            raise ApiException(
                422,
                f"This project is {project.status.lower()}. Edit requires reopening.",
                "PROJECT_NOT_EDITABLE",
            )

    def _check_member_add_allowed(self, project: Project) -> None:
        """Adding members is blocked for CLOSED/ARCHIVED — no admin override per spec."""
        if project.status in (ProjectStatus.CLOSED, ProjectStatus.ARCHIVED):
            raise ApiException(
                422,
                "This project is closed. Reopen to add members.",
                "PROJECT_NOT_EDITABLE",
            )

    def _member_count(self, project_id: int) -> int:
        return self.db.scalar(
            select(func.count(ProjectMember.id)).where(
                ProjectMember.project_id == project_id,
                ProjectMember.out_date.is_(None),
            )
        ) or 0

    def _requirement_count(self, project_id: int) -> int:
        return self.db.scalar(
            select(func.count(ProjectSkillRequirement.id)).where(
                ProjectSkillRequirement.project_id == project_id,
            )
        ) or 0

    def _to_project_response(self, p: Project) -> ProjectResponse:
        return ProjectResponse(
            id=p.id, code=project_code(p.id), name=p.name,
            customer=p.customer, status=p.status,
            start_date=p.start_date, end_date=p.end_date,
            description=p.description,
            member_count=self._member_count(p.id),
            requirement_count=self._requirement_count(p.id),
        )

    def _to_requirement_response(self, req: ProjectSkillRequirement) -> RequirementResponse:
        skill = self.db.get(Skillset, req.skillset_id)
        return RequirementResponse(
            id=req.id, skillset_id=req.skillset_id,
            skill=skill.name if skill else f"#{req.skillset_id}",
            min_level=req.min_level,
        )

    def _to_member_response(self, pm: ProjectMember) -> MemberResponse:
        u = self.db.get(User, pm.user_id)
        return MemberResponse(
            user_id=pm.user_id,
            name=u.full_name if u else f"#{pm.user_id}",
            initials=initials(u.full_name if u else None),
            avatar_url=u.avatar_url if u else None,
            project_role=pm.project_role,
            join_date=pm.join_date,
            out_date=pm.out_date,
            ai_matched=pm.ai_matched,
        )

    def _to_detail(self, p: Project) -> ProjectDetailResponse:
        reqs = self.db.scalars(
            select(ProjectSkillRequirement).where(
                ProjectSkillRequirement.project_id == p.id,
            )
        ).all()
        current_members = self.db.scalars(
            select(ProjectMember).where(
                ProjectMember.project_id == p.id,
                ProjectMember.out_date.is_(None),
            )
        ).all()
        return ProjectDetailResponse(
            id=p.id, code=project_code(p.id), name=p.name,
            customer=p.customer, status=p.status,
            start_date=p.start_date, end_date=p.end_date,
            description=p.description,
            member_count=len(current_members),
            requirement_count=len(reqs),
            requirements=[self._to_requirement_response(r) for r in reqs],
            allocations=[self._to_member_response(m) for m in current_members],
        )

    def _compute_match(
        self,
        user_id: int,
        requirements: list[ProjectSkillRequirement],
    ) -> tuple[int, int]:
        """(matched_count, total_required) using manager-score precedence."""
        total = len(requirements)
        if total == 0:
            return 0, 0
        skillset_ids = [r.skillset_id for r in requirements]
        assessments: dict[int, SkillAssessment] = {
            a.skillset_id: a
            for a in self.db.scalars(
                select(SkillAssessment).where(
                    SkillAssessment.user_id == user_id,
                    SkillAssessment.skillset_id.in_(skillset_ids),
                )
            ).all()
        }
        matched = sum(
            1 for req in requirements
            if (a := assessments.get(req.skillset_id)) is not None
            and (s := resolve_score(a.self_score, a.manager_score)[0]) is not None
            and s >= req.min_level
        )
        return matched, total

    # ── PRJ-01 Project CRUD + lifecycle ──────────────────────────────────────

    def list(
        self,
        actor: User,
        status: str | None,
        search: str | None,
        page: int,
        size: int,
    ) -> PageResponse:
        stmt = select(Project).where(Project.deleted_at.is_(None))

        # Scope
        if actor.role == UserRole.ADMIN:
            pass
        elif actor.role == UserRole.MANAGER:
            member_ids = list(
                self.db.scalars(
                    select(ProjectMember.project_id).where(
                        ProjectMember.user_id == actor.id,
                    )
                ).all()
            )
            stmt = stmt.where(
                or_(Project.created_by == actor.id, Project.id.in_(member_ids))
            )
        else:  # USER
            member_ids = list(
                self.db.scalars(
                    select(ProjectMember.project_id).where(
                        ProjectMember.user_id == actor.id,
                    )
                ).all()
            )
            stmt = stmt.where(Project.id.in_(member_ids))

        # Status filter — hide ARCHIVED unless explicitly requested
        if status:
            stmt = stmt.where(Project.status == status.upper())
        else:
            stmt = stmt.where(Project.status != ProjectStatus.ARCHIVED)

        # Search by name or customer
        if search and search.strip():
            like = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(Project.name.ilike(like), Project.customer.ilike(like))
            )

        stmt = stmt.order_by(Project.id.desc())

        all_rows = self.db.scalars(stmt).all()
        total = len(all_rows)
        start = (page - 1) * size
        rows = all_rows[start : start + size]

        return PageResponse(
            items=[self._to_project_response(p) for p in rows],
            page=page,
            size=size,
            total_elements=total,
            total_pages=max(1, (total + size - 1) // size),
        )

    def create(self, actor: User, body: CreateProjectRequest) -> ProjectDetailResponse:
        p = Project(
            name=body.name,
            customer=body.customer,
            description=body.description,
            start_date=body.start_date,
            end_date=body.end_date,
            status=ProjectStatus.PLANNING,   # always locked regardless of body
            created_by=actor.id,
        )
        self.db.add(p)
        self.db.flush()
        self._audit(actor_id=actor.id, action="PROJECT_CREATED", entity_id=p.id,
                    new_data={"name": p.name, "status": p.status})
        self.db.commit()
        self.db.refresh(p)
        return self._to_detail(p)

    def get(self, actor: User, project_id: int) -> ProjectDetailResponse:
        p = self._get_project(project_id)
        self._check_read(actor, p)
        return self._to_detail(p)

    def update(
        self, actor: User, project_id: int, body: UpdateProjectRequest
    ) -> ProjectDetailResponse:
        p = self._get_project(project_id)
        self._check_write(actor, p)
        old = {"name": p.name, "customer": p.customer}
        if body.name is not None:
            p.name = body.name
        if body.customer is not None:
            p.customer = body.customer
        if body.description is not None:
            p.description = body.description
        if body.start_date is not None:
            p.start_date = body.start_date
        if body.end_date is not None:
            p.end_date = body.end_date
        self._audit(actor_id=actor.id, action="PROJECT_UPDATED", entity_id=p.id,
                    old_data=old, new_data={"name": p.name, "customer": p.customer})
        self.db.commit()
        self.db.refresh(p)
        return self._to_detail(p)

    def transition_status(
        self, actor: User, project_id: int, body: StatusTransitionRequest
    ) -> ProjectDetailResponse:
        p = self._get_project(project_id)
        self._check_write(actor, p)
        old_status = p.status
        new_status = body.status.upper()

        allowed = set(_BASE_TRANSITIONS.get(old_status, set()))
        if actor.role == UserRole.ADMIN:
            allowed |= _ADMIN_EXTRA.get(old_status, set())

        if new_status not in allowed:
            raise ApiException(
                422,
                f"Transition from {old_status} to {new_status} is not allowed.",
                "INVALID_STATUS_TRANSITION",
            )

        p.status = new_status
        self._audit(actor_id=actor.id, action="PROJECT_STATUS_CHANGED", entity_id=p.id,
                    old_data={"status": old_status}, new_data={"status": new_status})
        self.db.commit()
        self.db.refresh(p)
        return self._to_detail(p)

    def delete(self, actor: User, project_id: int) -> None:
        p = self._get_project(project_id)
        old = {"name": p.name, "status": p.status}
        p.deleted_at = utcnow()
        self._audit(actor_id=actor.id, action="PROJECT_DELETED", entity_id=p.id,
                    old_data=old)
        self.db.commit()

    # ── PRJ-02 Skill Requirements ─────────────────────────────────────────────

    def list_requirements(self, actor: User, project_id: int) -> list[RequirementResponse]:
        p = self._get_project(project_id)
        self._check_read(actor, p)
        reqs = self.db.scalars(
            select(ProjectSkillRequirement).where(
                ProjectSkillRequirement.project_id == p.id,
            ).order_by(ProjectSkillRequirement.id)
        ).all()
        return [self._to_requirement_response(r) for r in reqs]

    def add_requirement(
        self, actor: User, project_id: int, body: AddRequirementRequest
    ) -> RequirementResponse:
        p = self._get_project(project_id)
        self._check_write(actor, p)
        self._check_writable_status(p, actor)

        dup = self.db.scalar(
            select(ProjectSkillRequirement).where(
                ProjectSkillRequirement.project_id == p.id,
                ProjectSkillRequirement.skillset_id == body.skillset_id,
            )
        )
        if dup is not None:
            raise ApiException(422,
                "Skillset already required by this project.", "DUPLICATE_REQUIREMENT")

        skill = self.db.get(Skillset, body.skillset_id)
        if skill is None or skill.deleted_at is not None:
            raise ApiException(404, "Skillset not found", "SKILLSET_NOT_FOUND")

        req = ProjectSkillRequirement(
            project_id=p.id, skillset_id=body.skillset_id, min_level=body.min_level,
        )
        self.db.add(req)
        self.db.flush()
        self._audit(actor_id=actor.id, action="PROJECT_REQUIREMENT_ADDED", entity_id=p.id,
                    new_data={"skillsetId": body.skillset_id, "minLevel": body.min_level})
        self.db.commit()
        self.db.refresh(req)
        return self._to_requirement_response(req)

    def update_requirement(
        self, actor: User, project_id: int, req_id: int, body: UpdateRequirementRequest
    ) -> RequirementResponse:
        p = self._get_project(project_id)
        self._check_write(actor, p)
        self._check_writable_status(p, actor)

        req = self.db.get(ProjectSkillRequirement, req_id)
        if req is None or req.project_id != p.id:
            raise ApiException(404, "Requirement not found", "REQUIREMENT_NOT_FOUND")

        old_level = req.min_level
        req.min_level = body.min_level
        self._audit(actor_id=actor.id, action="PROJECT_REQUIREMENT_UPDATED", entity_id=p.id,
                    old_data={"minLevel": old_level}, new_data={"minLevel": body.min_level})
        self.db.commit()
        self.db.refresh(req)
        return self._to_requirement_response(req)

    def delete_requirement(self, actor: User, project_id: int, req_id: int) -> None:
        p = self._get_project(project_id)
        self._check_write(actor, p)
        self._check_writable_status(p, actor)

        req = self.db.get(ProjectSkillRequirement, req_id)
        if req is None or req.project_id != p.id:
            raise ApiException(404, "Requirement not found", "REQUIREMENT_NOT_FOUND")

        self._audit(actor_id=actor.id, action="PROJECT_REQUIREMENT_REMOVED", entity_id=p.id,
                    old_data={"skillsetId": req.skillset_id, "minLevel": req.min_level})
        self.db.delete(req)
        self.db.commit()

    # ── PRJ-03 Members + Candidates ───────────────────────────────────────────

    def list_members(self, actor: User, project_id: int) -> ProjectMembersResponse:
        p = self._get_project(project_id)
        self._check_read(actor, p)
        all_pms = self.db.scalars(
            select(ProjectMember).where(
                ProjectMember.project_id == p.id,
            ).order_by(ProjectMember.join_date)
        ).all()
        return ProjectMembersResponse(
            current=[self._to_member_response(m) for m in all_pms if m.out_date is None],
            past=[self._to_member_response(m) for m in all_pms if m.out_date is not None],
        )

    def list_candidates(
        self, actor: User, project_id: int, search: str | None
    ) -> list[CandidateResponse]:
        p = self._get_project(project_id)
        self._check_write(actor, p)  # only managers/admins can see the candidate panel

        requirements = self.db.scalars(
            select(ProjectSkillRequirement).where(
                ProjectSkillRequirement.project_id == p.id,
            )
        ).all()

        current_member_ids: set[int] = set(
            self.db.scalars(
                select(ProjectMember.user_id).where(
                    ProjectMember.project_id == p.id,
                    ProjectMember.out_date.is_(None),
                )
            ).all()
        )

        user_stmt = select(User).where(
            User.deleted_at.is_(None), User.status == "ACTIVE"
        )
        if search and search.strip():
            like = f"%{search.strip()}%"
            user_stmt = user_stmt.where(
                or_(User.full_name.ilike(like), User.email.ilike(like))
            )
        candidates = []
        for u in self.db.scalars(user_stmt).all():
            if u.id in current_member_ids:
                continue  # already on this project
            matched, total = self._compute_match(u.id, list(requirements))
            # Current active allocations across all non-deleted projects
            active_allocs = self.db.scalars(
                select(ProjectMember).where(
                    ProjectMember.user_id == u.id,
                    ProjectMember.out_date.is_(None),
                )
            ).all()
            briefs: list[AllocationBrief] = []
            for alloc in active_allocs:
                proj = self.db.get(Project, alloc.project_id)
                if proj and proj.deleted_at is None:
                    briefs.append(AllocationBrief(
                        project_id=alloc.project_id,
                        project_name=proj.name,
                        project_role=alloc.project_role,
                    ))
            candidates.append(CandidateResponse(
                user_id=u.id,
                name=u.full_name,
                initials=initials(u.full_name),
                avatar_url=u.avatar_url,
                matched_count=matched,
                total_required=total,
                current_allocations=briefs,
            ))
        return candidates

    def add_member(
        self, actor: User, project_id: int, body: AddMemberRequest
    ) -> MemberResponse:
        p = self._get_project(project_id)
        self._check_write(actor, p)
        self._check_member_add_allowed(p)

        target = self.db.get(User, body.user_id)
        if target is None or target.deleted_at is not None:
            raise ApiException(404, "User not found", "USER_NOT_FOUND")

        pm = ProjectMember(
            project_id=p.id,
            user_id=body.user_id,
            project_role=body.project_role,
            join_date=body.join_date,
            ai_matched=False,
        )
        self.db.add(pm)
        self.db.flush()
        self._audit(actor_id=actor.id, action="PROJECT_MEMBER_ADDED", entity_id=p.id,
                    new_data={"userId": body.user_id, "projectRole": body.project_role})
        self.db.commit()
        self.db.refresh(pm)
        return self._to_member_response(pm)

    def update_member(
        self, actor: User, project_id: int, user_id: int, body: UpdateMemberRequest
    ) -> MemberResponse:
        p = self._get_project(project_id)
        self._check_write(actor, p)

        pm = self.db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == p.id,
                ProjectMember.user_id == user_id,
                ProjectMember.out_date.is_(None),
            )
        )
        if pm is None:
            raise ApiException(404, "Active member not found", "MEMBER_NOT_FOUND")

        old = {"projectRole": pm.project_role, "outDate": str(pm.out_date)}
        if body.project_role is not None:
            pm.project_role = body.project_role
        if body.out_date is not None:
            pm.out_date = body.out_date
        self._audit(actor_id=actor.id, action="PROJECT_MEMBER_UPDATED", entity_id=p.id,
                    old_data=old,
                    new_data={"projectRole": pm.project_role, "outDate": str(pm.out_date)})
        self.db.commit()
        self.db.refresh(pm)
        return self._to_member_response(pm)

    def remove_member(self, actor: User, project_id: int, user_id: int) -> None:
        p = self._get_project(project_id)
        self._check_write(actor, p)

        pm = self.db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == p.id,
                ProjectMember.user_id == user_id,
                ProjectMember.out_date.is_(None),
            )
        )
        if pm is None:
            raise ApiException(404, "Active member not found or already removed",
                               "MEMBER_NOT_FOUND")

        pm.out_date = date.today()
        self._audit(actor_id=actor.id, action="PROJECT_MEMBER_REMOVED", entity_id=p.id,
                    old_data={"userId": user_id},
                    new_data={"outDate": str(pm.out_date)})
        self.db.commit()

    # ── PRJ-04 My Projects ────────────────────────────────────────────────────

    def my_projects(self, actor: User) -> MyProjectsResponse:
        """Caller's own project allocations only — no other member info."""
        allocations = self.db.scalars(
            select(ProjectMember).where(
                ProjectMember.user_id == actor.id,
            ).order_by(ProjectMember.join_date.desc())
        ).all()
        current: list[MyProjectItem] = []
        past: list[MyProjectItem] = []
        for pm in allocations:
            p = self.db.get(Project, pm.project_id)
            if p is None or p.deleted_at is not None:
                continue
            item = MyProjectItem(
                id=p.id, code=project_code(p.id), name=p.name,
                customer=p.customer, status=p.status,
                project_role=pm.project_role,
                join_date=pm.join_date, out_date=pm.out_date,
            )
            (current if pm.out_date is None else past).append(item)
        return MyProjectsResponse(current=current, past=past)

    # ── PRJ-06 Coverage (rule-based, no AI) ───────────────────────────────────

    def coverage(self, actor: User, project_id: int) -> CoverageResponse:
        """Per-requirement GREEN/AMBER/RED buckets + upskill/bring-in suggestions.

        Deterministic rule-based computation — never calls any AI endpoint.
        Manager-score precedence via resolve_score.
        """
        p = self._get_project(project_id)
        self._check_read(actor, p)

        requirements = self.db.scalars(
            select(ProjectSkillRequirement).where(
                ProjectSkillRequirement.project_id == p.id,
            )
        ).all()

        current_member_rows = self.db.scalars(
            select(ProjectMember).where(
                ProjectMember.project_id == p.id,
                ProjectMember.out_date.is_(None),
            )
        ).all()
        current_member_ids: list[int] = [m.user_id for m in current_member_rows]
        total_members = len(current_member_ids)

        # Preload all assessments for current members (one round-trip)
        user_assessments: dict[int, dict[int, SkillAssessment]] = {}
        if current_member_ids:
            for a in self.db.scalars(
                select(SkillAssessment).where(
                    SkillAssessment.user_id.in_(current_member_ids),
                )
            ).all():
                user_assessments.setdefault(a.user_id, {})[a.skillset_id] = a

        summary_counts = {"total": 0, "green": 0, "amber": 0, "red": 0}
        result_reqs: list[RequirementCoverage] = []

        for req in requirements:
            summary_counts["total"] += 1
            skill = self.db.get(Skillset, req.skillset_id)
            skill_name = skill.name if skill else f"#{req.skillset_id}"

            met_count = 0
            upskill: list[UpskillCandidate] = []

            for uid in current_member_ids:
                a = user_assessments.get(uid, {}).get(req.skillset_id)
                if a is None:
                    continue
                score, source = resolve_score(a.self_score, a.manager_score)
                if score is not None:
                    if score >= req.min_level:
                        met_count += 1
                    else:
                        u = self.db.get(User, uid)
                        upskill.append(UpskillCandidate(
                            user_id=uid,
                            name=u.full_name if u else f"#{uid}",
                            current_score=score,
                            score_source=source,
                        ))

            # Bucket by percentage coverage
            pct = (met_count / total_members) if total_members > 0 else 0.0
            if pct >= 1.0:
                bucket = "GREEN"
                summary_counts["green"] += 1
            elif pct >= 0.5:
                bucket = "AMBER"
                summary_counts["amber"] += 1
            else:
                bucket = "RED"
                summary_counts["red"] += 1

            # Bring-in: non-members who already meet this requirement
            bring_in_stmt = select(SkillAssessment).where(
                SkillAssessment.skillset_id == req.skillset_id,
            )
            if current_member_ids:
                bring_in_stmt = bring_in_stmt.where(
                    ~SkillAssessment.user_id.in_(current_member_ids),
                )
            bring_in: list[BringInCandidate] = []
            for a in self.db.scalars(bring_in_stmt).all():
                score, source = resolve_score(a.self_score, a.manager_score)
                if score is None or score < req.min_level:
                    continue
                u = self.db.get(User, a.user_id)
                if u and u.deleted_at is None and u.status == "ACTIVE":
                    bring_in.append(BringInCandidate(
                        user_id=a.user_id,
                        name=u.full_name,
                        current_score=score,
                        score_source=source,
                    ))

            result_reqs.append(RequirementCoverage(
                id=req.id,
                skillset_id=req.skillset_id,
                skill=skill_name,
                min_level=req.min_level,
                met_count=met_count,
                total_members=total_members,
                status=bucket,
                upskill_candidates=upskill,
                bring_in_candidates=bring_in,
            ))

        return CoverageResponse(
            project_id=p.id,
            requirements=result_reqs,
            summary=CoverageSummary(**summary_counts),
        )
