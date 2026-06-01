import { useState } from "react";
import { Download, Filter, Star, X } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedMembers, seedSkills, seedScores } from "../../services/matrix";
import { MockBadge } from "./MockBadge";

const MEMBERS = seedMembers();
const SKILLS = seedSkills();
const SCORES = seedScores();

const LEVEL_LABELS: Record<number, string> = { 1: "Beginner", 2: "Basic", 3: "Intermediate", 4: "Advanced", 5: "Expert" };

function cellStyle(score: number, t: Theme) {
  if (score >= 4) return { bg: t.accentBg, color: t.accent, border: t.accentBorder };
  if (score === 3) return { bg: `rgba(100,116,139,0.08)`, color: "#64748B", border: "rgba(100,116,139,0.2)" };
  if (score === 2) return { bg: t.bg, color: t.textSecondary, border: t.border };
  return { bg: t.bg, color: t.textMuted, border: t.border };
}

type CellDetail = { member: typeof MEMBERS[0]; skill: string; data: { self: number; manager: number | null } };

export function TeamMatrix({ t }: { t: Theme }) {
  const [minLevel, setMinLevel] = useState(0);
  const [selected, setSelected] = useState<CellDetail | null>(null);
  const [reviewScore, setReviewScore] = useState(0);

  return (
    <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>DSH-02</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: t.text, margin: 0 }}>Team Skill Matrix</h1>
          <MockBadge feature="dashboard" />
        </div>
        <p style={{ fontSize: 13, color: t.textSecondary }}>Platform Engineering · 5 members · Updated 2026-05-28</p>
      </div>

      {/* Toolbar */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20, alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, border: `1px solid ${t.border}`, borderRadius: 8, padding: "7px 12px", background: t.card }}>
          <Filter size={13} strokeWidth={1.5} color={t.textSecondary} />
          <span style={{ fontSize: 13, color: t.textSecondary }}>Min level:</span>
          <select
            value={minLevel}
            onChange={e => setMinLevel(Number(e.target.value))}
            style={{ border: "none", background: "transparent", fontSize: 13, color: t.text, cursor: "pointer", fontFamily: FONT_SANS, outline: "none" }}
          >
            <option value={0}>All levels</option>
            <option value={2}>≥ Basic (2)</option>
            <option value={3}>≥ Intermediate (3)</option>
            <option value={4}>≥ Advanced (4)</option>
          </select>
        </div>
        <div style={{ flex: 1 }} />
        <button style={{
          display: "flex", alignItems: "center", gap: 6, border: `1px solid ${t.border}`, borderRadius: 8,
          padding: "7px 14px", background: t.card, cursor: "pointer", fontSize: 13, color: t.text, fontFamily: FONT_SANS
        }}>
          <Download size={13} strokeWidth={1.5} /> Export
        </button>
      </div>

      {/* Table */}
      <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${t.border}`, background: t.bg }}>
              <th style={{ padding: "12px 20px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, minWidth: 200, borderTopLeftRadius: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Member
              </th>
              {SKILLS.map(s => (
                <th key={s} style={{ padding: "12px 12px", textAlign: "center", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 400, minWidth: 110, textTransform: "uppercase", letterSpacing: "0.04em" }}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MEMBERS.map((m, mi) => (
              <tr key={m.id} style={{ borderBottom: mi < MEMBERS.length - 1 ? `1px solid ${t.border}` : "none" }}>
                <td style={{ padding: "12px 20px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: 8, background: t.accentBg,
                      border: `1px solid ${t.accentBorder}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 11, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0
                    }}>
                      {m.initials}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{m.name}</div>
                      <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>{m.role}</div>
                    </div>
                  </div>
                </td>
                {SKILLS.map(skill => {
                  const data = SCORES[m.id]?.[skill];
                  const displayScore = data ? (data.manager ?? data.self) : 0;
                  const isMgr = data?.manager != null;
                  if (!data || (minLevel > 0 && displayScore < minLevel)) {
                    return (
                      <td key={skill} style={{ padding: "8px 12px", textAlign: "center" }}>
                        <span style={{ color: t.border, fontSize: 14 }}>—</span>
                      </td>
                    );
                  }
                  const cs = cellStyle(displayScore, t);
                  return (
                    <td key={skill} style={{ padding: "8px 12px", textAlign: "center" }}>
                      <button
                        onClick={() => { setSelected({ member: m, skill, data }); setReviewScore(data.manager ?? data.self); }}
                        style={{
                          display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4,
                          padding: "5px 12px", background: cs.bg,
                          border: `1px solid ${cs.border}`,
                          borderRadius: 20, cursor: "pointer", transition: "all 100ms",
                          fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: cs.color, minWidth: 52
                        }}
                      >
                        {displayScore}
                        {isMgr && <Star size={9} strokeWidth={0} fill={cs.color} />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Legend */}
        <div style={{ padding: "12px 20px", borderTop: `1px solid ${t.border}`, display: "flex", gap: 16, alignItems: "center", background: t.bg }}>
          <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase" }}>Legend:</span>
          {[{ n: 5, l: "Expert" }, { n: 4, l: "Advanced" }, { n: 3, l: "Intermediate" }, { n: 2, l: "Basic" }, { n: 1, l: "Beginner" }].map(({ n, l }) => {
            const cs = cellStyle(n, t);
            return (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 22, height: 16, background: cs.bg, border: `1px solid ${cs.border}`, borderRadius: 4 }} />
                <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textSecondary }}>{n} {l}</span>
              </div>
            );
          })}
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <Star size={10} fill={t.accent} color={t.accent} />
            <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textSecondary }}>Manager score</span>
          </div>
        </div>
      </div>

      {/* Review panel */}
      {selected && (
        <div style={{
          position: "fixed", right: 0, top: 0, bottom: 0, width: 380,
          background: t.card, borderLeft: `1px solid ${t.border}`, zIndex: 100,
          display: "flex", flexDirection: "column"
        }}>
          <div style={{ padding: "20px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 4, textTransform: "uppercase" }}>SKL-06 · Manager Review</div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{selected.skill}</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: t.bg, border: `1px solid ${t.border}`, borderRadius: 8, cursor: "pointer", color: t.textSecondary, padding: 6, display: "flex" }}>
              <X size={15} strokeWidth={1.5} />
            </button>
          </div>

          <div style={{ padding: "24px", flex: 1, overflowY: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24, padding: "14px 16px", border: `1px solid ${t.border}`, borderRadius: 10, background: t.bg }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO }}>
                {selected.member.initials}
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{selected.member.name}</div>
                <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>{selected.member.role}</div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
              <div style={{ flex: 1, padding: "14px 16px", border: `1px solid ${t.border}`, borderRadius: 10, background: t.bg }}>
                <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO, textTransform: "uppercase", marginBottom: 6 }}>Self</div>
                <div style={{ fontSize: 28, fontWeight: 600, fontFamily: FONT_MONO, color: t.textSecondary }}>{selected.data.self}</div>
                <div style={{ fontSize: 11, color: t.textMuted }}>{LEVEL_LABELS[selected.data.self]}</div>
              </div>
              <div style={{ flex: 1, padding: "14px 16px", border: `1px solid ${t.accentBorder}`, borderRadius: 10, background: t.accentBg }}>
                <div style={{ fontSize: 11, color: t.accent, fontFamily: FONT_MONO, textTransform: "uppercase", marginBottom: 6 }}>Manager ★</div>
                <div style={{ fontSize: 28, fontWeight: 600, fontFamily: FONT_MONO, color: t.accent }}>{selected.data.manager ?? "—"}</div>
                <div style={{ fontSize: 11, color: t.accent }}>{selected.data.manager ? LEVEL_LABELS[selected.data.manager] : "Not reviewed"}</div>
              </div>
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>Set review score</div>
              <div style={{ display: "flex", gap: 8 }}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    onClick={() => setReviewScore(n)}
                    style={{
                      flex: 1, padding: "12px 0", border: `1px solid ${reviewScore === n ? t.accent : t.border}`,
                      background: reviewScore === n ? t.accent : t.bg,
                      color: reviewScore === n ? "#fff" : t.textSecondary,
                      borderRadius: 8, cursor: "pointer", fontFamily: FONT_MONO, fontSize: 15, fontWeight: 600, transition: "all 120ms"
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {reviewScore > 0 && (
                <div style={{ marginTop: 8, fontSize: 12, color: t.accent, fontFamily: FONT_MONO }}>{LEVEL_LABELS[reviewScore]}</div>
              )}
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>Manager note</div>
              <textarea
                placeholder="Add an observation or rationale..."
                style={{
                  width: "100%", padding: "10px 12px", border: `1px solid ${t.border}`, borderRadius: 8,
                  resize: "vertical", minHeight: 88, fontSize: 13, color: t.text,
                  fontFamily: FONT_SANS, boxSizing: "border-box" as const, outline: "none", background: t.bg
                }}
                onFocus={e => e.target.style.borderColor = t.accent}
                onBlur={e => e.target.style.borderColor = t.border}
              />
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button style={{ flex: 1, padding: "10px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>
                Save & next →
              </button>
              <button onClick={() => setSelected(null)} style={{ padding: "10px 16px", background: t.bg, color: t.textSecondary, border: `1px solid ${t.border}`, borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
