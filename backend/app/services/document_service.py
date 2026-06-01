"""Document library business logic (DOC-01). Routers stay thin.

- Create/edit/delete: ADMIN or MANAGER. PDF -> R2 (<=20MB), file_path = object key;
  LINK/VIDEO -> url. >=1 skillset tag required. Soft-delete.
- Managers edit/delete only docs they created; ADMIN any.
- Reads (library list/detail) open to any authenticated user.
"""
import logging

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.enums import DocumentType, UserRole
from app.core.exceptions import ApiException
from app.models.audit_log import AuditLog
from app.models.document import Document
from app.models.document_assignment import DocumentAssignment
from app.models.skillset import Skillset
from app.models.user import User
from app.schemas.common import PageResponse
from app.schemas.request.document import CreateDocumentRequest, UpdateDocumentRequest
from app.schemas.response.document import DocumentResponse, SkillsetTag
from app.utils import storage
from app.utils.time import utcnow

logger = logging.getLogger("app.documents")

PDF_MAX_BYTES = 20 * 1024 * 1024  # 20 MB
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


class DocumentService:
    def __init__(self, db: Session):
        self.db = db

    def _audit(self, *, actor_id, action, entity_id=None, old_data=None, new_data=None):
        self.db.add(AuditLog(actor_id=actor_id, action=action, entity_type="document",
                             entity_id=entity_id, old_data=old_data, new_data=new_data))

    def _tags(self, ids: list[int] | None) -> list[SkillsetTag]:
        ids = ids or []
        if not ids:
            return []
        names = {s.id: s.name for s in self.db.scalars(select(Skillset).where(Skillset.id.in_(ids)))}
        return [SkillsetTag(id=i, name=names.get(i, f"#{i}")) for i in ids]

    def _assigned_count(self, document_id: int) -> int:
        return self.db.scalar(
            select(func.count()).select_from(DocumentAssignment).where(
                DocumentAssignment.document_id == document_id
            )
        ) or 0

    def _to_response(self, d: Document) -> DocumentResponse:
        author = self.db.get(User, d.created_by)
        url = d.url
        if d.type == DocumentType.PDF and d.file_path:
            url = storage.public_url(d.file_path)
        return DocumentResponse(
            id=d.id, code=f"DOC-{d.id:03d}", title=d.title, description=d.description,
            type=d.type, url=url, skillset_tags=self._tags(d.skillset_tags),
            created_by=d.created_by, author=author.full_name if author else None,
            created_at=d.created_at, assigned_count=self._assigned_count(d.id),
        )

    # ── list / detail (any authenticated user) ────────────────────────────────
    def list(self, actor: User, keyword=None, type=None, skillset_id=None,
             show_deleted=False, page=1, size=DEFAULT_PAGE_SIZE) -> PageResponse[DocumentResponse]:
        page = max(page, 1)
        size = min(max(size, 1), MAX_PAGE_SIZE)
        stmt = select(Document)
        if show_deleted and actor.role == UserRole.ADMIN:
            pass  # admin "show deleted" includes soft-deleted rows
        else:
            stmt = stmt.where(Document.deleted_at.is_(None))
        if keyword:
            like = f"%{keyword.strip()}%"
            stmt = stmt.where(or_(Document.title.ilike(like), Document.description.ilike(like)))
        if type:
            stmt = stmt.where(Document.type == type)
        rows = list(self.db.scalars(stmt.order_by(Document.created_at.desc(), Document.id.desc())))
        # skillset filter is on a JSON list -> filter in Python (small lib volume).
        if skillset_id:
            rows = [d for d in rows if skillset_id in (d.skillset_tags or [])]
        total = len(rows)
        start = (page - 1) * size
        items = [self._to_response(d) for d in rows[start:start + size]]
        total_pages = (total + size - 1) // size if total else 0
        return PageResponse(items=items, page=page, size=size, total_elements=total, total_pages=total_pages)

    def get(self, document_id: int) -> DocumentResponse:
        d = self.db.get(Document, document_id)
        if d is None or d.deleted_at is not None:
            raise ApiException(404, "Document not found", "DOCUMENT_NOT_FOUND")
        return self._to_response(d)

    # ── create ────────────────────────────────────────────────────────────────
    @staticmethod
    def _require_curator(actor: User) -> None:
        if actor.role not in (UserRole.ADMIN, UserRole.MANAGER):
            raise ApiException(403, "Only managers and admins can manage documents.", "FORBIDDEN")

    def _validate_tags(self, ids: list[int]) -> None:
        if not ids:
            raise ApiException(422, "At least one skillset tag is required.", "TAG_REQUIRED")

    def create_link(self, actor: User, body: CreateDocumentRequest) -> DocumentResponse:
        self._require_curator(actor)
        if body.type not in (DocumentType.LINK, DocumentType.VIDEO):
            raise ApiException(422, "Use the upload endpoint for PDF documents.", "INVALID_TYPE")
        self._validate_tags(body.skillset_tags)
        if not body.url:
            raise ApiException(422, "A URL is required for LINK/VIDEO documents.", "URL_REQUIRED")
        d = Document(title=body.title, description=body.description, type=body.type,
                     url=body.url, skillset_tags=body.skillset_tags, created_by=actor.id)
        self.db.add(d)
        self.db.flush()
        self._audit(actor_id=actor.id, action="DOCUMENT_CREATED", entity_id=d.id,
                    new_data={"title": d.title, "type": d.type})
        self.db.commit()
        self.db.refresh(d)
        return self._to_response(d)

    def create_pdf(self, actor: User, title: str, description: str | None,
                   skillset_tags: list[int], content_type: str, data: bytes) -> DocumentResponse:
        self._require_curator(actor)
        self._validate_tags(skillset_tags)
        if content_type not in ("application/pdf", "application/octet-stream"):
            raise ApiException(400, "Only PDF files are accepted.", "INVALID_FILE_TYPE")
        if len(data) > PDF_MAX_BYTES:
            raise ApiException(400, "PDF must be 20 MB or smaller.", "FILE_TOO_LARGE")
        d = Document(title=title, description=description, type=DocumentType.PDF,
                     skillset_tags=skillset_tags, created_by=actor.id)
        self.db.add(d)
        self.db.flush()
        key = f"documents/{d.id}/{title[:40].strip().replace(' ', '_')}.pdf"
        storage.put_object(key, data, "application/pdf")
        d.file_path = key
        self._audit(actor_id=actor.id, action="DOCUMENT_CREATED", entity_id=d.id,
                    new_data={"title": d.title, "type": "PDF"})
        self.db.commit()
        self.db.refresh(d)
        return self._to_response(d)

    # ── update / delete (creator or admin) ────────────────────────────────────
    def _owned(self, actor: User, document_id: int) -> Document:
        d = self.db.get(Document, document_id)
        if d is None or d.deleted_at is not None:
            raise ApiException(404, "Document not found", "DOCUMENT_NOT_FOUND")
        if actor.role != UserRole.ADMIN and d.created_by != actor.id:
            raise ApiException(403, "You can only edit documents you created.", "FORBIDDEN")
        return d

    def update(self, actor: User, document_id: int, body: UpdateDocumentRequest) -> DocumentResponse:
        self._require_curator(actor)
        d = self._owned(actor, document_id)
        if body.skillset_tags is not None:
            self._validate_tags(body.skillset_tags)
        old = {"title": d.title}
        if body.title is not None:
            d.title = body.title
        if body.description is not None:
            d.description = body.description
        if body.url is not None:
            d.url = body.url
        if body.skillset_tags is not None:
            d.skillset_tags = body.skillset_tags
        self._audit(actor_id=actor.id, action="DOCUMENT_UPDATED", entity_id=d.id,
                    old_data=old, new_data={"title": d.title})
        self.db.commit()
        self.db.refresh(d)
        return self._to_response(d)

    def delete(self, actor: User, document_id: int) -> None:
        self._require_curator(actor)
        d = self._owned(actor, document_id)
        d.deleted_at = utcnow()
        self._audit(actor_id=actor.id, action="DOCUMENT_DELETED", entity_id=d.id,
                    old_data={"title": d.title})
        self.db.commit()
