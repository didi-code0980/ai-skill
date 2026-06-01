import { useState, useMemo, useEffect, useRef } from "react";
import { Plus, ChevronRight, X, MessageSquare, UserPlus, Trash2, ChevronDown } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { MockBadge } from "./MockBadge";
import { USE_MOCK } from "../../lib/env";
import { listUsers, type User } from "../../services/users";
import {
  listTeams, createTeam, getTeamMembers, addTeamMember, removeTeamMember,
  getMemberNotes, addMemberNote, getChangeLog, getMemberDetail, getSkillNames,
  mapTeamMemberResponse,
  type TeamRole, type TeamMember, type Team, type Note, type ActionType, type ChangeLogEntry,
} from "../../services/teams";

const ACTION_META: Record<ActionType, { label: string; color: string; bg: string; border: string }> = {
  MEMBER_ADDED:      { label: "Member added",      color: "#10B981", bg: "rgba(16,185,129,0.08)",  border: "rgba(16,185,129,0.25)" },
  MEMBER_REMOVED:    { label: "Member removed",    color: "#EF4444", bg: "rgba(239,68,68,0.08)",   border: "rgba(239,68,68,0.25)" },
  ROLE_CHANGED:      { label: "Role changed",      color: "#2563EB", bg: "rgba(37,99,235,0.08)",   border: "rgba(37,99,235,0.25)" },
  SKILL_SCORE:       { label: "Skill score",       color: "#8B5CF6", bg: "rgba(139,92,246,0.08)",  border: "rgba(139,92,246,0.25)" },
  NOTE_ADDED:        { label: "Note added",        color: "#F59E0B", bg: "rgba(245,158,11,0.08)",  border: "rgba(245,158,11,0.25)" },
  POSITION_CHANGED:  { label: "Position changed",  color: "#0EA5E9", bg: "rgba(14,165,233,0.08)",  border: "rgba(14,165,233,0.25)" },
  BULK_IMPORT:       { label: "Bulk import",       color: "#71717A", bg: "rgba(113,113,122,0.08)", border: "rgba(113,113,122,0.25)" },
};

const DATE_RANGES = [
  { id: "all",   label: "All time" },
  { id: "30d",   label: "Last 30 days" },
  { id: "90d",   label: "Last 90 days" },
  { id: "year",  label: "This year" },
];

const ROLE_STYLES: Record<TeamRole, { color: string; bg: string; border: string }> = {
  Manager: { color: "#2563EB", bg: "rgba(37,99,235,0.08)", border: "rgba(37,99,235,0.2)" },
  Member:  { color: "#64748B", bg: "rgba(100,116,139,0.08)", border: "rgba(100,116,139,0.2)" },
};

function Skeleton({ width, height }: { width: string | number; height: string | number }) {
  return (
    <div
      style={{
        width,
        height,
        background: "rgba(128,128,128,0.12)",
        borderRadius: 6,
        marginBottom: 8,
      }}
    />
  );
}

