"""Password policy validator (plan.md): 8-32 chars, >=1 uppercase, >=1 digit,
>=1 special character. Raises ApiException(400) listing what's missing.

Also generates policy-compliant temporary passwords for admin-created accounts (USM-05).
"""
import re
import secrets

from app.core.exceptions import ApiException

_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"  # no I/O to avoid look-alikes
_LOWER = "abcdefghijkmnpqrstuvwxyz"
_DIGITS = "23456789"
_SPECIAL = "!@#$%^&*"
_ALL = _UPPER + _LOWER + _DIGITS + _SPECIAL


def generate_temp_password(length: int = 12) -> str:
    """A random password guaranteed to satisfy validate_password (1 of each class)."""
    length = max(length, 8)
    chars = [
        secrets.choice(_UPPER),
        secrets.choice(_LOWER),
        secrets.choice(_DIGITS),
        secrets.choice(_SPECIAL),
    ]
    chars += [secrets.choice(_ALL) for _ in range(length - len(chars))]
    # Shuffle so the guaranteed classes aren't always in the first 4 positions.
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


def validate_password(password: str) -> None:
    errors: list[str] = []
    if not 8 <= len(password) <= 32:
        errors.append("8-32 characters")
    if not re.search(r"[A-Z]", password):
        errors.append("1 uppercase letter")
    if not re.search(r"\d", password):
        errors.append("1 digit")
    if not re.search(r"[^A-Za-z0-9]", password):
        errors.append("1 special character")
    if errors:
        # 422 Unprocessable Entity — matches API_CONTRACT.md §1 (reset-password weak pw).
        raise ApiException(422, "Password must have: " + ", ".join(errors), "WEAK_PASSWORD")
