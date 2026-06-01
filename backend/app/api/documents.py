"""Documents router (DOC-01). Library reads open to any authenticated user; writes ADMIN/MANAGER.

Create has two endpoints: `POST /api/documents` (JSON, LINK/VIDEO) and
`POST /api/documents/upload` (multipart, PDF <= 20 MB). Keeping them separate avoids mixing
JSON and multipart on one operation and keeps the OpenAPI schema clean.
"""
from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.schemas.common import ApiResponse, PageResponse
from app.schemas.request.document import CreateDocumentRequest, UpdateDocumentRequest
from app.schemas.response.document import DocumentResponse
from app.services.document_service import DocumentService

router = APIRouter(tags=["documents"])


@router.get("", response_model=ApiResponse[PageResponse[DocumentResponse]])
def list_documents(
    keyword: str | None = None, type: str | None = None, skillset_id: int | None = None,
    show_deleted: bool = False, page: int = 1, size: int = 20,
    current=Depends(get_current_user), db: Session = Depends(get_db),
):
    return ApiResponse.ok(DocumentService(db).list(current, keyword, type, skillset_id, show_deleted, page, size))


@router.post("", status_code=201, response_model=ApiResponse[DocumentResponse])
def create_document(body: CreateDocumentRequest, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(DocumentService(db).create_link(current, body), "Document added")


@router.post("/upload", status_code=201, response_model=ApiResponse[DocumentResponse])
async def upload_document(
    title: str = Form(...),
    skillset_tags: str = Form(..., alias="skillsetTags"),
    description: str | None = Form(default=None),
    file: UploadFile = File(...),
    current=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tags = [int(t) for t in str(skillset_tags).replace(",", " ").split() if t.strip().isdigit()]
    data = await file.read()
    doc = DocumentService(db).create_pdf(current, title, description, tags, file.content_type or "", data)
    return ApiResponse.ok(doc, "Document added")


@router.get("/{document_id}", response_model=ApiResponse[DocumentResponse])
def get_document(document_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(DocumentService(db).get(document_id))


@router.patch("/{document_id}", response_model=ApiResponse[DocumentResponse])
def update_document(document_id: int, body: UpdateDocumentRequest,
                    current=Depends(get_current_user), db: Session = Depends(get_db)):
    return ApiResponse.ok(DocumentService(db).update(current, document_id, body), "Document updated")


@router.delete("/{document_id}", response_model=ApiResponse)
def delete_document(document_id: int, current=Depends(get_current_user), db: Session = Depends(get_db)):
    DocumentService(db).delete(current, document_id)
    return ApiResponse.ok(None, "Document deleted")
