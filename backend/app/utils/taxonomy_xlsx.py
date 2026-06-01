"""Excel (.xlsx) helpers for the skill-taxonomy import/export (SKL-04, openpyxl).

One flat sheet, one row per skillset:
  career_name | department_name | skillset_name | description | level_1..level_5
"""
import io

from openpyxl import Workbook, load_workbook

COLUMNS = [
    "career_name", "department_name", "skillset_name", "description",
    "level_1", "level_2", "level_3", "level_4", "level_5",
]
MAX_IMPORT_ROWS = 10_000


def build_template() -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "skillsets"
    ws.append(COLUMNS)
    # One example row to show the expected shape.
    ws.append(["Engineering", "Frontend", "React", "Frontend library",
               "Novice", "Basic", "Competent", "Proficient", "Expert"])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def build_export(rows: list[dict]) -> bytes:
    """rows: [{career, department, skillset, description, levels:[5]}]."""
    wb = Workbook()
    ws = wb.active
    ws.title = "skillsets"
    ws.append(COLUMNS)
    for r in rows:
        levels = (r.get("levels") or []) + [""] * 5
        ws.append([
            r.get("career", ""), r.get("department", ""), r.get("skillset", ""),
            r.get("description", "") or "", *levels[:5],
        ])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def parse_import(data: bytes) -> list[dict]:
    """Parse uploaded .xlsx into row dicts (1-based row numbers incl. header).

    Returns [{row, career, department, skillset, description, levels:[5]}].
    Raises ValueError on a malformed header or too many rows.
    """
    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    ws = wb.active
    rows_iter = ws.iter_rows(values_only=True)
    try:
        header = next(rows_iter)
    except StopIteration:
        raise ValueError("The file is empty.")
    norm = [str(c).strip().lower() if c is not None else "" for c in header]
    if norm[: len(COLUMNS)] != COLUMNS:
        raise ValueError("Missing or invalid header row. Download the template.")

    out: list[dict] = []
    for idx, raw in enumerate(rows_iter, start=2):
        if raw is None or all(c is None or str(c).strip() == "" for c in raw):
            continue  # skip blank lines
        cells = list(raw) + [None] * len(COLUMNS)
        out.append({
            "row": idx,
            "career": (cells[0] or "").strip() if cells[0] else "",
            "department": (cells[1] or "").strip() if cells[1] else "",
            "skillset": (cells[2] or "").strip() if cells[2] else "",
            "description": (cells[3] or "").strip() if cells[3] else "",
            "levels": [(cells[4 + i] or "").strip() if cells[4 + i] else "" for i in range(5)],
        })
        if len(out) > MAX_IMPORT_ROWS:
            raise ValueError(f"Too many rows (max {MAX_IMPORT_ROWS}).")
    return out
