"""Idempotent baseline seeding.

Run AFTER migrations (Alembic owns the schema — this NEVER calls create_all()).
Safe to run repeatedly: every insert is guarded by a natural-key lookup.

    python -m app.seed            # baseline only (prod-safe)
    python -m app.seed --demo     # baseline + a small demo taxonomy
"""
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.enums import CRITICAL_EVENTS, TriggerEvent, UserRole, UserStatus
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.career import Career
from app.models.department import Department
from app.models.email_template import EmailTemplate
from app.models.notification_rule import NotificationRule
from app.models.permission_config import PermissionConfig
from app.models.position import Position
from app.models.rating_scale import RatingScale
from app.models.skillset import Skillset
from app.models.user import User

# --- 1. Rating scale (levels 1..5) -------------------------------------------
RATING_SCALE = [
    (1, "Beginner", "Aware of the basics; needs guidance on most tasks."),
    (2, "Basic", "Handles simple tasks independently; still learning fundamentals."),
    (3, "Intermediate", "Works independently on common tasks; solid practical grasp."),
    (4, "Advanced", "Handles complex tasks; mentors others; deep understanding."),
    (5, "Expert", "Recognized authority; sets direction and standards."),
]

# --- 3. Email templates (one per fixed trigger event) ------------------------
EMAIL_TEMPLATES = {
    TriggerEvent.ACCOUNT_CREATED: (
        "Account Created",
        "Welcome to Skill Matrix",
        "<p>Hi {{user_name}},</p><p>Your account has been created. "
        "Temporary password: <b>{{temp_password}}</b>. "
        "Please change it on first login.</p>",
    ),
    TriggerEvent.PASSWORD_RESET: (
        "Password Reset",
        "Reset your Skill Matrix password",
        "<p>Hi {{user_name}},</p><p>Use this link to reset your password "
        "(valid 1 hour): <a href=\"{{reset_link}}\">{{reset_link}}</a>.</p>",
    ),
    TriggerEvent.DOCUMENT_ASSIGNED: (
        "Document Assigned",
        "A learning document was assigned to you",
        "<p>Hi {{user_name}},</p><p>\"{{document_title}}\" was assigned to you. "
        "Deadline: {{deadline}}.</p>",
    ),
    TriggerEvent.LEARNING_REMINDER: (
        "Learning Reminder",
        "Reminder: complete your assigned learning",
        "<p>Hi {{user_name}},</p><p>This is a reminder to complete "
        "\"{{document_title}}\" by {{deadline}}.</p>",
    ),
    TriggerEvent.GOAL_SUGGESTED: (
        "Development Goal Suggested",
        "A new development goal was suggested",
        "<p>Hi {{user_name}},</p><p>Your manager suggested a goal: reach level "
        "{{target_level}} in {{skillset_name}}.</p>",
    ),
    TriggerEvent.ASSESSMENT_REVIEWED: (
        "Assessment Reviewed",
        "Your skill assessment was reviewed",
        "<p>Hi {{user_name}},</p><p>Your assessment for {{skillset_name}} "
        "was reviewed by {{manager_name}}.</p>",
    ),
}

# --- 5. Default permission toggles per role ----------------------------------
PERMISSION_DEFAULTS = [
    ("MANAGER", "cross_team_read", False),
    ("MANAGER", "export_team_data", True),
    ("USER", "view_team_matrix", False),
]


def _seed_rating_scale(db: Session) -> None:
    existing = {r.level for r in db.scalars(select(RatingScale)).all()}
    for level, label, desc in RATING_SCALE:
        if level not in existing:
            db.add(RatingScale(level=level, label=label, description=desc))


def _seed_admin(db: Session) -> None:
    email = settings.seed_admin_email
    if db.scalar(select(User).where(User.email == email)) is None:
        db.add(
            User(
                email=email,
                password_hash=hash_password(settings.seed_admin_password),
                full_name="System Administrator",
                role=UserRole.ADMIN,
                status=UserStatus.ACTIVE,
                must_change_password=True,
            )
        )


def _seed_email_templates(db: Session) -> None:
    existing = {t.trigger_event for t in db.scalars(select(EmailTemplate)).all()}
    for event, (name, subject, body_html) in EMAIL_TEMPLATES.items():
        if str(event) not in existing:
            db.add(
                EmailTemplate(
                    name=name,
                    subject=subject,
                    body_html=body_html,
                    trigger_event=str(event),
                    is_active=True,
                )
            )


def _seed_notification_rules(db: Session) -> None:
    existing = {r.event for r in db.scalars(select(NotificationRule)).all()}
    for event in TriggerEvent:
        if str(event) in existing:
            continue
        # Critical events always fire (enabled here for clarity; code also overrides).
        # Non-critical events get a 3-day reminder cadence.
        is_critical = event in CRITICAL_EVENTS
        db.add(
            NotificationRule(
                event=str(event),
                enabled=True,
                reminder_interval_days=None if is_critical else 3,
            )
        )


def _seed_permission_config(db: Session) -> None:
    existing = {(p.role, p.feature) for p in db.scalars(select(PermissionConfig)).all()}
    for role, feature, enabled in PERMISSION_DEFAULTS:
        if (role, feature) not in existing:
            db.add(PermissionConfig(role=role, feature=feature, enabled=enabled))


def _level_descriptions(skill: str) -> dict:
    return {str(i): f"{skill} — {label}" for i, (lvl, label, _) in
            zip(range(1, 6), RATING_SCALE)}


def _seed_demo(db: Session) -> None:
    """A tiny taxonomy so the app isn't empty. Gated behind --demo (skip in prod)."""
    career = db.scalar(select(Career).where(Career.name == "Engineering"))
    if career is None:
        career = Career(name="Engineering", description="Software engineering career path.")
        db.add(career)
        db.flush()  # assign id for child rows

    dept = db.scalar(
        select(Department).where(
            Department.name == "Frontend", Department.career_id == career.id
        )
    )
    if dept is None:
        dept = Department(
            name="Frontend", description="Frontend engineering.", career_id=career.id
        )
        db.add(dept)
        db.flush()

    skillset_ids: dict[str, int] = {}
    for skill_name in ("React", "TypeScript"):
        ss = db.scalar(
            select(Skillset).where(
                Skillset.name == skill_name, Skillset.department_id == dept.id
            )
        )
        if ss is None:
            ss = Skillset(
                name=skill_name,
                description=f"{skill_name} skillset.",
                department_id=dept.id,
                level_descriptions=_level_descriptions(skill_name),
            )
            db.add(ss)
            db.flush()
        skillset_ids[skill_name] = ss.id

    if db.scalar(select(Position).where(Position.name == "Frontend Developer")) is None:
        db.add(
            Position(
                name="Frontend Developer",
                required_skills=[
                    {"skillsetId": skillset_ids["React"], "minLevel": 3},
                    {"skillsetId": skillset_ids["TypeScript"], "minLevel": 3},
                ],
            )
        )


def seed(db: Session, demo: bool = False) -> None:
    _seed_rating_scale(db)
    _seed_admin(db)
    _seed_email_templates(db)
    _seed_notification_rules(db)
    _seed_permission_config(db)
    if demo:
        _seed_demo(db)
    db.commit()


def main() -> None:
    demo = "--demo" in sys.argv[1:]
    db = SessionLocal()
    try:
        seed(db, demo=demo)
        print(f"Seed complete (demo={'on' if demo else 'off'}).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
