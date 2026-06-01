"""Schema invariants: all 35 tables present, low-constraint rules honored.

These assert the design rules from the HLD/plan without needing a database:
- every expected table is in Base.metadata
- NO database-level FOREIGN KEY constraints anywhere (logical FKs only)
- status columns are VARCHAR (String), never SQL ENUM
- the only hard UNIQUE keys are users.email and *_tokens.token_hash
- every table has created_at + updated_at; soft-delete tables have deleted_at
"""
import sqlalchemy as sa

from app.db.base import Base

EXPECTED_TABLES = {
    # Identity & Access
    "users", "refresh_tokens", "password_reset_tokens", "positions", "rating_scale",
    "permission_config",
    # Skill Taxonomy & Assessment
    "careers", "departments", "skillsets", "skill_assessments", "assessment_logs",
    "development_goals",
    # Team & Project
    "teams", "team_members", "member_notes", "projects", "project_skill_requirements",
    "project_members",
    # Learning & Notification
    "documents", "document_assignments", "learning_reminders", "notifications",
    "email_templates", "notification_rules", "smtp_config", "audit_logs",
    # AI
    "ai_learning_paths", "ai_jd_analyses", "ai_chat_sessions", "ai_chat_feedback",
    "ai_certifications", "ai_team_formations", "ai_benchmark_reports",
    "ai_assessment_reviews", "ai_saved_queries",
}

SOFT_DELETE_TABLES = {
    "users", "careers", "departments", "skillsets", "teams", "projects", "documents",
    "ai_chat_sessions",
}


def test_all_tables_present():
    assert set(Base.metadata.tables.keys()) == EXPECTED_TABLES
    assert len(EXPECTED_TABLES) == 35


def test_no_foreign_key_constraints():
    offenders = [
        f"{t.name}.{list(t.foreign_keys)[0].parent.name}"
        for t in Base.metadata.tables.values()
        if t.foreign_keys
    ]
    assert offenders == [], f"logical FKs only — found DB FKs: {offenders}"


def test_only_two_hard_unique_keys():
    unique_cols = set()
    for table in Base.metadata.tables.values():
        for col in table.columns:
            if col.unique:
                unique_cols.add(f"{table.name}.{col.name}")
        for c in table.constraints:
            if isinstance(c, sa.UniqueConstraint):
                for col in c.columns:
                    unique_cols.add(f"{table.name}.{col.name}")
    assert unique_cols == {
        "users.email",
        "refresh_tokens.token_hash",
        "password_reset_tokens.token_hash",
    }


def test_status_columns_are_varchar():
    for table in Base.metadata.tables.values():
        for col in table.columns:
            if col.name in {"status", "role"}:
                assert isinstance(col.type, sa.String), f"{table.name}.{col.name} not VARCHAR"


def test_timestamp_and_soft_delete_columns():
    for name, table in Base.metadata.tables.items():
        cols = set(table.columns.keys())
        assert "created_at" in cols and "updated_at" in cols, f"{name} missing timestamps"
        if name in SOFT_DELETE_TABLES:
            assert "deleted_at" in cols, f"{name} should have deleted_at"
        else:
            assert "deleted_at" not in cols, f"{name} should NOT have deleted_at"