// ── New Team Modal ─────────────────────────────────────────────────────────────
function NewTeamModal({ t, onAdd, onClose }: { t: Theme; onAdd: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [nameErr, setNameErr] = useState("");
  const inputBase: React.CSSProperties = { width: "100%", padding: "8px 11px", fontSize: 13, border: `1px solid ${t.border}`, borderRadius: 7, background: t.inputBg, color: t.text, outline: "none", fontFamily: FONT_SANS, boxSizing: "border-box", transition: "border-color 120ms" };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setNameErr("Team name is required"); return; }
    onAdd(name.trim());
    onClose();
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}>
      <div style={{ width: 420, background: t.card, borderRadius: 14, border: `1px solid ${t.border}`, boxShadow: "0 20px 60px rgba(0,0,0,0.18)", overflow: "hidden" }} onClick={e => e.stopPropagation()}>
        <div style={{ padding: "18px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>TEM · New Team</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: t.text }}>Create Team</div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: `1px solid ${t.border}`, borderRadius: 7, cursor: "pointer", color: t.textSecondary, padding: "5px 6px", display: "flex" }}><X size={14} strokeWidth={1.5} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ padding: "20px 24px" }}>
            <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>Team Name <span style={{ color: "#EF4444" }}>*</span></label>
            <input value={name} onChange={e => { setName(e.target.value); setNameErr(""); }} placeholder="e.g. Platform Engineering" autoFocus style={{ ...inputBase, borderColor: nameErr ? "#EF4444" : t.border }} onFocus={e => (e.target.style.borderColor = nameErr ? "#EF4444" : t.accent)} onBlur={e => (e.target.style.borderColor = nameErr ? "#EF4444" : t.border)} />
            {nameErr && <div style={{ fontSize: 11, color: "#EF4444", marginTop: 4 }}>{nameErr}</div>}
            <div style={{ fontSize: 11, color: t.textMuted, marginTop: 8, fontFamily: FONT_MONO }}>You can add members after the team is created.</div>
          </div>
          <div style={{ padding: "14px 24px", borderTop: `1px solid ${t.border}`, display: "flex", justifyContent: "flex-end", gap: 8, background: t.bg }}>
            <button type="button" onClick={onClose} style={{ padding: "8px 18px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", cursor: "pointer", fontSize: 13, color: t.textSecondary, fontFamily: FONT_SANS }}>Cancel</button>
            <button type="submit" style={{ padding: "8px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 500, fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 6 }}><Plus size={13} strokeWidth={2} /> Create Team</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Add Member Modal ───────────────────────────────────────────────────────────
function AddMemberModal({ t, team, onAdd, onClose }: { t: Theme; team: Team; onAdd: (m: TeamMember) => void; onClose: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const existing = new Set(team.members.map(m => m.id));
  const available = users.filter(u => !existing.has(u.id));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [teamRole, setTeamRole] = useState<TeamRole>("Member");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await listUsers({ status: "ACTIVE" });
        if (!cancelled) {
          setUsers(res.items);
          const firstAvailable = res.items.find(u => !existing.has(u.id));
          setSelectedId(firstAvailable?.id ?? null);
        }
      } catch {
        if (!cancelled) setUsers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [team.id]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const user = available.find(u => u.id === selectedId);
    if (!user) return;
    const initials = user.fullName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
    onAdd({
      id: user.id,
      name: user.fullName,
      initials,
      jobTitle: user.position ?? "",
      joined: new Date().toISOString().slice(0, 10),
      skills: [],
      teamRole,
    });
    onClose();
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}>
      <div style={{ width: 480, background: t.card, borderRadius: 14, border: `1px solid ${t.border}`, boxShadow: "0 20px 60px rgba(0,0,0,0.18)", overflow: "hidden" }} onClick={e => e.stopPropagation()}>
        <div style={{ padding: "18px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>TEM · {team.name}</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: t.text }}>Add Member</div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: `1px solid ${t.border}`, borderRadius: 7, cursor: "pointer", color: t.textSecondary, padding: "5px 6px", display: "flex" }}><X size={14} strokeWidth={1.5} /></button>
        </div>
        {loading ? (
          <div style={{ padding: "40px 24px" }}>
            <Skeleton width="100%" height={40} />
            <Skeleton width="100%" height={40} />
            <Skeleton width="100%" height={40} />
          </div>
        ) : available.length === 0 ? (
          <div style={{ padding: "40px 24px", textAlign: "center", color: t.textMuted, fontSize: 13 }}>All users are already members of this team.</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 8 }}>Select User</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                  {available.map(u => {
                    const sel = selectedId === u.id;
                    return (
                      <button key={u.id} type="button" onClick={() => setSelectedId(u.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", border: `1px solid ${sel ? t.accent : t.border}`, borderRadius: 9, background: sel ? t.accentBg : t.bg, cursor: "pointer", textAlign: "left", transition: "all 100ms" }}>
                        <div style={{ width: 34, height: 34, borderRadius: 9, background: sel ? t.accent : t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: sel ? "#fff" : t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>{u.fullName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: t.text }}>{u.fullName}</div>
                          <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>{u.position ?? u.email}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 8 }}>Team Role</label>
                <div style={{ display: "flex", gap: 8 }}>
                  {(["Member", "Manager"] as TeamRole[]).map(r => {
                    const rs = ROLE_STYLES[r]; const active = teamRole === r;
                    return <button key={r} type="button" onClick={() => setTeamRole(r)} style={{ flex: 1, padding: "10px 0", border: `1px solid ${active ? rs.border : t.border}`, borderRadius: 8, background: active ? rs.bg : "transparent", color: active ? rs.color : t.textSecondary, cursor: "pointer", fontSize: 13, fontWeight: active ? 600 : 400, fontFamily: FONT_MONO, transition: "all 120ms" }}>{r}</button>;
                  })}
                </div>
                <div style={{ fontSize: 11, color: t.textMuted, marginTop: 6, fontFamily: FONT_MONO }}>{teamRole === "Manager" ? "Can manage members and review assessments." : "Full access to team skills and documents."}</div>
              </div>
            </div>
            <div style={{ padding: "14px 24px", borderTop: `1px solid ${t.border}`, display: "flex", justifyContent: "flex-end", gap: 8, background: t.bg }}>
              <button type="button" onClick={onClose} style={{ padding: "8px 18px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", cursor: "pointer", fontSize: 13, color: t.textSecondary, fontFamily: FONT_SANS }}>Cancel</button>
              <button type="submit" disabled={!selectedId} style={{ padding: "8px 20px", background: selectedId ? t.accent : t.border, color: selectedId ? "#fff" : t.textMuted, border: "none", borderRadius: 8, cursor: selectedId ? "pointer" : "not-allowed", fontSize: 13, fontWeight: 500, fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 6 }}><UserPlus size={13} strokeWidth={2} /> Add to Team</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ── Change Log Tab ─────────────────────────────────────────────────────────────
const PAGE_SIZE = 8;

function ChangeLogTab({ t, entries, memberName }: { t: Theme; entries: ChangeLogEntry[]; memberName: string }) {
  const [actionFilter, setActionFilter] = useState<ActionType | "ALL">("ALL");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [dateRange, setDateRange] = useState("all");
  const [page, setPage] = useState(1);
  const [expandedBulk, setExpandedBulk] = useState<Set<string>>(new Set());

  const actors = useMemo(() => {
    const set = new Set(entries.map(e => e.actor));
    return ["ALL", ...Array.from(set)];
  }, [entries]);

  const cutoff = useMemo(() => {
    const now = new Date("2026-05-29");
    if (dateRange === "30d")  return new Date(now.getTime() - 30  * 86400000).toISOString().slice(0, 10);
    if (dateRange === "90d")  return new Date(now.getTime() - 90  * 86400000).toISOString().slice(0, 10);
    if (dateRange === "year") return "2026-01-01";
    return null;
  }, [dateRange]);

  const filtered = useMemo(() => entries.filter(e => {
    if (actionFilter !== "ALL" && e.action !== actionFilter) return false;
    if (actorFilter !== "ALL" && e.actor !== actorFilter) return false;
    if (cutoff && e.timestamp.slice(0, 10) < cutoff) return false;
    return true;
  }), [entries, actionFilter, actorFilter, cutoff]);

  const visible = filtered.slice(0, page * PAGE_SIZE);
  const hasMore = visible.length < filtered.length;

  const selectStyle: React.CSSProperties = { padding: "6px 10px", fontSize: 12, border: `1px solid ${t.border}`, borderRadius: 7, background: t.card, color: t.text, outline: "none", fontFamily: FONT_MONO, cursor: "pointer" };

  return (
    <div>
      {/* Filters */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <select value={dateRange} onChange={e => { setDateRange(e.target.value); setPage(1); }} style={selectStyle}>
          {DATE_RANGES.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
        <select value={actionFilter} onChange={e => { setActionFilter(e.target.value as ActionType | "ALL"); setPage(1); }} style={selectStyle}>
          <option value="ALL">All actions</option>
          {Object.entries(ACTION_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={actorFilter} onChange={e => { setActorFilter(e.target.value); setPage(1); }} style={selectStyle}>
          {actors.map(a => <option key={a} value={a}>{a === "ALL" ? "All actors" : a}</option>)}
        </select>
        {(actionFilter !== "ALL" || actorFilter !== "ALL" || dateRange !== "all") && (
          <button onClick={() => { setActionFilter("ALL"); setActorFilter("ALL"); setDateRange("all"); setPage(1); }} style={{ padding: "6px 10px", fontSize: 12, border: `1px solid ${t.border}`, borderRadius: 7, background: "transparent", color: t.accent, cursor: "pointer", fontFamily: FONT_MONO }}>Clear</button>
        )}
        <span style={{ marginLeft: "auto", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, alignSelf: "center" }}>{filtered.length} event{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "48px 24px", color: t.textMuted }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>📋</div>
          <div style={{ fontSize: 13, marginBottom: 4 }}>No changes recorded yet.</div>
          <div style={{ fontSize: 11, fontFamily: FONT_MONO }}>Events will appear here as {memberName}'s profile is updated.</div>
        </div>
      ) : (
        <div style={{ position: "relative" }}>
          {/* Vertical line */}
          <div style={{ position: "absolute", left: 10, top: 8, bottom: 0, width: 1, background: t.border }} />

          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {visible.map((entry, i) => {
              const meta = ACTION_META[entry.action];
              const isBulk = entry.action === "BULK_IMPORT";
              const bulkExpanded = expandedBulk.has(entry.id);
              const isLast = i === visible.length - 1;

              return (
                <div key={entry.id} style={{ display: "flex", gap: 16, paddingBottom: isLast ? 0 : 20 }}>
                  {/* Dot */}
                  <div style={{ flexShrink: 0, paddingTop: 2, position: "relative", zIndex: 1 }}>
                    <div style={{ width: 20, height: 20, borderRadius: "50%", background: meta.bg, border: `2px solid ${meta.color}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: meta.color }} />
                    </div>
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, paddingBottom: isLast ? 0 : 4 }}>
                    {/* Top row */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 10, fontFamily: FONT_MONO, padding: "2px 8px", borderRadius: 10, background: meta.bg, color: meta.color, border: `1px solid ${meta.border}`, fontWeight: 600 }}>
                        {meta.label}
                      </span>
                      <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted }}>{entry.timestamp}</span>
                      <span style={{ fontSize: 11, color: t.textSecondary, marginLeft: "auto" }}>
                        {entry.actor} <span style={{ color: t.textMuted }}>({entry.actorRole})</span>
                      </span>
                    </div>

                    {/* Detail */}
                    <div style={{ fontSize: 13, color: t.text, marginBottom: entry.diff ? 8 : 0 }}>{entry.detail}</div>

                    {/* Diff */}
                    {entry.diff && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                        <span style={{ fontSize: 11, fontFamily: FONT_MONO, padding: "2px 8px", borderRadius: 6, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.2)" }}>
                          {entry.diff.from}
                        </span>
                        <span style={{ fontSize: 11, color: t.textMuted }}>→</span>
                        <span style={{ fontSize: 11, fontFamily: FONT_MONO, padding: "2px 8px", borderRadius: 6, background: "rgba(16,185,129,0.08)", color: "#10B981", border: "1px solid rgba(16,185,129,0.2)" }}>
                          {entry.diff.to}
                        </span>
                      </div>
                    )}

                    {/* Bulk expand */}
                    {isBulk && (
                      <button
                        onClick={() => { const n = new Set(expandedBulk); bulkExpanded ? n.delete(entry.id) : n.add(entry.id); setExpandedBulk(n); }}
                        style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6, background: "none", border: "none", cursor: "pointer", fontSize: 12, color: t.accent, fontFamily: FONT_SANS, padding: 0 }}
                      >
                        <ChevronDown size={13} strokeWidth={1.5} style={{ transform: bulkExpanded ? "rotate(180deg)" : "none", transition: "transform 150ms" }} />
                        {entry.bulkCount} changes from this import — {bulkExpanded ? "collapse" : "view details"}
                      </button>
                    )}
                    {isBulk && bulkExpanded && (
                      <div style={{ marginTop: 8, padding: "10px 14px", border: `1px solid ${t.border}`, borderRadius: 8, background: t.bg, fontSize: 12, fontFamily: FONT_MONO, color: t.textSecondary, lineHeight: 1.8 }}>
                        React / Next.js: 2 → 3<br />
                        TypeScript: 2 → 3<br />
                        CSS / Design Systems: 1 → 2<br />
                        Node.js: 1 → 2<br />
                        PostgreSQL: 1 → 2<br />
                        REST API: 0 → 1<br />
                        Git: 2 → 3<br />
                        Agile: 1 → 2
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Load more */}
          {hasMore && (
            <div style={{ marginTop: 20, textAlign: "center" }}>
              <button onClick={() => setPage(p => p + 1)} style={{ padding: "8px 20px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", color: t.textSecondary, cursor: "pointer", fontSize: 12, fontFamily: FONT_SANS }}>
                Load more · {filtered.length - visible.length} remaining
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export function Teams({ t }: { t: Theme }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number>(0);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, Note[]>>({});
  const [changeLogs, setChangeLogs] = useState<Record<number, ChangeLogEntry[]>>({});
  const [memberSkills, setMemberSkills] = useState<Record<number, string[]>>({});
  const [note, setNote] = useState("");
  const [showNewTeam, setShowNewTeam] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [detailTab, setDetailTab] = useState<"overview" | "changelog">("overview");
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notesLoading, setNotesLoading] = useState(false);
  const [changeLogLoading, setChangeLogLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const skillNamesRef = useRef<Map<number, string> | null>(null);

  const selectedTeam = teams.find(tm => tm.id === selectedTeamId) ?? null;
  const selectedMember = selectedTeam?.members.find(m => m.id === selectedMemberId) ?? null;
  const memberNotes = selectedMemberId ? (notes[selectedMemberId] ?? []) : [];

  // Load teams on mount
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setTeamsLoading(true);
      setError(null);
      try {
        const data = await listTeams();
        if (!cancelled) {
          setTeams(data);
          if (data.length > 0 && selectedTeamId === 0) {
            setSelectedTeamId(data[0].id);
          }
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message ?? "Failed to load teams");
      } finally {
        if (!cancelled) setTeamsLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Load members when selected team changes
  useEffect(() => {
    if (!selectedTeamId) return;
    let cancelled = false;
    async function load() {
      setMembersLoading(true);
      setError(null);
      try {
        const data = await getTeamMembers(selectedTeamId);
        if (!cancelled) {
          setTeams(prev => prev.map(tm =>
            tm.id === selectedTeamId
              ? { ...tm, members: data.active.map(mapTeamMemberResponse) }
              : tm
          ));
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message ?? "Failed to load members");
      } finally {
        if (!cancelled) setMembersLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [selectedTeamId]);

  // Load member detail, notes, and change-log when selected member changes
  useEffect(() => {
    if (!selectedMemberId || !selectedTeamId) return;
    let cancelled = false;
    async function load() {
      setDetailLoading(true);
      setNotesLoading(true);
      setChangeLogLoading(true);
      setError(null);
      try {
        const [detail, notesData, logs] = await Promise.all([
          getMemberDetail(selectedTeamId, selectedMemberId),
          getMemberNotes(selectedTeamId, selectedMemberId),
          getChangeLog(selectedTeamId, selectedMemberId),
        ]);
        if (!cancelled) {
          setNotes(prev => ({ ...prev, [selectedMemberId]: notesData }));
          setChangeLogs(prev => ({ ...prev, [selectedMemberId]: logs }));

          if (!USE_MOCK) {
            if (!skillNamesRef.current) {
              skillNamesRef.current = await getSkillNames();
            }
            const names = skillNamesRef.current;
            setMemberSkills(prev => ({
              ...prev,
              [selectedMemberId]: detail.skills.map(s =>
                names.get(s.skillsetId) ?? `Skill #${s.skillsetId}`
              ),
            }));
          }
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message ?? "Failed to load member details");
      } finally {
        if (!cancelled) {
          setDetailLoading(false);
          setNotesLoading(false);
          setChangeLogLoading(false);
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [selectedTeamId, selectedMemberId]);

  async function handleAddTeam(name: string) {
    setError(null);
    try {
      await createTeam({ name, managerId: 1 });
      const data = await listTeams();
      setTeams(data);
      if (data.length > 0) {
        setSelectedTeamId(data[data.length - 1].id);
      }
      setSelectedMemberId(null);
    } catch (e: any) {
      setError(e.message ?? "Failed to create team");
    }
  }

  async function handleAddMember(member: TeamMember) {
    if (!selectedTeamId) return;
    setError(null);
    try {
      await addTeamMember(selectedTeamId, { userId: member.id, joinDate: member.joined });
      const data = await getTeamMembers(selectedTeamId);
      setTeams(prev => prev.map(tm =>
        tm.id === selectedTeamId
          ? { ...tm, members: data.active.map(mapTeamMemberResponse) }
          : tm
      ));
      setSelectedMemberId(member.id);
      setDetailTab("overview");
    } catch (e: any) {
      setError(e.message ?? "Failed to add member");
    }
  }

  async function handleRemoveMember(memberId: number) {
    if (!selectedTeamId) return;
    setError(null);
    try {
      await removeTeamMember(selectedTeamId, memberId);
      const data = await getTeamMembers(selectedTeamId);
      setTeams(prev => prev.map(tm =>
        tm.id === selectedTeamId
          ? { ...tm, members: data.active.map(mapTeamMemberResponse) }
          : tm
      ));
      if (selectedMemberId === memberId) setSelectedMemberId(null);
    } catch (e: any) {
      setError(e.message ?? "Failed to remove member");
    }
  }

  function handleChangeRole(memberId: number, role: TeamRole) {
    if (!USE_MOCK) return;
    setTeams(prev => prev.map(tm =>
      tm.id !== selectedTeamId
        ? tm
        : { ...tm, members: tm.members.map(m => m.id === memberId ? { ...m, teamRole: role } : m) }
    ));
  }

  async function handleAppendNote() {
    if (!note.trim() || !selectedMemberId || !selectedTeamId) return;
    setError(null);
    try {
      await addMemberNote(selectedTeamId, selectedMemberId, note.trim());
      const notesData = await getMemberNotes(selectedTeamId, selectedMemberId);
      setNotes(prev => ({ ...prev, [selectedMemberId]: notesData }));
      setNote("");
    } catch (e: any) {
      setError(e.message ?? "Failed to add note");
    }
  }

  const DETAIL_TABS = [
    { id: "overview",   label: "Overview" },
    { id: "changelog",  label: "Change Log" },
  ] as const;

  const skillsToShow = selectedMember
    ? (USE_MOCK ? selectedMember.skills : (memberSkills[selectedMember.id] ?? []))
    : [];

  return (
    <div style={{ display: "flex", height: "calc(100vh - 52px)", fontFamily: FONT_SANS, color: t.text }}>
      {showNewTeam  && <NewTeamModal  t={t} onAdd={handleAddTeam}   onClose={() => setShowNewTeam(false)} />}
      {showAddMember && selectedTeam && <AddMemberModal t={t} team={selectedTeam} onAdd={handleAddMember} onClose={() => setShowAddMember(false)} />}

      {/* Error banner */}
      {error && (
        <div style={{
          position: "fixed",
          top: 60,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 2000,
          background: "rgba(239,68,68,0.95)",
          color: "#fff",
          padding: "10px 20px",
          borderRadius: 8,
          fontSize: 13,
          fontFamily: FONT_SANS,
          boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}>
          {error}
          <button onClick={() => setError(null)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontSize: 12 }}>Dismiss</button>
        </div>
      )}

      {/* Teams list */}
      <div style={{ width: 240, borderRight: `1px solid ${t.border}`, background: t.card, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "16px 16px 12px", borderBottom: `1px solid ${t.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em" }}>TEM · Teams</div>
            <MockBadge feature="teams" />
          </div>
          <button onClick={() => setShowNewTeam(true)} style={{ display: "flex", alignItems: "center", gap: 5, width: "100%", padding: "7px 10px", fontSize: 12, fontWeight: 500, background: t.accent, color: "#fff", border: "none", borderRadius: 7, cursor: "pointer", fontFamily: FONT_SANS }}>
            <Plus size={12} strokeWidth={2} /> New team
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
          {teamsLoading ? (
            <>
              <Skeleton width="100%" height={44} />
              <Skeleton width="100%" height={44} />
              <Skeleton width="100%" height={44} />
            </>
          ) : teams.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 16px", color: t.textMuted }}>
              <div style={{ fontSize: 13, marginBottom: 4 }}>No teams yet</div>
              <button onClick={() => setShowNewTeam(true)} style={{ fontSize: 12, color: t.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT_SANS }}>+ Create your first team</button>
            </div>
          ) : (
            teams.map(team => {
              const active = selectedTeamId === team.id;
              const managerName = team.members.find(m => m.teamRole === "Manager")?.name ?? team.managerName ?? "—";
              return (
                <button key={team.id} onClick={() => { setSelectedTeamId(team.id); setSelectedMemberId(null); }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", padding: "10px 12px", borderRadius: 8, border: "none", background: active ? t.accentBg : "transparent", cursor: "pointer", textAlign: "left", fontFamily: FONT_SANS, transition: "all 100ms", marginBottom: 2 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, color: t.text, fontWeight: active ? 500 : 400, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{team.name}</div>
                    <div style={{ fontSize: 11, color: t.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{managerName}</div>
                  </div>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 14, fontWeight: 600, color: active ? t.accent : t.textMuted, marginLeft: 8, flexShrink: 0 }}>{team.members.length}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Members column */}
      <div style={{ width: 288, borderRight: `1px solid ${t.border}`, background: t.bg, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "12px 14px", borderBottom: `1px solid ${t.border}`, background: t.card, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 1 }}>{selectedTeam?.name ?? "—"}</div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase" }}>{selectedTeam?.members.length ?? 0} Members</div>
          </div>
          <button onClick={() => setShowAddMember(true)} disabled={!selectedTeam} style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 11px", fontSize: 12, fontWeight: 500, background: selectedTeam ? t.accent : t.border, color: "#fff", border: "none", borderRadius: 7, cursor: selectedTeam ? "pointer" : "not-allowed", fontFamily: FONT_SANS, flexShrink: 0 }}>
            <UserPlus size={13} strokeWidth={2} /> Add
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "10px" }}>
          {!selectedTeam ? (
            <div style={{ textAlign: "center", padding: "40px 16px", color: t.textMuted }}>
              <div style={{ fontSize: 28, marginBottom: 10 }}>👥</div>
              <div style={{ fontSize: 13, marginBottom: 4 }}>No teams yet</div>
              <button onClick={() => setShowNewTeam(true)} style={{ fontSize: 12, color: t.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT_SANS }}>+ Create your first team</button>
            </div>
          ) : membersLoading ? (
            <>
              <Skeleton width="100%" height={56} />
              <Skeleton width="100%" height={56} />
              <Skeleton width="100%" height={56} />
            </>
          ) : selectedTeam.members.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 16px", color: t.textMuted }}>
              <div style={{ fontSize: 28, marginBottom: 10 }}>👥</div>
              <div style={{ fontSize: 13, marginBottom: 4 }}>No members yet</div>
              <button onClick={() => setShowAddMember(true)} style={{ fontSize: 12, color: t.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT_SANS }}>+ Add the first member</button>
            </div>
          ) : (
            selectedTeam.members.map(m => {
              const active = selectedMemberId === m.id;
              const rs = ROLE_STYLES[m.teamRole];
              return (
                <button key={m.id} onClick={() => { setSelectedMemberId(m.id); setDetailTab("overview"); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", marginBottom: 4, background: t.card, border: `1px solid ${active ? t.accent : t.border}`, borderRadius: 9, cursor: "pointer", textAlign: "left", transition: "all 100ms", boxShadow: active ? `0 0 0 2px ${t.accentBg}` : "none" }}>
                  <div style={{ width: 34, height: 34, borderRadius: 9, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>{m.initials}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: t.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.name}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 2 }}>
                      <span style={{ fontSize: 10, fontFamily: FONT_MONO, padding: "1px 6px", borderRadius: 10, background: rs.bg, color: rs.color, border: `1px solid ${rs.border}` }}>{m.teamRole}</span>
                      <span style={{ fontSize: 10, color: t.textMuted, fontFamily: FONT_MONO, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.jobTitle}</span>
                    </div>
                  </div>
                  <ChevronRight size={13} strokeWidth={1.5} color={t.textMuted} />
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selectedMember ? (
        <div style={{ flex: 1, overflowY: "auto", background: t.card, display: "flex", flexDirection: "column" }}>
          {/* Header */}
          <div style={{ padding: "18px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexShrink: 0 }}>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: t.accent, fontFamily: FONT_MONO }}>{selectedMember.initials}</div>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 3 }}>{selectedMember.name}</h2>
                <div style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textMuted }}>{selectedMember.jobTitle} · Joined {selectedMember.joined}</div>
              </div>
            </div>
            <button onClick={() => setSelectedMemberId(null)} style={{ background: t.bg, border: `1px solid ${t.border}`, borderRadius: 7, cursor: "pointer", color: t.textSecondary, padding: 6, display: "flex" }}><X size={15} strokeWidth={1.5} /></button>
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", borderBottom: `1px solid ${t.border}`, paddingLeft: 24, flexShrink: 0 }}>
            {DETAIL_TABS.map(tab => (
              <button key={tab.id} onClick={() => setDetailTab(tab.id)}
                style={{ padding: "10px 16px", background: "none", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500, color: detailTab === tab.id ? t.accent : t.textSecondary, borderBottom: detailTab === tab.id ? `2px solid ${t.accent}` : "2px solid transparent", marginBottom: -1, fontFamily: FONT_SANS, transition: "all 120ms" }}
              >
                {tab.label}
                {tab.id === "changelog" && (changeLogs[selectedMember.id]?.length ?? 0) > 0 && (
                  <span style={{ marginLeft: 6, fontSize: 10, fontFamily: FONT_MONO, padding: "1px 6px", borderRadius: 10, background: detailTab === "changelog" ? t.accentBg : t.bg, color: detailTab === "changelog" ? t.accent : t.textMuted, border: `1px solid ${detailTab === "changelog" ? t.accentBorder : t.border}` }}>
                    {changeLogs[selectedMember.id]?.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div style={{ flex: 1, overflowY: "auto", padding: "22px 24px" }}>
            {detailTab === "overview" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                {/* Team Role */}
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT_MONO }}>Team Role</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["Member", "Manager"] as TeamRole[]).map(r => {
                      const rs = ROLE_STYLES[r]; const active = selectedMember.teamRole === r;
                      const disabled = !USE_MOCK;
                      return (
                        <button
                          key={r}
                          onClick={() => !disabled && handleChangeRole(selectedMember.id, r)}
                          disabled={disabled}
                          style={{
                            flex: 1,
                            padding: "9px 0",
                            border: `1px solid ${active ? rs.border : t.border}`,
                            borderRadius: 8,
                            background: active ? rs.bg : "transparent",
                            color: active ? rs.color : t.textSecondary,
                            cursor: disabled ? "not-allowed" : "pointer",
                            opacity: disabled ? 0.6 : 1,
                            fontSize: 13,
                            fontWeight: active ? 600 : 400,
                            fontFamily: FONT_MONO,
                            transition: "all 120ms",
                          }}
                        >
                          {r}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: 11, color: t.textMuted, marginTop: 6, fontFamily: FONT_MONO }}>{selectedMember.teamRole === "Manager" ? "Can manage members and review assessments." : "Full access to team skills and documents."}</div>
                </div>

                {/* Skills */}
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT_MONO }}>Skills</div>
                  {detailLoading ? (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <Skeleton width={60} height={24} />
                      <Skeleton width={80} height={24} />
                      <Skeleton width={70} height={24} />
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {skillsToShow.map(s => <span key={s} style={{ fontSize: 12, fontFamily: FONT_MONO, padding: "4px 10px", border: `1px solid ${t.accentBorder}`, borderRadius: 20, color: t.accent, background: t.accentBg }}>{s}</span>)}
                      {skillsToShow.length === 0 && <span style={{ fontSize: 12, color: t.textMuted }}>No skills recorded.</span>}
                    </div>
                  )}
                </div>

                {/* Manager Notes */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT_MONO }}>Manager Notes</div>
                    <span style={{ fontSize: 10, padding: "2px 7px", border: `1px solid ${t.border}`, borderRadius: 12, color: t.textMuted, fontFamily: FONT_MONO }}>Managers & Admins only</span>
                  </div>
                  {notesLoading ? (
                    <>
                      <Skeleton width="100%" height={60} />
                      <Skeleton width="100%" height={60} />
                    </>
                  ) : (
                    <>
                      {memberNotes.length > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                          {memberNotes.map((n, i) => (
                            <div key={i} style={{ border: `1px solid ${t.border}`, borderRadius: 10, padding: "12px 16px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                                <span style={{ fontSize: 12, fontWeight: 500 }}>{n.author}</span>
                                <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{n.date}</span>
                              </div>
                              <p style={{ fontSize: 13, color: t.textSecondary, margin: 0, lineHeight: 1.5 }}>{n.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Record an observation, 1:1 summary…" style={{ width: "100%", padding: "10px 12px", border: `1px solid ${t.border}`, borderRadius: 8, resize: "vertical" as const, minHeight: 72, fontSize: 13, color: t.text, fontFamily: FONT_SANS, boxSizing: "border-box" as const, outline: "none", background: t.bg, marginBottom: 10 }} onFocus={e => (e.target.style.borderColor = t.accent)} onBlur={e => (e.target.style.borderColor = t.border)} />
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <button onClick={handleAppendNote} disabled={!note.trim()} style={{ padding: "8px 16px", background: note.trim() ? t.accent : t.border, color: "#fff", border: "none", borderRadius: 8, cursor: note.trim() ? "pointer" : "not-allowed", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                      <MessageSquare size={13} strokeWidth={1.5} /> Append note
                    </button>
                    <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>Notes are append-only.</div>
                  </div>
                </div>

                {/* Danger zone */}
                <div style={{ paddingTop: 8, borderTop: `1px solid ${t.border}` }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT_MONO }}>Danger Zone</div>
                  <button onClick={() => handleRemoveMember(selectedMember.id)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, background: "rgba(239,68,68,0.06)", color: "#EF4444", cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS }}>
                    <Trash2 size={13} strokeWidth={1.5} /> Remove from team
                  </button>
                </div>
              </div>
            )}

            {detailTab === "changelog" && (
              <ChangeLogTab t={t} entries={changeLogs[selectedMember.id] ?? []} memberName={selectedMember.name} />
            )}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: t.bg }}>
          <div style={{ textAlign: "center", color: t.textMuted }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>👤</div>
            <div style={{ fontSize: 13 }}>Select a member to view details</div>
          </div>
        </div>
      )}
    </div>
  );
}
