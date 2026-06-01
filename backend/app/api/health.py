"""Health check — verifies the process is up and the DB is reachable."""
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.common import ApiResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=ApiResponse[dict])
def health(db: Session = Depends(get_db)) -> ApiResponse[dict]:
    db.execute(text("SELECT 1"))
    return ApiResponse.ok({"status": "ok", "db": "connected"})
