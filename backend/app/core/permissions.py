"""Effective permission toggles (CFG-02) read by the scope layer.

`permission_config` rows are per-(role, feature) flags an admin can flip at runtime
(e.g. MANAGER cross_team_read). The scope layer calls `has_permission(...)` so a toggle
takes effect immediately on the next request. ADMIN implicitly has every feature.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.models.permission_config import PermissionConfig

# Known feature flags (informational; the table is the source of truth).
FEATURE_CROSS_TEAM_READ = "cross_team_read"
FEATURE_EXPORT_TEAM_DATA = "export_team_data"
FEATURE_VIEW_TEAM_MATRIX = "view_team_matrix"

KNOWN_FEATURES = (
    FEATURE_CROSS_TEAM_READ,
    FEATURE_EXPORT_TEAM_DATA,
    FEATURE_VIEW_TEAM_MATRIX,
)


def has_permission(db: Session, role: str, feature: str) -> bool:
    """True if the given role has the feature enabled. ADMIN is always allowed."""
    if role == UserRole.ADMIN:
        return True
    row = db.scalar(
        select(PermissionConfig).where(
            PermissionConfig.role == role, PermissionConfig.feature == feature
        )
    )
    return bool(row and row.enabled)
