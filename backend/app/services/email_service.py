"""Email delivery via stdlib smtplib, configured at runtime from the smtp_config row.

Behaviour (matches plan.md): load the active EmailTemplate for the trigger event and
the SmtpConfig row; substitute {{vars}}; send. If SMTP isn't configured or the template
is missing, log and return WITHOUT raising — email is a non-critical path and must never
break the request that scheduled it. Run via FastAPI BackgroundTasks.

No SMTP is contacted in tests (no smtp_config row is seeded), so this stays offline.
"""
import logging
import smtplib
from email.message import EmailMessage

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.email_template import EmailTemplate
from app.models.smtp_config import SmtpConfig

logger = logging.getLogger("app.email")


def _render(template: str, variables: dict[str, str]) -> str:
    out = template
    for key, value in variables.items():
        out = out.replace("{{" + key + "}}", str(value))
    return out


class EmailService:
    def __init__(self, db: Session):
        self.db = db

    def send(self, trigger_event: str, recipient_email: str, variables: dict[str, str]) -> None:
        try:
            template = self.db.scalar(
                select(EmailTemplate).where(
                    EmailTemplate.trigger_event == str(trigger_event),
                    EmailTemplate.is_active.is_(True),
                )
            )
            if template is None:
                logger.warning("No active email template for %s; skipping send.", trigger_event)
                return

            subject = _render(template.subject, variables)
            body_html = _render(template.body_html, variables)

            cfg = self.db.scalar(select(SmtpConfig))
            if cfg is None:
                # Dev/stub: no mail server configured — log instead of sending.
                logger.info(
                    "[email stub] %s -> %s | subject=%r (SMTP not configured)",
                    trigger_event, recipient_email, subject,
                )
                return

            msg = EmailMessage()
            msg["Subject"] = subject
            from_addr = f"{cfg.from_name} <{cfg.from_email}>" if cfg.from_name else cfg.from_email
            msg["From"] = from_addr
            msg["To"] = recipient_email
            msg.set_content("This message requires an HTML-capable email client.")
            msg.add_alternative(body_html, subtype="html")

            with smtplib.SMTP(cfg.host, cfg.port) as smtp:
                if cfg.use_tls:
                    smtp.starttls()
                if cfg.username and cfg.password_enc:
                    smtp.login(cfg.username, cfg.password_enc)
                smtp.send_message(msg)
            logger.info("Sent %s email to %s", trigger_event, recipient_email)
        except Exception:  # noqa: BLE001 — non-critical path; never break the caller.
            logger.exception("Failed to send %s email to %s", trigger_event, recipient_email)
