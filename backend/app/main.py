"""FastAPI application entry point.

Serves the API + OpenAPI docs (/docs, /redoc, /openapi.json) with a JWT bearer
security scheme so /docs has an "Authorize" button. Routers are tagged by feature
group; only `health` exists at bootstrap — later steps add auth, users, skills, etc.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from app.api import (
    admin_config,
    admin_users,
    assessments,
    assignments,
    auth,
    documents,
    goals,
    health,
    profile,
    projects,
    skills,
    teams,
    users,
)
from app.core.config import settings
from app.core.exceptions import register_exception_handlers

DESCRIPTION = """
Skill Matrix API — manages skill taxonomy, assessments, teams, projects, learning
and AI-assisted resource matching.

**Auth:** most routes require `Authorization: Bearer <access_token>`. Click **Authorize**
and paste an access token obtained from `/api/auth/login` (added in a later step).

**Conventions:** every response uses the `ApiResponse {success, message, data}` wrapper
(lists use `PageResponse`); the wire format is camelCase; IDs are integers.
"""

OPENAPI_TAGS = [
    {"name": "health", "description": "Liveness / DB connectivity."},
    {"name": "auth", "description": "Login, refresh, password reset (later step)."},
    {"name": "users", "description": "User management (later step)."},
    {"name": "skills", "description": "Career / department / skillset taxonomy (later step)."},
    {"name": "teams", "description": "Team management (later step)."},
    {"name": "projects", "description": "Project CRUD, lifecycle, requirements, members, candidates, skill-gap coverage (PRJ-01..06)."},
    {"name": "documents", "description": "Document library & assignments (later step)."},
    {"name": "dashboard", "description": "Personal & team dashboards (later step)."},
    {"name": "config", "description": "Admin config: SMTP, templates, permissions (later step)."},
    {"name": "ai", "description": "AI-assisted features (later step)."},
    {"name": "notifications", "description": "In-app notifications (later step)."},
]

app = FastAPI(
    title="Skill Matrix API",
    version="1.0.0",
    description=DESCRIPTION,
    openapi_tags=OPENAPI_TAGS,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api/auth")
# Canonical profile path is /api/users/me (API_CONTRACT.md §2; the FE service calls
# /users/me*). Full /api/users CRUD lands in a later step.
app.include_router(profile.router, prefix="/api/users")
# Deprecated alias: /api/profile/me — kept temporarily for back-compat; prefer /api/users/me.
app.include_router(profile.router, prefix="/api/profile")
# USM — user management (ADMIN). Full CRUD + lock/unlock/delete + activity.
app.include_router(users.router, prefix="/api/users")
# Contract status endpoint: PATCH /api/admin/users/{id}/status.
app.include_router(admin_users.router, prefix="/api/admin/users")
# CFG core (ADMIN): positions, rating-scale, roles, permission matrix.
# Canonical paths per API_CONTRACT.md §11 under /api/admin/config/*.
app.include_router(admin_config.router, prefix="/api/admin/config")
# Brief alias: the feature spec uses the shorter /api/admin/* paths for the same handlers.
app.include_router(admin_config.router, prefix="/api/admin")
# SKL — skill taxonomy (career/department/skillset CRUD + tree + xlsx import/export).
app.include_router(skills.router, prefix="/api/skills")
# TEM — team management (CRUD + members + notes + activity).
app.include_router(teams.router, prefix="/api/teams")
# SKL assessments & goals (self-assess, manager review, matrix, history, export, goals).
app.include_router(assessments.router, prefix="/api/assessments")
app.include_router(goals.router, prefix="/api/goals")
# DOC — upskill documents (library CRUD) + assignments (assign/fan-out/status/progress/remind).
app.include_router(documents.router, prefix="/api/documents")
app.include_router(assignments.router, prefix="/api/assignments")
# PRJ — Project Management (PRJ-01..06): CRUD, lifecycle, requirements, members, coverage.
app.include_router(projects.router, prefix="/api/projects")
# Later steps add: dashboard, ai, ...


def _custom_openapi() -> dict:
    """Inject a JWT bearer scheme so /docs shows the Authorize button even before
    any protected route exists (routes added in later steps reuse this scheme)."""
    if app.openapi_schema:
        return app.openapi_schema
    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
        tags=OPENAPI_TAGS,
    )
    schema.setdefault("components", {}).setdefault("securitySchemes", {})["BearerAuth"] = {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT",
    }
    app.openapi_schema = schema
    return schema


app.openapi = _custom_openapi
