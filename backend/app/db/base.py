"""Alembic metadata aggregator.

Import Base + EVERY model module here so `Base.metadata` is fully populated when
Alembic (and tests) load this module. Nothing else should be added here.
"""
from app.models.base import Base  # noqa: F401  (re-exported)

# --- Identity & Access ---
from app.models.user import User  # noqa: F401
from app.models.refresh_token import RefreshToken  # noqa: F401
from app.models.password_reset_token import PasswordResetToken  # noqa: F401
from app.models.position import Position  # noqa: F401
from app.models.rating_scale import RatingScale  # noqa: F401
from app.models.permission_config import PermissionConfig  # noqa: F401

# --- Skill Taxonomy & Assessment ---
from app.models.career import Career  # noqa: F401
from app.models.department import Department  # noqa: F401
from app.models.skillset import Skillset  # noqa: F401
from app.models.skill_assessment import SkillAssessment  # noqa: F401
from app.models.assessment_log import AssessmentLog  # noqa: F401
from app.models.development_goal import DevelopmentGoal  # noqa: F401

# --- Team & Project ---
from app.models.team import Team  # noqa: F401
from app.models.team_member import TeamMember  # noqa: F401
from app.models.member_note import MemberNote  # noqa: F401
from app.models.project import Project  # noqa: F401
from app.models.project_skill_requirement import ProjectSkillRequirement  # noqa: F401
from app.models.project_member import ProjectMember  # noqa: F401

# --- Learning & Notification ---
from app.models.document import Document  # noqa: F401
from app.models.document_assignment import DocumentAssignment  # noqa: F401
from app.models.learning_reminder import LearningReminder  # noqa: F401
from app.models.notification import Notification  # noqa: F401
from app.models.email_template import EmailTemplate  # noqa: F401
from app.models.notification_rule import NotificationRule  # noqa: F401
from app.models.smtp_config import SmtpConfig  # noqa: F401
from app.models.audit_log import AuditLog  # noqa: F401

# --- AI ---
from app.models.ai_learning_path import AiLearningPath  # noqa: F401
from app.models.ai_jd_analysis import AiJdAnalysis  # noqa: F401
from app.models.ai_chat_session import AiChatSession  # noqa: F401
from app.models.ai_chat_feedback import AiChatFeedback  # noqa: F401
from app.models.ai_certification import AiCertification  # noqa: F401
from app.models.ai_team_formation import AiTeamFormation  # noqa: F401
from app.models.ai_benchmark_report import AiBenchmarkReport  # noqa: F401
from app.models.ai_assessment_review import AiAssessmentReview  # noqa: F401
from app.models.ai_saved_query import AiSavedQuery  # noqa: F401
