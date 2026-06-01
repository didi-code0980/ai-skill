"""Small display helpers shared by response builders."""


def initials(full_name: str | None) -> str:
    """First letters of the first two name tokens, uppercased (e.g. "Minh Tuan" -> "MT")."""
    if not full_name:
        return "?"
    tokens = full_name.split()
    if not tokens:
        return "?"
    if len(tokens) == 1:
        return tokens[0][0].upper()
    return (tokens[0][0] + tokens[1][0]).upper()


def user_code(user_id: int) -> str:
    """Human display id derived from the numeric key (e.g. 1 -> "USR-001")."""
    return f"USR-{user_id:03d}"
