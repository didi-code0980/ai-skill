"""String enums for status/role/type fields.

DB columns store these as VARCHAR; validation happens in the service/schema layer
(never SQL ENUM, so the value set can grow without a migration).
"""
from enum import StrEnum


class UserRole(StrEnum):
    ADMIN = "ADMIN"
    MANAGER = "MANAGER"
    USER = "USER"


class UserStatus(StrEnum):
    # LOCKED (mock + HLD + API_CONTRACT §0.3) is canonical; "lock" -> LOCKED, "unlock" -> ACTIVE.
    ACTIVE = "ACTIVE"
    LOCKED = "LOCKED"
    DELETED = "DELETED"


class TaxonomyStatus(StrEnum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    DELETED = "DELETED"


class ProjectStatus(StrEnum):
    PLANNING = "PLANNING"
    ACTIVE = "ACTIVE"
    CLOSED = "CLOSED"
    ARCHIVED = "ARCHIVED"


class GoalStatus(StrEnum):
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class AssignmentStatus(StrEnum):
    NOT_STARTED = "NOT_STARTED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class DocumentType(StrEnum):
    PDF = "PDF"
    LINK = "LINK"
    VIDEO = "VIDEO"


class TriggerEvent(StrEnum):
    ACCOUNT_CREATED = "ACCOUNT_CREATED"
    PASSWORD_RESET = "PASSWORD_RESET"
    DOCUMENT_ASSIGNED = "DOCUMENT_ASSIGNED"
    LEARNING_REMINDER = "LEARNING_REMINDER"
    GOAL_SUGGESTED = "GOAL_SUGGESTED"
    ASSESSMENT_REVIEWED = "ASSESSMENT_REVIEWED"


# Events that ALWAYS send regardless of notification_rules.enabled.
CRITICAL_EVENTS = frozenset(
    {TriggerEvent.ACCOUNT_CREATED, TriggerEvent.PASSWORD_RESET, TriggerEvent.DOCUMENT_ASSIGNED}
)
