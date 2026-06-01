"""Manager-score precedence — one rule in one place (HLD §9).

`score = COALESCE(manager_score, self_score)`; `source` flags where it came from so
the UI can show the origin. Applied wherever a single skill score is displayed.
"""

SOURCE_MANAGER = "MANAGER"
SOURCE_SELF = "SELF"


def resolve_score(self_score: int | None, manager_score: int | None) -> tuple[int | None, str | None]:
    """Return (effective_score, source). Manager wins; self is the fallback."""
    if manager_score is not None:
        return manager_score, SOURCE_MANAGER
    if self_score is not None:
        return self_score, SOURCE_SELF
    return None, None
