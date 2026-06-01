"""CFG core business logic (CFG-01..04). ADMIN-only; routers stay thin.

- Positions (CFG-03): CRUD; required_skills stored as JSON [{skillsetId, minLevel}].
- Rating scale (CFG-04): bulk replace the 5 level labels/descriptions — display only,
  NEVER touches skill_assessments scores.
- Roles (CFG-01): the three fixed roles + their permissions (read-only, informational).
- Permission matrix (CFG-02): per-(role, feature) toggles; uniqueness enforced here so
  the scope layer (core.permissions.has_permission) reads a single row per pair.
Every write is audited.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.core.exceptions import ApiException
from app.core.permissions import KNOWN_FEATURES
from app.models.audit_log import AuditLog
from app.models.permission_config import PermissionConfig
from app.models.position import Position
from app.models.rating_scale import RatingScale
from app.schemas.request.config import (
    PermissionUpdateRequest,
    PositionRequest,
    RatingScaleUpdateRequest,
)
from app.schemas.response.config import (
    PermissionMatrixResponse,
    PositionResponse,
    RatingScaleResponse,
    RequiredSkillResponse,
    RoleResponse,
)

# Fixed role descriptors (CFG-01 — read-only).
ROLE_DESCRIPTORS = [
    RoleResponse(role="ADMIN", who="System administrator",
                 description="Full access — all data, all config, all teams.",
                 permissions=["all"]),
    RoleResponse(role="MANAGER", who="Team lead",
                 description="Own team only (cross-team read if granted by an admin).",
                 permissions=["own_team", "review_assessments", "manage_team"]),
    RoleResponse(role="USER", who="Employee",
                 description="Self only — own profile, assessments, assigned docs, projects.",
                 permissions=["self_only"]),
]

# Roles that can be toggled in the matrix (ADMIN is always-on, never stored).
TOGGLEABLE_ROLES = (UserRole.MANAGER.value, UserRole.USER.value)


def _position_code(position_id: int) -> str:
    return f"POS-{position_id:03d}"


class ConfigService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_type, entity_id=None, old_data=None, new_data=None):
        self.db.add(
            AuditLog(actor_id=actor_id, action=action, entity_type=entity_type,
                     entity_id=entity_id, old_data=old_data, new_data=new_data)
        )

    # --- CFG-03 positions ---
    @staticmethod
    def _to_position_response(pos: Position) -> PositionResponse:
        skills = pos.required_skills or []
        return PositionResponse(
            id=pos.id,
            code=_position_code(pos.id),
            title=pos.name,
            required_skills=[
                RequiredSkillResponse(skillset_id=s.get("skillsetId"), min_level=s.get("minLevel"))
                for s in skills
            ],
            skill_count=len(skills),
        )

    def list_positions(self) -> list[PositionResponse]:
        rows = self.db.scalars(select(Position).order_by(Position.name)).all()
        return [self._to_position_response(p) for p in rows]

    def get_position(self, position_id: int) -> PositionResponse:
        pos = self.db.get(Position, position_id)
        if pos is None:
            raise ApiException(404, "Position not found", "POSITION_NOT_FOUND")
        return self._to_position_response(pos)

    @staticmethod
    def _required_skills_json(body: PositionRequest) -> list[dict]:
        # Validate leniently — skillset ids may not exist yet (CFG runs before taxonomy).
        return [{"skillsetId": s.skillset_id, "minLevel": s.min_level} for s in body.required_skills]

    def create_position(self, actor_id: int, body: PositionRequest) -> PositionResponse:
        pos = Position(name=body.title, required_skills=self._required_skills_json(body))
        self.db.add(pos)
        self.db.flush()
        self._audit(actor_id=actor_id, action="POSITION_CREATED", entity_type="position",
                    entity_id=pos.id, new_data={"title": pos.name})
        self.db.commit()
        self.db.refresh(pos)
        return self._to_position_response(pos)

    def update_position(self, actor_id: int, position_id: int, body: PositionRequest) -> PositionResponse:
        pos = self.db.get(Position, position_id)
        if pos is None:
            raise ApiException(404, "Position not found", "POSITION_NOT_FOUND")
        old = {"title": pos.name, "requiredSkills": pos.required_skills}
        pos.name = body.title
        pos.required_skills = self._required_skills_json(body)
        self._audit(actor_id=actor_id, action="POSITION_UPDATED", entity_type="position",
                    entity_id=pos.id, old_data=old, new_data={"title": pos.name})
        self.db.commit()
        self.db.refresh(pos)
        return self._to_position_response(pos)

    def delete_position(self, actor_id: int, position_id: int) -> None:
        pos = self.db.get(Position, position_id)
        if pos is None:
            raise ApiException(404, "Position not found", "POSITION_NOT_FOUND")
        self._audit(actor_id=actor_id, action="POSITION_DELETED", entity_type="position",
                    entity_id=pos.id, old_data={"title": pos.name})
        self.db.delete(pos)  # positions has no soft-delete column (HLD §8)
        self.db.commit()

    # --- CFG-04 rating scale ---
    def list_rating_scale(self) -> list[RatingScaleResponse]:
        rows = self.db.scalars(select(RatingScale).order_by(RatingScale.level)).all()
        return [RatingScaleResponse(level=r.level, label=r.label, description=r.description) for r in rows]

    def update_rating_scale(self, actor_id: int, body: RatingScaleUpdateRequest) -> list[RatingScaleResponse]:
        # Replace labels/descriptions in place by level. Editing labels is display-only and
        # NEVER alters skill_assessments — we touch only the rating_scale rows.
        existing = {r.level: r for r in self.db.scalars(select(RatingScale)).all()}
        for item in body.levels:
            row = existing.get(item.level)
            if row is None:
                row = RatingScale(level=item.level, label=item.label, description=item.description)
                self.db.add(row)
            else:
                row.label = item.label
                row.description = item.description
        self._audit(actor_id=actor_id, action="RATING_SCALE_UPDATED", entity_type="rating_scale",
                    new_data={"levels": [i.level for i in body.levels]})
        self.db.commit()
        return self.list_rating_scale()

    # --- CFG-01 roles ---
    @staticmethod
    def list_roles() -> list[RoleResponse]:
        return list(ROLE_DESCRIPTORS)

    # --- CFG-02 permission matrix ---
    def get_permission_matrix(self) -> list[PermissionMatrixResponse]:
        rows = self.db.scalars(select(PermissionConfig)).all()
        flags: dict[str, dict[str, bool]] = {}
        for r in rows:
            flags.setdefault(r.feature, {})[r.role] = r.enabled
        # Include known features even if not yet stored.
        features = sorted(set(flags) | set(KNOWN_FEATURES))
        return [
            PermissionMatrixResponse(
                feature=f,
                user=flags.get(f, {}).get(UserRole.USER.value, False),
                manager=flags.get(f, {}).get(UserRole.MANAGER.value, False),
                admin=True,  # ADMIN always has every feature
            )
            for f in features
        ]

    def update_permissions(self, actor_id: int, body: PermissionUpdateRequest) -> list[PermissionMatrixResponse]:
        for item in body.items:
            role = item.role.upper()
            if role == UserRole.ADMIN.value:
                # ADMIN is always-on; never stored as a toggle.
                continue
            if role not in TOGGLEABLE_ROLES:
                raise ApiException(422, f"Cannot toggle role {item.role}", "INVALID_ROLE")
            # Uniqueness (role, feature) enforced here: update in place or insert one row.
            row = self.db.scalar(
                select(PermissionConfig).where(
                    PermissionConfig.role == role, PermissionConfig.feature == item.feature
                )
            )
            if row is None:
                self.db.add(PermissionConfig(role=role, feature=item.feature, enabled=item.enabled))
            else:
                row.enabled = item.enabled
        self._audit(actor_id=actor_id, action="PERMISSIONS_UPDATED", entity_type="permission_config",
                    new_data={"items": [{"role": i.role, "feature": i.feature, "enabled": i.enabled} for i in body.items]})
        self.db.commit()
        return self.get_permission_matrix()
