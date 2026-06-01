"""Skills taxonomy router (SKL-01..04).

Reads (`GET`) are open to any authenticated user — everyone needs the tree to self-assess.
Writes (POST/PATCH/DELETE) and import/export are ADMIN only. The tree is at /tree with a
/taxonomy alias (API_CONTRACT.md §3).
"""
from fastapi import APIRouter, Depends, File, Response, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.schemas.common import ApiResponse
from app.schemas.request.skill import (
    CareerRequest,
    CareerUpdateRequest,
    DepartmentRequest,
    DepartmentUpdateRequest,
    SkillsetRequest,
    SkillsetUpdateRequest,
)
from app.schemas.response.skill import (
    CareerResponse,
    DepartmentResponse,
    ImportSummaryResponse,
    SkillsetResponse,
)
from app.services.skill_service import SkillService

router = APIRouter(tags=["skills"])
admin = require_roles("ADMIN")
XLSX_MEDIA = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


# ── tree (read) ───────────────────────────────────────────────────────────────
@router.get("/tree", response_model=ApiResponse[list[CareerResponse]])
def get_tree(_: object = Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).tree())


@router.get("/taxonomy", response_model=ApiResponse[list[CareerResponse]])
def get_taxonomy(_: object = Depends(get_current_user), db: Session = Depends(get_db)):
    # Alias of /tree (API_CONTRACT.md §3).
    return ApiResponse.ok(SkillService(db).tree())


# ── SKL-04 import / export / template (ADMIN) ────────────────────────────────
@router.get("/template")
def download_template(_: object = Depends(admin)):
    return Response(
        content=SkillService.template_xlsx(),
        media_type=XLSX_MEDIA,
        headers={"Content-Disposition": "attachment; filename=skillsets-template.xlsx"},
    )


@router.get("/export")
def export_taxonomy(_: object = Depends(admin), db: Session = Depends(get_db)):
    return Response(
        content=SkillService(db).export_xlsx(),
        media_type=XLSX_MEDIA,
        headers={"Content-Disposition": "attachment; filename=skillsets-export.xlsx"},
    )


@router.post("/import", response_model=ApiResponse[ImportSummaryResponse])
async def import_taxonomy(
    file: UploadFile = File(...), current=Depends(admin), db: Session = Depends(get_db)
):
    data = await file.read()
    summary = SkillService(db).import_xlsx(current.id, data, file.filename or "")
    return ApiResponse.ok(summary, "Import complete")


# ── SKL-01 careers ────────────────────────────────────────────────────────────
@router.get("/careers", response_model=ApiResponse[list[CareerResponse]])
def list_careers(_: object = Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).list_careers())


@router.post("/careers", status_code=201, response_model=ApiResponse[CareerResponse])
def create_career(body: CareerRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).create_career(current.id, body), "Career created")


@router.patch("/careers/{career_id}", response_model=ApiResponse[CareerResponse])
def update_career(career_id: int, body: CareerUpdateRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).update_career(current.id, career_id, body), "Career updated")


@router.delete("/careers/{career_id}", response_model=ApiResponse)
def delete_career(career_id: int, current=Depends(admin), db: Session = Depends(get_db)):
    SkillService(db).delete_career(current.id, career_id)
    return ApiResponse.ok(None, "Career deleted")


# ── SKL-02 departments ────────────────────────────────────────────────────────
@router.get("/departments", response_model=ApiResponse[list[DepartmentResponse]])
def list_departments(career_id: int | None = None, _: object = Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).list_departments(career_id))


@router.post("/departments", status_code=201, response_model=ApiResponse[DepartmentResponse])
def create_department(body: DepartmentRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).create_department(current.id, body), "Department created")


@router.patch("/departments/{dept_id}", response_model=ApiResponse[DepartmentResponse])
def update_department(dept_id: int, body: DepartmentUpdateRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).update_department(current.id, dept_id, body), "Department updated")


@router.delete("/departments/{dept_id}", response_model=ApiResponse)
def delete_department(dept_id: int, current=Depends(admin), db: Session = Depends(get_db)):
    SkillService(db).delete_department(current.id, dept_id)
    return ApiResponse.ok(None, "Department deleted")


# ── SKL-03 skillsets ──────────────────────────────────────────────────────────
@router.get("/skillsets", response_model=ApiResponse[list[SkillsetResponse]])
def list_skillsets(department_id: int | None = None, _: object = Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).list_skillsets(department_id))


@router.post("/skillsets", status_code=201, response_model=ApiResponse[SkillsetResponse])
def create_skillset(body: SkillsetRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).create_skillset(current.id, body), "Skillset created")


@router.patch("/skillsets/{skillset_id}", response_model=ApiResponse[SkillsetResponse])
def update_skillset(skillset_id: int, body: SkillsetUpdateRequest, current=Depends(admin), db: Session = Depends(get_db)):
    return ApiResponse.ok(SkillService(db).update_skillset(current.id, skillset_id, body), "Skillset updated")


@router.delete("/skillsets/{skillset_id}", response_model=ApiResponse)
def delete_skillset(skillset_id: int, current=Depends(admin), db: Session = Depends(get_db)):
    SkillService(db).delete_skillset(current.id, skillset_id)
    return ApiResponse.ok(None, "Skillset deleted")
