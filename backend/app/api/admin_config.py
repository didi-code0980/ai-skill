"""Admin config router (CFG-01..04) — ADMIN only. Thin controllers.

Canonical paths follow API_CONTRACT.md §11 under /api/admin/config/*. The feature brief's
shorter paths (/api/admin/positions, /rating-scale, /roles, /permissions) are mounted as
aliases in main.py against this same router via a second include.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.config import (
    PermissionUpdateRequest,
    PositionRequest,
    RatingScaleUpdateRequest,
)
from app.schemas.response.config import (
    PermissionMatrixResponse,
    PositionResponse,
    RatingScaleResponse,
    RoleResponse,
)
from app.services.config_service import ConfigService

# Whole router is ADMIN-only.
router = APIRouter(tags=["config"], dependencies=[Depends(require_roles("ADMIN"))])
admin = require_roles("ADMIN")


# --- CFG-03 positions ---
@router.get("/positions", response_model=ApiResponse[list[PositionResponse]])
def list_positions(db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).list_positions())


@router.post("/positions", status_code=201, response_model=ApiResponse[PositionResponse])
def create_position(body: PositionRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).create_position(current.id, body), "Position created")


@router.get("/positions/{position_id}", response_model=ApiResponse[PositionResponse])
def get_position(position_id: int, db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).get_position(position_id))


@router.put("/positions/{position_id}", response_model=ApiResponse[PositionResponse])
def update_position(position_id: int, body: PositionRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).update_position(current.id, position_id, body), "Position updated")


@router.patch("/positions/{position_id}", response_model=ApiResponse[PositionResponse])
def patch_position(position_id: int, body: PositionRequest, current=Depends(admin), db: Session = Depends(get_db)):
    # PATCH alias of PUT (the brief uses PATCH; the contract uses PUT/POST).
    return ApiResponse.ok(ConfigService(db).update_position(current.id, position_id, body), "Position updated")


@router.delete("/positions/{position_id}", response_model=ApiResponse)
def delete_position(position_id: int, current=Depends(admin), db: Session = Depends(get_db)):
    ConfigService(db).delete_position(current.id, position_id)
    return ApiResponse.ok(None, "Position deleted")


# --- CFG-04 rating scale ---
@router.get("/rating-scale", response_model=ApiResponse[list[RatingScaleResponse]])
def get_rating_scale(db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).list_rating_scale())


@router.put("/rating-scale", response_model=ApiResponse[list[RatingScaleResponse]])
def put_rating_scale(body: RatingScaleUpdateRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).update_rating_scale(current.id, body), "Rating scale updated")


@router.patch("/rating-scale", response_model=ApiResponse[list[RatingScaleResponse]])
def patch_rating_scale(body: RatingScaleUpdateRequest, current=Depends(admin), db: Session = Depends(get_db)):
    # PATCH alias of PUT (the brief uses PATCH).
    return ApiResponse.ok(ConfigService(db).update_rating_scale(current.id, body), "Rating scale updated")


# --- CFG-01 roles (read-only) ---
@router.get("/roles", response_model=ApiResponse[list[RoleResponse]])
def list_roles(db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).list_roles())


# --- CFG-02 permission matrix ---
@router.get("/permissions", response_model=ApiResponse[list[PermissionMatrixResponse]])
def get_permissions(db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).get_permission_matrix())


@router.put("/permissions", response_model=ApiResponse[list[PermissionMatrixResponse]])
def put_permissions(body: PermissionUpdateRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(ConfigService(db).update_permissions(current.id, body), "Permissions updated")
