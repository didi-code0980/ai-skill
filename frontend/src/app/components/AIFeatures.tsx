import { useState } from "react";
import { Send, Sparkles, BarChart2, Users, FileText, Brain } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedChat, seedMatchResults, seedGapBars } from "../../services/ai";
import { MockBadge } from "./MockBadge";

const CHAT = seedChat();
const MATCH_RESULTS = seedMatchResults();
const GAP_BARS = seedGapBars();

const SEV = {
  LOW: { color: "#10B981", bg: "rgba(16,185,129,0.1)", border: "rgba(16,185,129,0.3)" },
  MED: { color: "#F59E0B", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.3)" },
  HIGH: { color: "#EF4444", bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.3)" }
};

type SubPage = "chat" | "matching" | "gap" | "jd";

export function AIFeatures({ t, subPage }: { t: Theme; subPage: SubPage }) {
  const [input, setInput] = useState("");

  return (
    <div style={{ height: "calc(100vh - 52px)", display: "flex", flexDirection: "column", fontFamily: FONT_SANS, color: t.text }}>

      {subPage === "chat" && (
        <>
          <div style={{ padding: "16px 24px", borderBottom: `1px solid ${t.border}`, background: t.card, display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Brain size={14} color={t.accent} strokeWidth={1.5} />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Manager Intelligence Chat</div>
                <MockBadge feature="ai" />
              </div>
              <div style={{ fontSize: 12, color: t.textSecondary }}>Scoped to Platform Engineering</div>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
            {CHAT.map((msg, i) => (
              <div key={i} style={{ marginBottom: 20, display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                {msg.role === "user" ? (
                  <div style={{ maxWidth: "60%", padding: "10px 16px", background: t.accent, color: "#fff", borderRadius: 12, borderBottomRightRadius: 4, fontSize: 13 }}>
                    {msg.text}
                  </div>
                ) : (
                  <div style={{ maxWidth: "82%", border: `1px solid ${t.border}`, borderRadius: 12, borderBottomLeftRadius: 4, background: t.card, overflow: "hidden" }}>
                    <div style={{ padding: "8px 14px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 6, background: t.bg }}>
                      <Sparkles size={12} color={t.accent} />
                      <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.accent }}>AI · Verify before acting</span>
                    </div>
                    {msg.table && (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ borderCollapse: "collapse", width: "100%" }}>
                          <thead>
                            <tr style={{ background: t.bg, borderBottom: `1px solid ${t.border}` }}>
                              {msg.table.headers.map(h => (
                                <th key={h} style={{ padding: "8px 14px", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textAlign: "left", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {msg.table.rows.map((row, ri) => (
                              <tr key={ri} style={{ borderBottom: ri < msg.table!.rows.length - 1 ? `1px solid ${t.border}` : "none" }}>
                                {row.map((cell, ci) => (
                                  <td key={ci} style={{ padding: "8px 14px", fontSize: 12, fontFamily: ci >= 2 ? FONT_MONO : FONT_SANS, color: cell.includes("HIGH") ? "#EF4444" : cell.includes("MED") ? "#F59E0B" : t.text }}>{cell}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {msg.path && (
                      <div style={{ padding: "14px" }}>
                        {msg.path.map(step => (
                          <div key={step.step} style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                            <div style={{ width: 24, height: 24, borderRadius: 8, border: `1px solid ${t.accentBorder}`, background: t.accentBg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>{step.step}</div>
                            <div>
                              <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 3 }}>{step.title}</div>
                              <div style={{ fontSize: 11, color: t.textSecondary, lineHeight: 1.4 }}>{step.why}</div>
                              <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.accent, marginTop: 3 }}>{step.doc} · {step.type}</div>
                            </div>
                          </div>
                        ))}
                        <button style={{ marginTop: 4, padding: "7px 14px", background: t.accent, color: "#fff", border: "none", borderRadius: 7, cursor: "pointer", fontSize: 12, fontFamily: FONT_SANS, fontWeight: 500 }}>
                          Assign all steps →
                        </button>
                      </div>
                    )}
                    {msg.note && (
                      <div style={{ padding: "8px 14px", borderTop: `1px solid ${t.border}`, fontSize: 11, color: t.textMuted, fontStyle: "italic", fontFamily: FONT_MONO }}>{msg.note}</div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ padding: "14px 24px", borderTop: `1px solid ${t.border}`, flexShrink: 0 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                value={input} onChange={e => setInput(e.target.value)}
                placeholder="Ask about your team's skills, gaps, or project fit…"
                style={{ flex: 1, padding: "10px 14px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT_SANS, color: t.text, outline: "none", background: t.card }}
                onFocus={e => e.target.style.borderColor = t.accent}
                onBlur={e => e.target.style.borderColor = t.border}
              />
              <button style={{ padding: "10px 14px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", display: "flex" }}>
                <Send size={15} strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </>
      )}

      {subPage === "matching" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Users size={14} color={t.accent} strokeWidth={1.5} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Resource Matching</h2>
                <MockBadge feature="ai" />
              </div>
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary }}>Best fit for: E-Commerce Platform · Required: React ≥L3, Node.js ≥L3, PostgreSQL ≥L3, REST API ≥L4</p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {MATCH_RESULTS.map((m, ri) => (
              <div key={m.name} style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "18px 22px", display: "flex", gap: 16, alignItems: "center" }}>
                <div style={{ fontSize: 14, fontFamily: FONT_MONO, fontWeight: 700, color: t.textMuted, width: 24, textAlign: "center", flexShrink: 0 }}>#{ri + 1}</div>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>{m.initials}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{m.name}</div>
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    {m.matched.map(s => (
                      <span key={s} style={{ fontSize: 11, fontFamily: FONT_MONO, padding: "2px 8px", borderRadius: 12, background: "rgba(16,185,129,0.1)", color: "#10B981", border: "1px solid rgba(16,185,129,0.3)" }}>✓ {s}</span>
                    ))}
                    {m.missing.map(s => (
                      <span key={s} style={{ fontSize: 11, fontFamily: FONT_MONO, padding: "2px 8px", borderRadius: 12, background: "rgba(239,68,68,0.1)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.3)" }}>✕ {s}</span>
                    ))}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 24, fontWeight: 700, fontFamily: FONT_MONO, color: m.match >= 80 ? "#10B981" : t.accent }}>{m.match}%</div>
                  <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted }}>MATCH</div>
                </div>
                <button style={{ padding: "8px 16px", border: "none", borderRadius: 8, background: t.accent, color: "#fff", cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500, flexShrink: 0 }}>
                  Assign →
                </button>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: t.textMuted, display: "flex", alignItems: "center", gap: 5 }}>
            <Sparkles size={12} color={t.accent} /> Uses manager-scored assessments with self-score fallback
          </div>
        </div>
      )}

      {subPage === "gap" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <BarChart2 size={14} color={t.accent} strokeWidth={1.5} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Skill Gap Analysis</h2>
                <MockBadge feature="ai" />
              </div>
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary }}>Team: Platform Engineering · Current vs position requirements · 2026-05-28</p>
          </div>
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, marginBottom: 16, overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: `1px solid ${t.border}`, fontSize: 13, fontWeight: 600 }}>Skill Gaps by Severity</div>
            {GAP_BARS.map((g, i) => {
              const s = SEV[g.severity as keyof typeof SEV];
              return (
                <div key={g.skill} style={{ padding: "16px 20px", borderBottom: i < GAP_BARS.length - 1 ? `1px solid ${t.border}` : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{g.skill}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textSecondary }}>{g.current.toFixed(1)} → {g.target}</span>
                      <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 12, background: s.bg, color: s.color, border: `1px solid ${s.border}`, fontFamily: FONT_MONO, fontWeight: 500 }}>{g.severity}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <div style={{ flex: 1, height: 8, background: t.bg, borderRadius: 4, border: `1px solid ${t.border}`, overflow: "hidden", position: "relative" }}>
                      <div style={{ height: "100%", background: t.accent, borderRadius: 4, width: `${(g.current / 5) * 100}%` }} />
                      <div style={{ position: "absolute", top: 0, bottom: 0, width: 2, background: t.text, left: `${(g.target / 5) * 100}%`, transform: "translateX(-50%)", opacity: 0.4 }} />
                    </div>
                    <button style={{ padding: "5px 12px", border: `1px solid ${t.accentBorder}`, borderRadius: 6, background: t.accentBg, cursor: "pointer", fontSize: 11, color: t.accent, fontFamily: FONT_SANS, fontWeight: 500, whiteSpace: "nowrap" }}>
                      Recommend learning →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ padding: "14px 18px", border: `1px solid ${t.accentBorder}`, borderRadius: 10, background: t.accentBg, display: "flex", gap: 10, alignItems: "flex-start" }}>
            <span style={{ marginTop: 1, flexShrink: 0 }}><Sparkles size={14} color={t.accent} /></span>
            <div style={{ fontSize: 13, color: t.textSecondary, lineHeight: 1.5 }}>
              <strong style={{ color: t.text }}>AI Summary:</strong> DevOps / K8s represents the highest team-wide gap (+1.5 avg) with 4 of 5 members below the required L3 threshold. Recommend prioritizing K8s for Application Developers (DOC-002) as a team assignment.
            </div>
          </div>
        </div>
      )}

      {subPage === "jd" && (
        <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <FileText size={14} color={t.accent} strokeWidth={1.5} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>JD Analyzer</h2>
                <MockBadge feature="ai" />
              </div>
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary }}>Paste a job description to extract skills, match candidates, and plan resources.</p>
          </div>
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "24px", marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 12 }}>Paste JD text</div>
            <textarea
              defaultValue="Senior Full-Stack Engineer — E-Commerce Platform. We're looking for an experienced engineer. Requirements: 4+ years with React/Next.js, strong TypeScript, PostgreSQL at production scale, familiarity with Docker/K8s."
              style={{ width: "100%", padding: "12px 14px", border: `1px solid ${t.border}`, borderRadius: 8, minHeight: 110, fontSize: 13, fontFamily: FONT_SANS, color: t.text, resize: "vertical" as const, boxSizing: "border-box" as const, outline: "none", background: t.bg }}
              onFocus={e => e.target.style.borderColor = t.accent}
              onBlur={e => e.target.style.borderColor = t.border}
            />
            <button style={{ marginTop: 12, padding: "8px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={14} /> Analyze JD
            </button>
          </div>

          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={13} color={t.accent} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Extracted Skills</span>
            </div>
            <div style={{ padding: "20px" }}>
              {[
                { skill: "React / Next.js", min: 4, conf: 0.97 },
                { skill: "TypeScript", min: 3, conf: 0.94 },
                { skill: "Node.js", min: 3, conf: 0.91 },
                { skill: "PostgreSQL", min: 3, conf: 0.88 },
                { skill: "DevOps / K8s", min: 2, conf: 0.72 },
              ].map(item => (
                <div key={item.skill} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, padding: "10px 12px", border: `1px solid ${t.border}`, borderRadius: 8 }}>
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{item.skill}</span>
                  <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, minWidth: 40 }}>min L{item.min}</span>
                  <div style={{ width: 80, height: 6, background: t.bg, borderRadius: 3, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                    <div style={{ height: "100%", background: item.conf >= 0.9 ? "#10B981" : item.conf >= 0.7 ? t.accent : t.textMuted, borderRadius: 3, width: `${item.conf * 100}%` }} />
                  </div>
                  <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, minWidth: 32 }}>{Math.round(item.conf * 100)}%</span>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button style={{ padding: "4px 8px", border: "1px solid rgba(16,185,129,0.4)", borderRadius: 6, background: "rgba(16,185,129,0.1)", cursor: "pointer", color: "#10B981", fontSize: 12 }}>✓</button>
                    <button style={{ padding: "4px 8px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "pointer", color: t.textMuted, fontSize: 12 }}>✕</button>
                  </div>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button style={{ padding: "8px 16px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>Push to project →</button>
                <button style={{ padding: "8px 16px", background: t.bg, color: t.textSecondary, border: `1px solid ${t.border}`, borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS }}>Export report</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
