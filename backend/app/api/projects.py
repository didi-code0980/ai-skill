"""Projects router (PRJ-01..06). Thin controllers — all logic in ProjectService.

Route ordering matters: static paths (/me, /{id}/requirements, etc.) are declared
before parameterised path segments so FastAPI matches them in the right order.
Tag: "projects".
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.schemas.common import ApiResponse, PageResponse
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
    CandidateResponse,
    CoverageResponse,
    MemberResponse,
    MyProjectsResponse,
    ProjectDetailResponse,
    ProjectMembersResponse,
    ProjectResponse,
    RequirementResponse,
)
from app.services.project_service import ProjectService

router = APIRouter(tags=["projects"])


# ── PRJ-04 /me — MUST come before /{project_id} to avoid route shadowing ─────

@router.get("/me", response_model=ApiResponse[MyProjectsResponse])
def my_projects(
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Caller's own project allocations (current + past). No other member data exposed."""
    return ApiResponse.ok(ProjectService(db).my_projects(current))


# ── PRJ-01 Project CRUD + lifecycle ──────────────────────────────────────────

@router.get("", response_model=ApiResponse[PageResponse[ProjectResponse]])
def list_projects(
    status: str | None = None,
    search: str | None = None,
    page: int = 1,
    size: int = 20,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List projects with scope filtering and optional status/search filters.
    ARCHIVED hidden unless ?status=ARCHIVED is explicitly set."""
    return ApiResponse.ok(ProjectService(db).list(current, status, search, page, size))


@router.post("", status_code=201, response_model=ApiResponse[ProjectDetailResponse])
def create_project(
    body: CreateProjectRequest,
    current=Depends(require_roles("MANAGER", "ADMIN")),
    db: Session = Depends(get_db),
):
    """Create a project. Status is always locked to PLANNING regardless of input."""
    return ApiResponse.ok(ProjectService(db).create(current, body), "Project created")


@router.get("/{project_id}", response_model=ApiResponse[ProjectDetailResponse])
def get_project(
    project_id: int,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Project detail with requirements + current allocations. Scope-aware."""
    return ApiResponse.ok(ProjectService(db).get(current, project_id))


@router.patch("/{project_id}", response_model=ApiResponse[ProjectDetailResponse])
def update_project(
    project_id: int,
    body: UpdateProjectRequest,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Edit project basics (name/customer/dates/description). Status not changed here."""
    return ApiResponse.ok(ProjectService(db).update(current, project_id, body))


@router.post("/{project_id}/status", response_model=ApiResponse[ProjectDetailResponse])
def transition_status(
    project_id: int,
    body: StatusTransitionRequest,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lifecycle transition. Enforced: PLANNING→ACTIVE→CLOSED→ARCHIVED;
    CLOSED→ACTIVE (reopen); ARCHIVED→CLOSED (ADMIN only). Any other → 422."""
    return ApiResponse.ok(ProjectService(db).transition_status(current, project_id, body))


@router.delete("/{project_id}", response_model=ApiResponse[None])
def delete_project(
    project_id: int,
    current=Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
):
    """ADMIN-only soft-delete (deleted_at). History preserved."""
    ProjectService(db).delete(current, project_id)
    return ApiResponse.ok(None, "Project deleted")


# ── PRJ-02 Skill Requirements ─────────────────────────────────────────────────

@router.get(
    "/{project_id}/requirements",
    response_model=ApiResponse[list[RequirementResponse]],
)
def list_requirements(
    project_id: int,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApiResponse.ok(ProjectService(db).list_requirements(current, project_id))


@router.post(
    "/{project_id}/requirements",
    status_code=201,
    response_model=ApiResponse[RequirementResponse],
)
def add_requirement(
    project_id: int,
    body: AddRequirementRequest,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a skill requirement. Duplicate skillset → 422. CLOSED/ARCHIVED → 422 (ADMIN override)."""
    return ApiResponse.ok(
        ProjectService(db).add_requirement(current, project_id, body), "Requirement added"
    )


@router.patch(
    "/{project_id}/requirements/{req_id}",
    response_model=ApiResponse[RequirementResponse],
)
def update_requirement(
    project_id: int,
    req_id: int,
    body: UpdateRequirementRequest,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ApiResponse.ok(
        ProjectService(db).update_requirement(current, project_id, req_id, body)
    )


@router.delete("/{project_id}/requirements/{req_id}", response_model=ApiResponse[None])
def delete_requirement(
    project_id: int,
    req_id: int,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ProjectService(db).delete_requirement(current, project_id, req_id)
    return ApiResponse.ok(None, "Requirement removed")


# ── PRJ-03 Members + Candidates ───────────────────────────────────────────────

@router.get(
    "/{project_id}/members",
    response_model=ApiResponse[ProjectMembersResponse],
)
def list_members(
    project_id: int,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Current members (out_date null) + past members — no contact info exposed."""
    return ApiResponse.ok(ProjectService(db).list_members(current, project_id))


@router.get(
    "/{project_id}/candidates",
    response_model=ApiResponse[list[CandidateResponse]],
)
def list_candidates(
    project_id: int,
    search: str | None = None,
    current=Depends(require_roles("MANAGER", "ADMIN")),
    db: Session = Depends(get_db),
):
    """Searchable user list with rule-based skill-match badge (N/M met) per candidate."""
    return ApiResponse.ok(ProjectService(db).list_candidates(current, project_id, search))


@router.post(
    "/{project_id}/members",
    status_code=201,
    response_model=ApiResponse[MemberResponse],
)
def add_member(
    project_id: int,
    body: AddMemberRequest,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Allocate a user to the project. Blocked on CLOSED/ARCHIVED → 422."""
    return ApiResponse.ok(
        ProjectService(db).add_member(current, project_id, body), "Member added"
    )


@router.patch(
    "/{project_id}/members/{user_id}",
    response_model=ApiResponse[MemberResponse],
)
def update_member(
    project_id: int,
    user_id: int,
    body: UpdateMemberRequest,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Edit projectRole or out_date inline."""
    return ApiResponse.ok(ProjectService(db).update_member(current, project_id, user_id, body))


@router.delete("/{project_id}/members/{user_id}", response_model=ApiResponse[None])
def remove_member(
    project_id: int,
    user_id: int,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Soft-remove: sets out_date=today. History preserved."""
    ProjectService(db).remove_member(current, project_id, user_id)
    return ApiResponse.ok(None, "Member removed")


# ── PRJ-06 Coverage dashboard ─────────────────────────────────────────────────

@router.get("/{project_id}/coverage", response_model=ApiResponse[CoverageResponse])
def coverage(
    project_id: int,
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Rule-based skill-gap dashboard. GREEN ≥100% / AMBER 50–99% / RED <50%.
    Includes upskill and bring-in suggestions. Deterministic — no AI call."""
    return ApiResponse.ok(ProjectService(db).coverage(current, project_id))
