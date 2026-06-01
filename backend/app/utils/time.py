"""Time helpers. Naive UTC to match MySQL/TiDB DATETIME columns (and SQLite in tests)."""
from datetime import datetime, timezone


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)
