"""SKL taxonomy business logic (SKL-01..04). Routers stay thin.

Rules (SKL spec + HLD):
- Admin-only writes; reads open to any authenticated user (everyone needs the tree).
- Soft-delete (deleted_at); BLOCK deleting a career with departments or a department
  with skillsets (422). Status is derived from deleted_at (no status column).
- Name unique within parent (case-insensitive), enforced here.
- Skillsets require EXACTLY 5 level descriptions (stored as a {"1".."5"} JSON dict).
- Import upserts by (career, department, skillset) case-insensitively, auto-creating
  missing parents; re-importing the same file updates rather than duplicates.
Every write is audited.
"""
import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import ApiException
from app.models.audit_log import AuditLog
from app.models.career import Career
from app.models.department import Department
from app.models.skillset import Skillset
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
    ImportRowError,
    ImportSummaryResponse,
    SkillsetResponse,
)
from app.utils import taxonomy_xlsx
from app.utils.time import utcnow

logger = logging.getLogger("app.skills")

LEVEL_COUNT = 5


def _levels_to_dict(levels: list[str]) -> dict:
    return {str(i + 1): levels[i] for i in range(LEVEL_COUNT)}


def _levels_to_list(stored: dict | None) -> list[str]:
    stored = stored or {}
    return [stored.get(str(i + 1), "") for i in range(LEVEL_COUNT)]


def _status(entity) -> str:
    return "DELETED" if entity.deleted_at is not None else "ACTIVE"


