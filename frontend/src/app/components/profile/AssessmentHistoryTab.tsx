// AUT-09 · My Assessment History
// GET /api/profile/me/assessments → PageResponse<AssessmentHistoryResponse>
// Fields: skill (not skillName), department (not departmentName), items/totalElements/size.
import { useState, useEffect, useCallback } from "react";
import { ChevronDown, ChevronUp, RotateCcw, ClipboardList } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Theme } from "../../theme";
import { FONT_SANS, FONT_MONO } from "../../theme";
import { getAssessmentHistory } from "../../../services/profile";
import type { AssessmentHistoryItem } from "../../../types/profile";
import { ApiError } from "../../../lib/api/client";

interface AssessmentHistoryTabProps {
  t: Theme;
}

function ScoreChip({ score, variant }: { score: number; variant: "self" | "manager" }) {
  const colors = {
    self: { bg: "rgba(37,99,235,0.08)", color: "#2563EB", border: "rgba(37,99,235,0.2)" },
    manager: { bg: "rgba(16,185,129,0.08)", color: "#10B981", border: "rgba(16,185,129,0.2)" },
  }[variant];
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 10,
      background: colors.bg, color: colors.color, border: `1px solid ${colors.border}`,
      fontSize: 11, fontFamily: FONT_MONO, fontWeight: 600,
    }}>
      {score}
    </span>
  );
}

function ManagerScoreCell({ score, t }: { score: number | null; t: Theme }) {
  if (score === null) {
    return (
      <span
        title="Awaiting manager review."
        style={{ fontSize: 13, color: t.textMuted, cursor: "help" }}
      >
        —
      </span>
    );
  }
  return <ScoreChip score={score} variant="manager" />;
}

function SkeletonRow({ t }: { t: Theme }) {
  return (
    <tr>
      {[140, 100, 60, 60, 90].map((w, i) => (
        <td key={i} style={{ padding: "14px 16px" }}>
          <div style={{ height: 13, width: w, borderRadius: 4, background: "rgba(148,163,184,0.15)", animation: "pulse 2s infinite" }} />
        </td>
      ))}
    </tr>
  );
}

export function AssessmentHistoryTab({ t }: AssessmentHistoryTabProps) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AssessmentHistoryItem[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);

  const load = useCallback((p: number) => {
    setLoading(true);
    setError(null);
    getAssessmentHistory(p)
      .then((res) => {
        // res: AssessmentHistoryPage — { items, page, size, totalElements, totalPages }
        setItems(res.items);
        setTotalElements(res.totalElements);
        setTotalPages(res.totalPages);
        setPage(res.page);
      })
      .catch((err) => {
        const msg = err instanceof ApiError ? err.message : "Failed to load assessment history.";
        setError(msg);
        toast.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(1); }, [load]);

  const pageSize = 20;
  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalElements);

  // Empty state
  if (!loading && !error && totalElements === 0) {
    return (
      <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "60px 24px", textAlign: "center", fontFamily: FONT_SANS }}>
        <ClipboardList size={36} color={t.textMuted} strokeWidth={1} style={{ marginBottom: 16 }} />
        <div style={{ fontSize: 14, color: t.text, fontWeight: 500, marginBottom: 8 }}>No assessments yet</div>
        <div style={{ fontSize: 13, color: t.textSecondary, maxWidth: 340, margin: "0 auto" }}>
          You don't have any assessments yet. Your manager will start one soon.
        </div>
      </div>
    );
  }

  return (
    <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden", fontFamily: FONT_SANS }}>
      {/* Header */}
      <div style={{ padding: "16px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ClipboardList size={15} strokeWidth={1.5} color={t.accent} />
          <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>Assessment History</span>
        </div>
        {!loading && !error && totalElements > 0 && (
          <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted }}>
            Showing {startItem}–{endItem} of {totalElements} assessments
          </span>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div style={{ padding: "24px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 13, color: "#EF4444" }}>{error}</div>
          <button
            onClick={() => load(page)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 16px", border: `1px solid ${t.border}`, borderRadius: 7, background: "transparent", cursor: "pointer", fontSize: 12, color: t.textSecondary, fontFamily: FONT_SANS }}
          >
            <RotateCcw size={13} /> Retry
          </button>
        </div>
      )}

      {/* Table */}
      {!error && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${t.border}` }}>
                {["Skill", "Department", "Self Score", "Manager Score", "Date"].map((h) => (
                  <th key={h} style={{
                    padding: "10px 16px", textAlign: "left", fontSize: 11,
                    fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500,
                    textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} t={t} />)
                : items.map((item) => {
                  const expanded = expandedRow === item.id;
                  return (
                    <>
                      <tr
                        key={item.id}
                        onClick={() => setExpandedRow(expanded ? null : item.id)}
                        style={{ borderBottom: `1px solid ${t.border}`, cursor: "pointer", background: expanded ? t.accentBg : "transparent", transition: "background 100ms" }}
                        onMouseEnter={(e) => { if (!expanded) (e.currentTarget as HTMLTableRowElement).style.background = t.cardHover; }}
                        onMouseLeave={(e) => { if (!expanded) (e.currentTarget as HTMLTableRowElement).style.background = "transparent"; }}
                      >
                        <td style={{ padding: "14px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {expanded
                              ? <ChevronUp size={13} color={t.accent} strokeWidth={1.5} />
                              : <ChevronDown size={13} color={t.textMuted} strokeWidth={1.5} />}
                            {/* API field: "skill" */}
                            <span style={{ fontSize: 13, fontWeight: 500, color: t.text }}>{item.skill}</span>
                          </div>
                        </td>
                        {/* API field: "department" (nullable) */}
                        <td style={{ padding: "14px 16px", fontSize: 12, color: t.textSecondary }}>{item.department ?? "—"}</td>
                        <td style={{ padding: "14px 16px" }}>
                          {item.selfScore != null ? <ScoreChip score={item.selfScore} variant="self" /> : <span style={{ color: t.textMuted }}>—</span>}
                        </td>
                        <td style={{ padding: "14px 16px" }}>
                          <ManagerScoreCell score={item.managerScore} t={t} />
                        </td>
                        <td style={{ padding: "14px 16px", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, whiteSpace: "nowrap" }}>
                          {item.assessedAt ? format(new Date(item.assessedAt), "MMM d, yyyy") : "—"}
                        </td>
                      </tr>
                      {/* Accordion — manager note */}
                      {expanded && (
                        <tr key={`${item.id}-note`} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td colSpan={5} style={{ padding: "12px 16px 16px 44px", background: t.accentBg }}>
                            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 }}>
                              Manager Note
                            </div>
                            {item.managerNote ? (
                              <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6 }}>{item.managerNote}</div>
                            ) : (
                              <div style={{ fontSize: 13, color: t.textMuted, fontStyle: "italic" }}>No note from manager.</div>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && totalPages > 1 && (
        <div style={{ padding: "14px 20px", borderTop: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textMuted }}>Page {page} of {totalPages}</span>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={() => load(page - 1)}
              disabled={page <= 1}
              style={{ padding: "5px 12px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: page <= 1 ? "not-allowed" : "pointer", fontSize: 12, color: page <= 1 ? t.textMuted : t.textSecondary, fontFamily: FONT_SANS }}
            >
              Previous
            </button>
            <button
              onClick={() => load(page + 1)}
              disabled={page >= totalPages}
              style={{ padding: "5px 12px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: page >= totalPages ? "not-allowed" : "pointer", fontSize: 12, color: page >= totalPages ? t.textMuted : t.textSecondary, fontFamily: FONT_SANS }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
