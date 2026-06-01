import { useState } from "react";
import { ChevronRight, Check, Eye, EyeOff, Plus } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedAuditLogs, seedPermissions, seedPositions, seedRatingScale, seedNotificationRules } from "../../services/admin";
import { MockBadge } from "./MockBadge";

const TABS = [
  { id: "roles", label: "Roles" },
  { id: "permissions", label: "Permissions" },
  { id: "positions", label: "Positions" },
  { id: "rating", label: "Rating Scale" },
  { id: "smtp", label: "SMTP" },
  { id: "notifications", label: "Notifications" },
  { id: "audit", label: "Audit Logs" },
];

const AUDIT_LOGS = seedAuditLogs();
const PERMISSIONS = seedPermissions();
const POSITIONS = seedPositions();
const RATING_SCALE = seedRatingScale();
const NOTIFICATIONS = seedNotificationRules();

function Toggle({ on, disabled, t }: { on: boolean; disabled?: boolean; t: Theme }) {
  return (
    <div style={{
      width: 36, height: 20, borderRadius: 10, position: "relative",
      background: on ? t.accent : t.border,
      opacity: disabled ? 0.5 : 1,
      cursor: disabled ? "not-allowed" : "pointer",
      transition: "background 120ms", flexShrink: 0
    }}>
      <div style={{
        width: 14, height: 14, borderRadius: "50%", background: "#fff",
        position: "absolute", top: 3, left: on ? 19 : 3, transition: "left 120ms"
      }} />
    </div>
  );
}

