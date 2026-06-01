import { useState, type ComponentType } from "react";
import { FileText, Link, Video, Plus, Bell } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedLibrary, seedMyAssignments, seedTeamProgress } from "../../services/documents";
import { MockBadge } from "./MockBadge";

const TYPE_ICON: Record<string, ComponentType<{ size: number; strokeWidth: number; color?: string }>> = {
  PDF: FileText, LINK: Link, VIDEO: Video
};
const TYPE_COLOR: Record<string, string> = { PDF: "#EF4444", LINK: "#2563EB", VIDEO: "#F59E0B" };
const TYPE_BG: Record<string, string> = { PDF: "rgba(239,68,68,0.1)", LINK: "rgba(37,99,235,0.08)", VIDEO: "rgba(245,158,11,0.1)" };

const LIBRARY = seedLibrary();
const MY_ASSIGNMENTS = seedMyAssignments();
const TEAM_PROGRESS = seedTeamProgress();

const STATUS_STYLES: Record<string, { color: string; bg: string; border: string }> = {
  "PENDING": { color: "#71717A", bg: "rgba(113,113,122,0.1)", border: "rgba(113,113,122,0.25)" },
  "IN PROGRESS": { color: "#2563EB", bg: "rgba(37,99,235,0.08)", border: "rgba(37,99,235,0.2)" },
  "COMPLETE": { color: "#10B981", bg: "rgba(16,185,129,0.1)", border: "rgba(16,185,129,0.25)" },
};

export function Documents({ t }: { t: Theme }) {
  const [tab, setTab] = useState<"mine" | "library" | "team">("mine");

  return (
    <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>DOC · Documents</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Upskill Documents</h1>
              <MockBadge feature="documents" />
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary }}>Library · assignments · team progress</p>
          </div>
          <button style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>
            <Plus size={14} strokeWidth={2} /> Add document
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, borderBottom: `1px solid ${t.border}`, marginBottom: 24 }}>
        {[["mine", "My Upskill"], ["library", "Library"], ["team", "Team Progress"]].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id as "mine" | "library" | "team")}
            style={{
              padding: "8px 16px", background: "none", border: "none", cursor: "pointer",
              fontSize: 13, fontWeight: 500, color: tab === id ? t.accent : t.textSecondary,
              borderBottom: tab === id ? `2px solid ${t.accent}` : "2px solid transparent",
              marginBottom: -1, fontFamily: FONT_SANS, transition: "all 120ms"
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "mine" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {MY_ASSIGNMENTS.map(a => {
            const ss = STATUS_STYLES[a.status] || STATUS_STYLES["PENDING"];
            const Icon = TYPE_ICON[a.type];
            return (
              <div key={a.id} style={{
                border: `1px solid ${a.urgent ? "rgba(239,68,68,0.4)" : t.border}`,
                borderRadius: 12, background: t.card, padding: "18px 22px"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <div style={{ width: 38, height: 38, borderRadius: 10, background: TYPE_BG[a.type], border: `1px solid ${TYPE_COLOR[a.type]}40`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Icon size={17} strokeWidth={1.5} color={TYPE_COLOR[a.type]} />
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 5 }}>{a.title}</div>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                        {a.skillsets.map(s => (
                          <span key={s} style={{ fontSize: 11, fontFamily: FONT_MONO, padding: "2px 7px", border: `1px solid ${t.border}`, borderRadius: 12, color: t.textSecondary }}>{s}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: 11, padding: "3px 9px", borderRadius: 12, background: ss.bg, color: ss.color, border: `1px solid ${ss.border}`, fontFamily: FONT_MONO, flexShrink: 0 }}>
                    {a.status}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, fontFamily: FONT_MONO, color: a.urgent ? "#EF4444" : t.textMuted }}>
                    {a.urgent ? "⚠ Overdue · " : "Due "}{a.deadline}
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    {a.status === "PENDING" && (
                      <button style={{ padding: "6px 12px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "pointer", fontSize: 12, color: t.textSecondary, fontFamily: FONT_SANS }}>
                        Start
                      </button>
                    )}
                    <button style={{ padding: "6px 14px", border: "none", borderRadius: 6, background: t.accent, cursor: "pointer", fontSize: 12, color: "#fff", fontFamily: FONT_SANS, fontWeight: 500 }}>
                      Mark Complete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "library" && (
        <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: t.bg }}>
                {["Type", "Title", "Skillsets", "Author", "Date", "Assigned", ""].map(h => (
                  <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LIBRARY.map((doc, i) => {
                const Icon = TYPE_ICON[doc.type];
                return (
                  <tr key={doc.id} style={{ borderBottom: i < LIBRARY.length - 1 ? `1px solid ${t.border}` : "none" }}>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ width: 30, height: 30, borderRadius: 7, background: TYPE_BG[doc.type], display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon size={14} strokeWidth={1.5} color={TYPE_COLOR[doc.type]} />
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 13, fontWeight: 500 }}>{doc.title}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 4 }}>
                        {doc.skillsets.map(s => <span key={s} style={{ fontSize: 10, fontFamily: FONT_MONO, padding: "2px 6px", border: `1px solid ${t.border}`, borderRadius: 10, color: t.textSecondary }}>{s}</span>)}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 12, color: t.textSecondary }}>{doc.author}</td>
                    <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{doc.date}</td>
                    <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600 }}>{doc.assigned}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <button style={{ padding: "5px 12px", border: `1px solid ${t.accentBorder}`, borderRadius: 6, background: t.accentBg, cursor: "pointer", fontSize: 12, color: t.accent, fontFamily: FONT_SANS, fontWeight: 500 }}>
                        Assign
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === "team" && (
        <div>
          <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
            {[["Team avg", "62%", "+12% vs last month"], ["Completed", "10/16", ""], ["Overdue", "2", ""]].map(([label, val, sub]) => (
              <div key={label} style={{ flex: 1, border: `1px solid ${t.border}`, borderRadius: 12, padding: "20px", background: t.card }}>
                <div style={{ fontSize: 12, color: t.textSecondary, marginBottom: 8 }}>{label}</div>
                <div style={{ fontSize: 26, fontWeight: 700, fontFamily: FONT_MONO, color: t.text }}>{val}</div>
                {sub && <div style={{ fontSize: 12, color: t.accent, marginTop: 4 }}>↑ {sub}</div>}
              </div>
            ))}
          </div>

          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: `1px solid ${t.border}`, fontSize: 13, fontWeight: 600 }}>DOC-06 · Per-member Progress</div>
            {TEAM_PROGRESS.map((m, i) => {
              const pct = (m.done / m.total) * 100;
              return (
                <div key={m.name} style={{ padding: "14px 20px", borderBottom: i < TEAM_PROGRESS.length - 1 ? `1px solid ${t.border}` : "none", display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 9, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>
                    {m.initials}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 7 }}>{m.name}</div>
                    <div style={{ height: 8, background: t.bg, borderRadius: 4, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                      <div style={{ height: "100%", background: pct === 100 ? "#10B981" : t.accent, borderRadius: 4, width: `${pct}%`, transition: "width 400ms ease" }} />
                    </div>
                  </div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: pct === 100 ? "#10B981" : t.text, minWidth: 48, textAlign: "right" }}>
                    {m.done}/{m.total}
                  </div>
                  <button title="Send reminder" style={{ padding: "6px 8px", border: `1px solid ${t.border}`, borderRadius: 7, background: "transparent", cursor: "pointer", color: t.textSecondary, display: "flex" }}>
                    <Bell size={13} strokeWidth={1.5} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
