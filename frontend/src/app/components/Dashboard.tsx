import type { ComponentType } from "react";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { TrendingUp, Target, BookOpen, Briefcase, ChevronRight, ArrowUpRight } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedPersonalDashboard } from "../../services/dashboard";
import { MockBadge } from "./MockBadge";

const { radarData, trendData, strengths, focusAreas, pendingDocs, recentAssessments } = seedPersonalDashboard();

function Card({ t, children, style }: { t: Theme; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: t.card, border: `1px solid ${t.border}`, borderRadius: 12,
      overflow: "hidden", ...style
    }}>
      {children}
    </div>
  );
}

function CardHeader({ t, label, code, action }: { t: Theme; label: string; code?: string; action?: React.ReactNode }) {
  return (
    <div style={{ padding: "16px 20px 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: t.text }}>{label}</div>
        {code && <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO, marginTop: 1 }}>{code}</div>}
      </div>
      {action}
    </div>
  );
}

function StatCard({ t, label, value, unit, delta, icon: Icon, accent }: {
  t: Theme; label: string; value: string | number; unit?: string; delta?: string;
  icon: ComponentType<{ size: number; strokeWidth: number; color?: string }>; accent?: boolean;
}) {
  return (
    <Card t={t} style={{ padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{
          width: 36, height: 36, borderRadius: 8,
          background: accent ? t.accentBg : t.cardHover,
          display: "flex", alignItems: "center", justifyContent: "center"
        }}>
          <Icon size={16} strokeWidth={1.5} color={accent ? t.accent : t.textSecondary} />
        </div>
        {delta && (
          <span style={{ fontSize: 12, color: t.accent, fontWeight: 500, display: "flex", alignItems: "center", gap: 2 }}>
            <ArrowUpRight size={12} strokeWidth={2} />{delta}
          </span>
        )}
      </div>
      <div style={{ marginTop: 16 }}>
        <div style={{ fontSize: 28, fontWeight: 600, fontFamily: FONT_MONO, color: t.text, lineHeight: 1 }}>
          {value}<span style={{ fontSize: 14, color: t.textSecondary, fontWeight: 400, marginLeft: 4 }}>{unit}</span>
        </div>
        <div style={{ fontSize: 12, color: t.textSecondary, marginTop: 6 }}>{label}</div>
      </div>
    </Card>
  );
}

export function Dashboard({ t }: { t: Theme }) {
  return (
    <div style={{ padding: "28px 28px 48px", fontFamily: FONT_SANS, color: t.text, maxWidth: 1300 }}>
      {/* Page header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: t.text, margin: 0 }}>Good morning, Minh Tuấn 👋</h1>
          <MockBadge feature="dashboard" />
        </div>
        <p style={{ fontSize: 13, color: t.textSecondary }}>
          Your skill snapshot · <span style={{ fontFamily: FONT_MONO }}>2026-05-28</span>
        </p>
      </div>

      {/* BENTO GRID */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gridTemplateRows: "auto",
        gap: 14,
      }}>

        {/* Row 1: 4 stat cards */}
        <StatCard t={t} label="Avg Skill Score" value="3.7" unit="/5" delta="+0.4" icon={TrendingUp} accent />
        <StatCard t={t} label="Active Goals" value={3} unit="" icon={Target} />
        <StatCard t={t} label="Pending Docs" value={2} unit="" icon={BookOpen} />
        <StatCard t={t} label="Active Projects" value={2} unit="" icon={Briefcase} />

        {/* Row 2-4: Radar (2 col x 3 row) */}
        <Card t={t} style={{ gridColumn: "span 2", gridRow: "span 3" }}>
          <CardHeader t={t} label="Skill Radar" code="DSH-01" />
          <div style={{ padding: "8px 20px 0" }}>
            <div style={{ display: "flex", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: t.textSecondary }}>
                <div style={{ width: 20, height: 2, background: t.accent, borderRadius: 1 }} />
                Manager
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: t.textSecondary }}>
                <div style={{ width: 20, height: 2, background: t.border, borderRadius: 1, borderTop: `2px dashed ${t.borderStrong}` }} />
                Self
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={radarData} margin={{ top: 16, right: 28, bottom: 16, left: 28 }}>
              <PolarGrid stroke={t.border} strokeWidth={1} />
              <PolarAngleAxis dataKey="skill" tick={{ fill: t.textSecondary, fontSize: 11, fontFamily: FONT_SANS }} />
              <Radar name="Manager" dataKey="manager" stroke={t.accent} fill={t.accent} fillOpacity={0.1} strokeWidth={2} />
              <Radar name="Self" dataKey="self" stroke={t.borderStrong} fill={t.borderStrong} fillOpacity={0.04} strokeWidth={1.5} strokeDasharray="4 3" />
            </RadarChart>
          </ResponsiveContainer>

          {/* Radar summary row */}
          <div style={{ padding: "0 20px 20px", display: "flex", gap: 12 }}>
            {[{ label: "Strongest", val: "React", score: "4" }, { label: "Weakest", val: "DevOps", score: "1" }, { label: "Improved", val: "Architecture", score: "↑1" }].map(item => (
              <div key={item.label} style={{ flex: 1, padding: "10px 12px", background: t.bg, borderRadius: 8, border: `1px solid ${t.border}` }}>
                <div style={{ fontSize: 11, color: t.textMuted, marginBottom: 4 }}>{item.label}</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: t.text }}>{item.val}</div>
                <div style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.accent }}>{item.score}</div>
              </div>
            ))}
          </div>
        </Card>

        {/* Top strengths (1 col x 3 row) */}
        <Card t={t} style={{ gridRow: "span 3" }}>
          <CardHeader t={t} label="Top Strengths" code="SKL-05" />
          <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 4, height: "calc(100% - 52px)", boxSizing: "border-box" }}>
            {strengths.map((s, i) => (
              <div key={s.skill} style={{
                display: "flex", alignItems: "center", gap: 12, padding: "10px 12px",
                borderRadius: 8, background: i === 0 ? t.accentBg : "transparent",
                border: `1px solid ${i === 0 ? t.accentBorder : "transparent"}`,
                transition: "all 120ms"
              }}>
                <div style={{
                  width: 28, height: 28, borderRadius: 6, background: t.bg, border: `1px solid ${t.border}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 14, fontWeight: 600, fontFamily: FONT_MONO,
                  color: i === 0 ? t.accent : t.textSecondary, flexShrink: 0
                }}>
                  {s.level}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.skill}</div>
                  <div style={{ fontSize: 11, color: t.textMuted }}>{s.label}</div>
                </div>
                {i < 3 && <div style={{ width: 6, height: 6, borderRadius: "50%", background: t.accent, flexShrink: 0 }} />}
              </div>
            ))}
          </div>
        </Card>

        {/* Score trend (1 col x 3 row) */}
        <Card t={t} style={{ gridRow: "span 3" }}>
          <CardHeader t={t} label="Score Trend" code="6 months" />
          <div style={{ padding: "8px 0 0" }}>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trendData} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={t.accent} stopOpacity={0.15} />
                    <stop offset="95%" stopColor={t.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tick={{ fill: t.textMuted, fontSize: 10, fontFamily: FONT_MONO }} axisLine={{ stroke: t.border }} tickLine={false} />
                <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fill: t.textMuted, fontSize: 10, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 12, fontFamily: FONT_MONO, boxShadow: "none" }} itemStyle={{ color: t.accent }} labelStyle={{ color: t.textSecondary }} />
                <Area type="monotone" dataKey="score" stroke={t.accent} strokeWidth={2} fill="url(#areaGrad)" dot={{ fill: t.accent, r: 3, strokeWidth: 0 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div style={{ padding: "0 20px 20px", display: "flex", gap: 12 }}>
            <div style={{ flex: 1, padding: "12px", background: t.bg, borderRadius: 8, border: `1px solid ${t.border}` }}>
              <div style={{ fontSize: 11, color: t.textMuted, marginBottom: 4 }}>Current</div>
              <div style={{ fontSize: 20, fontWeight: 600, fontFamily: FONT_MONO, color: t.accent }}>3.7</div>
            </div>
            <div style={{ flex: 1, padding: "12px", background: t.bg, borderRadius: 8, border: `1px solid ${t.border}` }}>
              <div style={{ fontSize: 11, color: t.textMuted, marginBottom: 4 }}>6m ago</div>
              <div style={{ fontSize: 20, fontWeight: 600, fontFamily: FONT_MONO, color: t.textSecondary }}>2.8</div>
            </div>
          </div>
        </Card>

        {/* Focus areas (2 col) */}
        <Card t={t} style={{ gridColumn: "span 2" }}>
          <CardHeader t={t} label="Focus Areas" code="SKL-09 · Goal tracking" />
          <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
            {focusAreas.map(f => (
              <div key={f.skill}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{f.skill}</span>
                  <div style={{ display: "flex", align: "center", gap: 8 }}>
                    <span style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textSecondary }}>L{f.current} → L{f.target}</span>
                    <span style={{
                      fontSize: 11, padding: "1px 7px", borderRadius: 12,
                      background: f.gap >= 2 ? `rgba(239,68,68,0.1)` : t.accentBg,
                      color: f.gap >= 2 ? "#EF4444" : t.accent,
                      border: `1px solid ${f.gap >= 2 ? "rgba(239,68,68,0.25)" : t.accentBorder}`,
                      fontFamily: FONT_MONO, fontWeight: 500
                    }}>+{f.gap}</span>
                  </div>
                </div>
                <div style={{ height: 6, background: t.bg, borderRadius: 4, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                  <div style={{ height: "100%", background: `linear-gradient(90deg, ${t.accent}, ${t.accent}99)`, borderRadius: 4, width: `${(f.current / 5) * 100}%`, transition: "width 500ms ease" }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Pending learning (1 col) */}
        <Card t={t}>
          <CardHeader t={t} label="Learning Queue" code="DOC-04"
            action={<button style={{ fontSize: 12, color: t.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 3 }}>All <ChevronRight size={12} /></button>}
          />
          <div style={{ padding: "12px 20px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
            {pendingDocs.map(d => (
              <div key={d.title} style={{
                padding: "10px 12px", borderRadius: 8, background: t.bg, border: `1px solid ${d.urgent ? "rgba(239,68,68,0.3)" : t.border}`,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 500, color: t.text, lineHeight: 1.3 }}>{d.title}</span>
                  <span style={{
                    fontSize: 10, padding: "1px 5px", borderRadius: 4, flexShrink: 0,
                    background: d.type === "VIDEO" ? t.accentBg : t.cardHover,
                    color: d.type === "VIDEO" ? t.accent : t.textSecondary,
                    fontFamily: FONT_MONO, border: `1px solid ${d.type === "VIDEO" ? t.accentBorder : t.border}`
                  }}>{d.type}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: d.urgent ? "#EF4444" : t.textMuted, fontFamily: FONT_MONO }}>
                    {d.urgent ? "⚠ " : ""}{d.deadline}
                  </span>
                  <span style={{ fontSize: 10, color: d.status === "IN PROGRESS" ? t.accent : t.textMuted, fontFamily: FONT_MONO }}>{d.status}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Recent assessments (full width) */}
        <Card t={t} style={{ gridColumn: "span 4" }}>
          <div style={{ padding: "16px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: t.text }}>Recent Assessments</div>
              <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>AUT-09 · Manager score takes precedence</div>
            </div>
            <button style={{ fontSize: 12, color: t.accent, background: t.accentBg, border: `1px solid ${t.accentBorder}`, borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 4 }}>
              View all <ChevronRight size={12} />
            </button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: t.bg }}>
                  {["Skill", "Self", "Manager", "Source", "Reviewer", "Date"].map(h => (
                    <th key={h} style={{ padding: "10px 20px", textAlign: "left", fontSize: 11, fontWeight: 500, color: t.textMuted, fontFamily: FONT_MONO, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentAssessments.map((a, i) => (
                  <tr key={i} style={{ borderBottom: i < recentAssessments.length - 1 ? `1px solid ${t.border}` : "none" }}>
                    <td style={{ padding: "12px 20px", fontSize: 13, fontWeight: 500 }}>{a.skill}</td>
                    <td style={{ padding: "12px 20px", fontFamily: FONT_MONO, fontSize: 13, color: t.textSecondary }}>{a.self}</td>
                    <td style={{ padding: "12px 20px", fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: t.accent }}>{a.manager}</td>
                    <td style={{ padding: "12px 20px" }}>
                      <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 12, background: t.accentBg, color: t.accent, fontFamily: FONT_MONO, border: `1px solid ${t.accentBorder}` }}>
                        MGR ★
                      </span>
                    </td>
                    <td style={{ padding: "12px 20px", fontSize: 13, color: t.textSecondary }}>{a.reviewer}</td>
                    <td style={{ padding: "12px 20px", fontFamily: FONT_MONO, fontSize: 12, color: t.textMuted }}>{a.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