class SkillService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_type, entity_id=None, old_data=None, new_data=None):
        self.db.add(
            AuditLog(actor_id=actor_id, action=action, entity_type=entity_type,
                     entity_id=entity_id, old_data=old_data, new_data=new_data)
        )

    # ── response builders ─────────────────────────────────────────────────────
    @staticmethod
    def _career_resp(c: Career, departments=None) -> CareerResponse:
        return CareerResponse(id=c.id, code=f"C{c.id}", name=c.name, description=c.description,
                              status=_status(c), departments=departments or [])

    @staticmethod
    def _dept_resp(d: Department, skillsets=None) -> DepartmentResponse:
        return DepartmentResponse(id=d.id, code=f"D{d.id}", name=d.name, description=d.description,
                                  career_id=d.career_id, status=_status(d), skillsets=skillsets or [])

    @staticmethod
    def _skillset_resp(s: Skillset) -> SkillsetResponse:
        return SkillsetResponse(id=s.id, code=f"S{s.id}", name=s.name, description=s.description,
                                department_id=s.department_id,
                                level_descriptions=_levels_to_list(s.level_descriptions),
                                status=_status(s))

    # ── uniqueness helpers (case-insensitive, alive rows only) ────────────────
    def _career_name_taken(self, name: str, exclude_id: int | None = None) -> bool:
        stmt = select(Career).where(
            func.lower(Career.name) == name.strip().lower(), Career.deleted_at.is_(None)
        )
        if exclude_id:
            stmt = stmt.where(Career.id != exclude_id)
        return self.db.scalar(stmt) is not None

    def _dept_name_taken(self, name: str, career_id: int, exclude_id: int | None = None) -> bool:
        stmt = select(Department).where(
            func.lower(Department.name) == name.strip().lower(),
            Department.career_id == career_id, Department.deleted_at.is_(None),
        )
        if exclude_id:
            stmt = stmt.where(Department.id != exclude_id)
        return self.db.scalar(stmt) is not None

    def _skillset_name_taken(self, name: str, dept_id: int, exclude_id: int | None = None) -> bool:
        stmt = select(Skillset).where(
            func.lower(Skillset.name) == name.strip().lower(),
            Skillset.department_id == dept_id, Skillset.deleted_at.is_(None),
        )
        if exclude_id:
            stmt = stmt.where(Skillset.id != exclude_id)
        return self.db.scalar(stmt) is not None

    # ── SKL-01 careers ────────────────────────────────────────────────────────
    def list_careers(self) -> list[CareerResponse]:
        rows = self.db.scalars(
            select(Career).where(Career.deleted_at.is_(None)).order_by(Career.name)
        ).all()
        return [self._career_resp(c) for c in rows]

    def create_career(self, actor_id: int, body: CareerRequest) -> CareerResponse:
        if self._career_name_taken(body.name):
            raise ApiException(409, "A career with this name already exists.", "DUPLICATE_NAME")
        c = Career(name=body.name.strip(), description=body.description)
        self.db.add(c)
        self.db.flush()
        self._audit(actor_id=actor_id, action="CAREER_CREATED", entity_type="career",
                    entity_id=c.id, new_data={"name": c.name})
        self.db.commit()
        self.db.refresh(c)
        return self._career_resp(c)

    def _get_career(self, career_id: int) -> Career:
        c = self.db.get(Career, career_id)
        if c is None or c.deleted_at is not None:
            raise ApiException(404, "Career not found", "CAREER_NOT_FOUND")
        return c

    def update_career(self, actor_id: int, career_id: int, body: CareerUpdateRequest) -> CareerResponse:
        c = self._get_career(career_id)
        if body.name is not None and self._career_name_taken(body.name, exclude_id=c.id):
            raise ApiException(409, "A career with this name already exists.", "DUPLICATE_NAME")
        old = {"name": c.name, "description": c.description}
        if body.name is not None:
            c.name = body.name.strip()
        if body.description is not None:
            c.description = body.description
        self._audit(actor_id=actor_id, action="CAREER_UPDATED", entity_type="career",
                    entity_id=c.id, old_data=old, new_data={"name": c.name})
        self.db.commit()
        self.db.refresh(c)
        return self._career_resp(c)

    def delete_career(self, actor_id: int, career_id: int) -> None:
        c = self._get_career(career_id)
        child = self.db.scalar(
            select(func.count()).select_from(Department).where(
                Department.career_id == c.id, Department.deleted_at.is_(None)
            )
        )
        if child:
            raise ApiException(
                422, f"Can't delete '{c.name}' — it still has {child} department(s). "
                "Remove or move them first.", "HAS_CHILDREN",
            )
        c.deleted_at = utcnow()
        self._audit(actor_id=actor_id, action="CAREER_DELETED", entity_type="career",
                    entity_id=c.id, old_data={"name": c.name})
        self.db.commit()

    # ── SKL-02 departments ────────────────────────────────────────────────────
    def list_departments(self, career_id: int | None = None) -> list[DepartmentResponse]:
        stmt = select(Department).where(Department.deleted_at.is_(None))
        if career_id:
            stmt = stmt.where(Department.career_id == career_id)
        rows = self.db.scalars(stmt.order_by(Department.name)).all()
        return [self._dept_resp(d) for d in rows]

    def create_department(self, actor_id: int, body: DepartmentRequest) -> DepartmentResponse:
        self._get_career(body.career_id)  # parent must exist
        if self._dept_name_taken(body.name, body.career_id):
            raise ApiException(409, "A department with this name already exists in this career.", "DUPLICATE_NAME")
        d = Department(name=body.name.strip(), career_id=body.career_id, description=body.description)
        self.db.add(d)
        self.db.flush()
        self._audit(actor_id=actor_id, action="DEPARTMENT_CREATED", entity_type="department",
                    entity_id=d.id, new_data={"name": d.name, "careerId": d.career_id})
        self.db.commit()
        self.db.refresh(d)
        return self._dept_resp(d)

    def _get_department(self, dept_id: int) -> Department:
        d = self.db.get(Department, dept_id)
        if d is None or d.deleted_at is not None:
            raise ApiException(404, "Department not found", "DEPARTMENT_NOT_FOUND")
        return d

    def update_department(self, actor_id: int, dept_id: int, body: DepartmentUpdateRequest) -> DepartmentResponse:
        d = self._get_department(dept_id)
        target_career = body.career_id if body.career_id is not None else d.career_id
        if body.career_id is not None:
            self._get_career(body.career_id)
        name = body.name if body.name is not None else d.name
        if self._dept_name_taken(name, target_career, exclude_id=d.id):
            raise ApiException(409, "A department with this name already exists in this career.", "DUPLICATE_NAME")
        old = {"name": d.name, "careerId": d.career_id, "description": d.description}
        if body.name is not None:
            d.name = body.name.strip()
        if body.career_id is not None:
            d.career_id = body.career_id
        if body.description is not None:
            d.description = body.description
        self._audit(actor_id=actor_id, action="DEPARTMENT_UPDATED", entity_type="department",
                    entity_id=d.id, old_data=old, new_data={"name": d.name, "careerId": d.career_id})
        self.db.commit()
        self.db.refresh(d)
        return self._dept_resp(d)

    def delete_department(self, actor_id: int, dept_id: int) -> None:
        d = self._get_department(dept_id)
        child = self.db.scalar(
            select(func.count()).select_from(Skillset).where(
                Skillset.department_id == d.id, Skillset.deleted_at.is_(None)
            )
        )
        if child:
            raise ApiException(
                422, f"Can't delete '{d.name}' — it still has {child} skillset(s). "
                "Remove or move them first.", "HAS_CHILDREN",
            )
        d.deleted_at = utcnow()
        self._audit(actor_id=actor_id, action="DEPARTMENT_DELETED", entity_type="department",
                    entity_id=d.id, old_data={"name": d.name})
        self.db.commit()

    # ── SKL-03 skillsets ──────────────────────────────────────────────────────
    def list_skillsets(self, department_id: int | None = None) -> list[SkillsetResponse]:
        stmt = select(Skillset).where(Skillset.deleted_at.is_(None))
        if department_id:
            stmt = stmt.where(Skillset.department_id == department_id)
        rows = self.db.scalars(stmt.order_by(Skillset.name)).all()
        return [self._skillset_resp(s) for s in rows]

    @staticmethod
    def _validate_levels(levels: list[str]) -> None:
        if len(levels) != LEVEL_COUNT or any(not (v or "").strip() for v in levels):
            raise ApiException(422, "Exactly 5 non-empty level descriptions are required.", "INVALID_LEVELS")

    def create_skillset(self, actor_id: int, body: SkillsetRequest) -> SkillsetResponse:
        self._get_department(body.department_id)  # parent must exist
        self._validate_levels(body.level_descriptions)
        if self._skillset_name_taken(body.name, body.department_id):
            raise ApiException(409, "A skillset with this name already exists in this department.", "DUPLICATE_NAME")
        s = Skillset(name=body.name.strip(), department_id=body.department_id,
                     description=body.description,
                     level_descriptions=_levels_to_dict(body.level_descriptions))
        self.db.add(s)
        self.db.flush()
        self._audit(actor_id=actor_id, action="SKILLSET_CREATED", entity_type="skillset",
                    entity_id=s.id, new_data={"name": s.name, "departmentId": s.department_id})
        self.db.commit()
        self.db.refresh(s)
        return self._skillset_resp(s)

    def _get_skillset(self, skillset_id: int) -> Skillset:
        s = self.db.get(Skillset, skillset_id)
        if s is None or s.deleted_at is not None:
            raise ApiException(404, "Skillset not found", "SKILLSET_NOT_FOUND")
        return s

    def update_skillset(self, actor_id: int, skillset_id: int, body: SkillsetUpdateRequest) -> SkillsetResponse:
        s = self._get_skillset(skillset_id)
        target_dept = body.department_id if body.department_id is not None else s.department_id
        if body.department_id is not None:
            self._get_department(body.department_id)
        if body.level_descriptions is not None:
            self._validate_levels(body.level_descriptions)
        name = body.name if body.name is not None else s.name
        if self._skillset_name_taken(name, target_dept, exclude_id=s.id):
            raise ApiException(409, "A skillset with this name already exists in this department.", "DUPLICATE_NAME")
        old = {"name": s.name, "departmentId": s.department_id}
        if body.name is not None:
            s.name = body.name.strip()
        if body.department_id is not None:
            s.department_id = body.department_id
        if body.description is not None:
            s.description = body.description
        if body.level_descriptions is not None:
            s.level_descriptions = _levels_to_dict(body.level_descriptions)
        self._audit(actor_id=actor_id, action="SKILLSET_UPDATED", entity_type="skillset",
                    entity_id=s.id, old_data=old, new_data={"name": s.name})
        self.db.commit()
        self.db.refresh(s)
        return self._skillset_resp(s)

    def delete_skillset(self, actor_id: int, skillset_id: int) -> None:
        s = self._get_skillset(skillset_id)
        s.deleted_at = utcnow()
        self._audit(actor_id=actor_id, action="SKILLSET_DELETED", entity_type="skillset",
                    entity_id=s.id, old_data={"name": s.name})
        self.db.commit()

    # ── tree (read; open to any authenticated user) ───────────────────────────
    def tree(self) -> list[CareerResponse]:
        careers = self.db.scalars(
            select(Career).where(Career.deleted_at.is_(None)).order_by(Career.name)
        ).all()
        depts = self.db.scalars(
            select(Department).where(Department.deleted_at.is_(None)).order_by(Department.name)
        ).all()
        skills = self.db.scalars(
            select(Skillset).where(Skillset.deleted_at.is_(None)).order_by(Skillset.name)
        ).all()

        skills_by_dept: dict[int, list[SkillsetResponse]] = {}
        for s in skills:
            skills_by_dept.setdefault(s.department_id, []).append(self._skillset_resp(s))
        depts_by_career: dict[int, list[DepartmentResponse]] = {}
        for d in depts:
            depts_by_career.setdefault(d.career_id, []).append(
                self._dept_resp(d, skillsets=skills_by_dept.get(d.id, []))
            )
        return [self._career_resp(c, departments=depts_by_career.get(c.id, [])) for c in careers]

    # ── SKL-04 export ─────────────────────────────────────────────────────────
    def export_xlsx(self) -> bytes:
        careers = {c.id: c for c in self.db.scalars(select(Career).where(Career.deleted_at.is_(None)))}
        depts = {d.id: d for d in self.db.scalars(select(Department).where(Department.deleted_at.is_(None)))}
        skills = self.db.scalars(
            select(Skillset).where(Skillset.deleted_at.is_(None)).order_by(Skillset.name)
        ).all()
        rows = []
        for s in skills:
            d = depts.get(s.department_id)
            c = careers.get(d.career_id) if d else None
            rows.append({
                "career": c.name if c else "",
                "department": d.name if d else "",
                "skillset": s.name,
                "description": s.description or "",
                "levels": _levels_to_list(s.level_descriptions),
            })
        return taxonomy_xlsx.build_export(rows)

    # ── SKL-04 import ─────────────────────────────────────────────────────────
    def _find_or_create_career(self, name: str, cache: dict, counters: dict) -> Career:
        key = name.lower()
        if key in cache:
            return cache[key]
        c = self.db.scalar(
            select(Career).where(func.lower(Career.name) == key, Career.deleted_at.is_(None))
        )
        if c is None:
            c = Career(name=name)
            self.db.add(c)
            self.db.flush()
            counters["careers"] += 1
        cache[key] = c
        return c

    def _find_or_create_department(self, name: str, career: Career, cache: dict, counters: dict) -> Department:
        key = (career.id, name.lower())
        if key in cache:
            return cache[key]
        d = self.db.scalar(
            select(Department).where(
                func.lower(Department.name) == name.lower(),
                Department.career_id == career.id, Department.deleted_at.is_(None),
            )
        )
        if d is None:
            d = Department(name=name, career_id=career.id)
            self.db.add(d)
            self.db.flush()
            counters["departments"] += 1
        cache[key] = d
        return d

    def import_xlsx(self, actor_id: int, data: bytes, filename: str = "") -> ImportSummaryResponse:
        try:
            parsed = taxonomy_xlsx.parse_import(data)
        except ValueError as e:
            raise ApiException(422, str(e), "INVALID_FILE")

        summary = ImportSummaryResponse()
        counters = {"careers": 0, "departments": 0}
        career_cache: dict = {}
        dept_cache: dict = {}

        for row in parsed:
            n = row["row"]
            if not row["career"] or not row["department"] or not row["skillset"]:
                summary.errors.append(ImportRowError(row=n, reason="career_name, department_name and skillset_name are required"))
                continue
            levels = row["levels"]
            if any(not v.strip() for v in levels):
                summary.errors.append(ImportRowError(row=n, reason="all 5 level descriptions are required"))
                continue

            career = self._find_or_create_career(row["career"], career_cache, counters)
            dept = self._find_or_create_department(row["department"], career, dept_cache, counters)

            existing = self.db.scalar(
                select(Skillset).where(
                    func.lower(Skillset.name) == row["skillset"].lower(),
                    Skillset.department_id == dept.id, Skillset.deleted_at.is_(None),
                )
            )
            if existing is None:
                self.db.add(Skillset(
                    name=row["skillset"], department_id=dept.id,
                    description=row["description"] or None,
                    level_descriptions=_levels_to_dict(levels),
                ))
                summary.created += 1
            else:
                existing.description = row["description"] or None
                existing.level_descriptions = _levels_to_dict(levels)
                summary.updated += 1

        summary.auto_created_careers = counters["careers"]
        summary.auto_created_departments = counters["departments"]
        self._audit(
            actor_id=actor_id, action="TAXONOMY_IMPORTED", entity_type="skillset",
            new_data={"file": filename, "created": summary.created, "updated": summary.updated,
                      "skipped": summary.skipped, "errors": len(summary.errors)},
        )
        self.db.commit()
        return summary

    @staticmethod
    def template_xlsx() -> bytes:
        return taxonomy_xlsx.build_template()