export function Settings({ t }: { t: Theme }) {
  const [tab, setTab] = useState("roles");
  const [showSMTPPass, setShowSMTPPass] = useState(false);
  const [expandedLog, setExpandedLog] = useState<string | null>(null);

  return (
    <div style={{ display: "flex", height: "calc(100vh - 52px)", fontFamily: FONT_SANS, color: t.text }}>
      {/* Settings sidebar */}
      <div style={{ width: 208, borderRight: `1px solid ${t.border}`, background: t.card, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "16px 16px 12px", borderBottom: `1px solid ${t.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG · Settings</div>
            <MockBadge feature="admin" />
          </div>
          <p style={{ fontSize: 12, color: t.textSecondary, margin: 0 }}>System configuration</p>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
          {TABS.map(item => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%",
                  padding: "9px 12px", borderRadius: 8, border: "none",
                  background: active ? t.accentBg : "transparent",
                  cursor: "pointer", fontSize: 13,
                  color: active ? t.accent : t.textSecondary,
                  fontFamily: FONT_SANS, fontWeight: active ? 500 : 400,
                  textAlign: "left", transition: "all 100ms", marginBottom: 2
                }}
              >
                {item.label}
                {active && <ChevronRight size={12} strokeWidth={2} color={t.accent} />}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "28px 32px", background: t.bg }}>
        {/* Roles */}
        {tab === "roles" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-01 · Roles Definition</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>Roles</h2>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 24 }}>System roles are fixed in v1. Permissions can be adjusted in the Permissions tab.</p>
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
              {[
                { role: "USER", who: "Regular employee", desc: "Own profile, self-assess, learning, personal goals, own projects." },
                { role: "MANAGER", who: "Team lead / dept head", desc: "USER + team assessments, goal suggestions, doc curation, project management, team matrix, AI features." },
                { role: "ADMIN", who: "System administrator", desc: "Full access to all users, taxonomy, configuration, audit logs, and every AI feature." },
              ].map((r, i) => (
                <div key={r.role} style={{ padding: "18px 22px", borderBottom: i < 2 ? `1px solid ${t.border}` : "none", display: "flex", gap: 16, alignItems: "flex-start" }}>
                  <div style={{ minWidth: 80, fontSize: 11, fontFamily: FONT_MONO, color: t.accent, letterSpacing: "0.04em", paddingTop: 2, fontWeight: 500 }}>{r.role}</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{r.who}</div>
                    <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.5 }}>{r.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Permissions */}
        {tab === "permissions" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-02 · Permission Matrix</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>Permission Matrix</h2>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 24 }}>Toggle features per role. Changes take effect immediately for new requests.</p>
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: t.bg }}>
                    <th style={{ padding: "10px 20px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em" }}>Feature</th>
                    {["USER", "MANAGER", "ADMIN"].map(r => (
                      <th key={r} style={{ padding: "10px 20px", textAlign: "center", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em" }}>{r}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMISSIONS.map((p, i) => (
                    <tr key={p.feature} style={{ borderBottom: i < PERMISSIONS.length - 1 ? `1px solid ${t.border}` : "none" }}>
                      <td style={{ padding: "12px 20px", fontSize: 13 }}>{p.feature}</td>
                      {(["USER", "MANAGER", "ADMIN"] as const).map(role => (
                        <td key={role} style={{ padding: "12px 20px", textAlign: "center" }}>
                          {role === "ADMIN" ? (
                            <span style={{ display: "inline-flex", color: "#10B981" }}><Check size={15} strokeWidth={2.5} /></span>
                          ) : (
                            <div style={{ display: "inline-flex", justifyContent: "center" }}>
                              <Toggle on={p[role]} t={t} />
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Positions */}
        {tab === "positions" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-03 · Positions</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 24 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>Job Titles (Positions)</h2>
                <p style={{ fontSize: 13, color: t.textSecondary }}>Positions drive gap analysis and AI matching.</p>
              </div>
              <button style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>
                <Plus size={13} strokeWidth={2} /> Add position
              </button>
            </div>
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: t.bg }}>
                    {["ID", "Title", "Required Skills", ""].map(h => (
                      <th key={h} style={{ padding: "10px 20px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {POSITIONS.map((p, i) => (
                    <tr key={p.id} style={{ borderBottom: i < POSITIONS.length - 1 ? `1px solid ${t.border}` : "none" }}>
                      <td style={{ padding: "12px 20px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{p.id}</td>
                      <td style={{ padding: "12px 20px", fontSize: 13, fontWeight: 500 }}>{p.title}</td>
                      <td style={{ padding: "12px 20px", fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, color: t.accent }}>{p.skills}</td>
                      <td style={{ padding: "12px 20px" }}>
                        <button style={{ padding: "5px 12px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "pointer", fontSize: 12, color: t.textSecondary, fontFamily: FONT_SANS }}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Rating Scale */}
        {tab === "rating" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-04 · Rating Scale</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>Rating Scale</h2>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 16 }}>Edit level labels and descriptions. Changes affect future assessments only.</p>
            <div style={{ padding: "10px 14px", background: t.accentBg, border: `1px solid ${t.accentBorder}`, borderRadius: 8, fontSize: 12, color: t.accent, marginBottom: 20, fontFamily: FONT_MONO }}>
              ⚠ Editing descriptions does not affect historical assessment scores.
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {RATING_SCALE.map(r => (
                <div key={r.level} style={{ border: `1px solid ${t.border}`, borderRadius: 10, background: t.card, padding: "16px 20px", display: "flex", gap: 14, alignItems: "flex-start" }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_MONO, fontSize: 14, fontWeight: 700, color: t.accent, flexShrink: 0 }}>
                    {r.level}
                  </div>
                  <div style={{ flex: 1 }}>
                    <input
                      defaultValue={r.label}
                      style={{ border: "none", borderBottom: `1px solid ${t.border}`, fontSize: 13, fontWeight: 600, color: t.text, background: "transparent", marginBottom: 8, outline: "none", width: "100%", padding: "0 0 4px", fontFamily: FONT_SANS }}
                    />
                    <input
                      defaultValue={r.desc}
                      style={{ border: "none", borderBottom: `1px solid ${t.border}`, fontSize: 12, color: t.textSecondary, background: "transparent", outline: "none", width: "100%", padding: "0 0 4px", fontFamily: FONT_SANS }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <button style={{ marginTop: 16, padding: "8px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>
              Save changes
            </button>
          </div>
        )}

        {/* SMTP */}
        {tab === "smtp" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-05 · SMTP Configuration</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 24 }}>Mail Server</h2>
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "28px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                {[
                  { label: "SMTP Host", value: "smtp.company.vn" },
                  { label: "Port", value: "587" },
                  { label: "Username", value: "noreply@company.vn" },
                ].map(f => (
                  <div key={f.label}>
                    <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}>{f.label}</label>
                    <input
                      defaultValue={f.value}
                      style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text }}
                      onFocus={e => e.target.style.borderColor = t.accent}
                      onBlur={e => e.target.style.borderColor = t.border}
                    />
                  </div>
                ))}
                <div>
                  <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}>Password</label>
                  <div style={{ position: "relative" }}>
                    <input
                      defaultValue="smtp_secret_pw"
                      type={showSMTPPass ? "text" : "password"}
                      style={{ width: "100%", padding: "9px 36px 9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text }}
                      onFocus={e => e.target.style.borderColor = t.accent}
                      onBlur={e => e.target.style.borderColor = t.border}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSMTPPass(!showSMTPPass)}
                      style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: t.textSecondary, padding: 0, display: "flex" }}
                    >
                      {showSMTPPass ? <EyeOff size={14} strokeWidth={1.5} /> : <Eye size={14} strokeWidth={1.5} />}
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
                <button style={{ padding: "8px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>Save</button>
                <button style={{ padding: "8px 16px", background: "transparent", color: t.accent, border: `1px solid ${t.accentBorder}`, borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>Send test email</button>
              </div>
            </div>
          </div>
        )}

        {/* Notifications */}
        {tab === "notifications" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-07 · Notification Rules</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>Notification Rules</h2>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 24 }}>Critical notifications always send regardless of preferences.</p>
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: t.bg }}>
                    {["Event", "Email", "In-App", "Critical"].map(h => (
                      <th key={h} style={{ padding: "10px 20px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {NOTIFICATIONS.map((n, i) => (
                    <tr key={n.event} style={{ borderBottom: i < NOTIFICATIONS.length - 1 ? `1px solid ${t.border}` : "none" }}>
                      <td style={{ padding: "12px 20px", fontSize: 13 }}>{n.event}</td>
                      <td style={{ padding: "12px 20px" }}>
                        <Toggle on={n.email} disabled={n.critical} t={t} />
                      </td>
                      <td style={{ padding: "12px 20px" }}>
                        <Toggle on={n.inApp} disabled={n.critical} t={t} />
                      </td>
                      <td style={{ padding: "12px 20px" }}>
                        {n.critical ? (
                          <span style={{ fontSize: 10, fontFamily: FONT_MONO, letterSpacing: "0.06em", padding: "2px 7px", borderRadius: 10, border: `1px solid ${t.accentBorder}`, color: t.accent, background: t.accentBg }}>ALWAYS</span>
                        ) : (
                          <span style={{ fontSize: 11, color: t.textMuted }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Audit Logs */}
        {tab === "audit" && (
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>CFG-08 · Audit Logs</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>Audit Logs</h2>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 24 }}>Immutable record of all system actions. Timestamps in local timezone (UTC+7).</p>
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: t.bg }}>
                    {["Event ID", "Actor", "Action", "Entity", "Date (UTC+7)", "IP"].map(h => (
                      <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {AUDIT_LOGS.map((log, i) => (
                    <>
                      <tr
                        key={log.id}
                        onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                        style={{
                          borderBottom: expandedLog === log.id ? "none" : i < AUDIT_LOGS.length - 1 ? `1px solid ${t.border}` : "none",
                          cursor: "pointer",
                          background: expandedLog === log.id ? t.accentBg : "transparent",
                          transition: "background 100ms"
                        }}
                      >
                        <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{log.id}</td>
                        <td style={{ padding: "12px 16px", fontSize: 13, fontWeight: 500 }}>{log.actor}</td>
                        <td style={{ padding: "12px 16px" }}>
                          <span style={{ fontSize: 10, fontFamily: FONT_MONO, letterSpacing: "0.04em", padding: "2px 7px", border: `1px solid ${t.border}`, borderRadius: 6, color: t.textSecondary }}>{log.action}</span>
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: 12, color: t.textSecondary, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{log.entity}</td>
                        <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted, whiteSpace: "nowrap" }}>{log.date}</td>
                        <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{log.ip}</td>
                      </tr>
                      {expandedLog === log.id && (
                        <tr key={`${log.id}-exp`} style={{ borderBottom: i < AUDIT_LOGS.length - 1 ? `1px solid ${t.border}` : "none" }}>
                          <td colSpan={6} style={{ padding: "0 16px 16px" }}>
                            <div style={{ padding: "12px 14px", background: t.bg, borderRadius: 8, border: `1px solid ${t.border}`, fontFamily: FONT_MONO, fontSize: 11, color: t.text, whiteSpace: "pre", lineHeight: 1.6 }}>{`{
  "event": "${log.action}",
  "actor_id": "USR-002",
  "entity_type": "${log.action.split("_")[0].toLowerCase()}",
  "timestamp_utc": "${log.date} UTC",
  "ip": "${log.ip}",
  "diff": { "score_before": 3, "score_after": 4 }
}`}</div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
