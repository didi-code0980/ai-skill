import { useState, useEffect, useCallback } from "react";
import {
  Mail, Building2, Calendar, Shield, Star, BookOpen, Target, Clock, CheckCircle2,
  Edit3, Key, Bell, Save, Loader2, AlertCircle, Trash2, Settings2, ClipboardList, Users,
} from "lucide-react";
import { toast } from "sonner";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { getProfile, changePassword, getSessions, revokeSession, invalidateProfile, type AuthUser } from "../../services/auth";
import {
  getMySkills, getMyActivity, updateProfile,
  type UserSkill, type UserActivity,
} from "../../services/profile";
import type { PersonalStats } from "../../services/dashboard";
import { getPersonal } from "../../services/dashboard";
import { MockBadge } from "./MockBadge";
import { ApiError } from "../../lib/api/client";
import { AvatarUpload } from "./profile/AvatarUpload";
import { SettingsTab } from "./profile/SettingsTab";
import { AssessmentHistoryTab } from "./profile/AssessmentHistoryTab";
import { TeamTab } from "./profile/TeamTab";

const LEVEL_LABEL = ["", "Beginner", "Basic", "Intermediate", "Advanced", "Expert"];

const ACTIVITY_ICONS: Record<string, { icon: typeof Clock; color: string; bg: string }> = {
  login: { icon: Clock, color: "#71717A", bg: "rgba(113,113,122,0.1)" },
  assessment: { icon: Star, color: "#2563EB", bg: "rgba(37,99,235,0.08)" },
  note: { icon: Edit3, color: "#F59E0B", bg: "rgba(245,158,11,0.1)" },
  doc: { icon: CheckCircle2, color: "#10B981", bg: "rgba(16,185,129,0.1)" },
  project: { icon: Building2, color: "#0EA5E9", bg: "rgba(14,165,233,0.1)" },
};

function LevelBar({ level, max, accent }: { level: number; max: number; accent: string }) {
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          style={{
            flex: 1, height: 6, borderRadius: 3,
            background: i < level ? accent : "rgba(37,99,235,0.08)",
            transition: "background 200ms",
          }}
        />
      ))}
    </div>
  );
}

function Skeleton({ height = 16, width = "100%", radius = 6 }: { height?: number; width?: string | number; radius?: number }) {
  return (
    <div style={{ height, width, borderRadius: radius, background: "rgba(148,163,184,0.15)", animation: "pulse 2s cubic-bezier(0.4,0,0.6,1) infinite" }} />
  );
}

type Tab = "overview" | "edit" | "security" | "settings" | "history" | "team";

export function Profile({ t, role }: { t: Theme; role: "USER" | "MANAGER" | "ADMIN" }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [profile, setProfile] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Local avatar URL — updated immediately on upload success (no page reload needed).
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const handleAvatarChange = useCallback((url: string) => setAvatarUrl(url), []);

  // Edit form state
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Overview data
  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [avgScore, setAvgScore] = useState<number | null>(null);
  const [activity, setActivity] = useState<UserActivity[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [dashboardStats, setDashboardStats] = useState<PersonalStats | null>(null);

  // Security
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [sessions, setSessions] = useState<Awaited<ReturnType<typeof getSessions>>>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  // Load profile on mount
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getProfile()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        if (p) {
          setEditName(p.fullName ?? "");
          setEditPhone(p.phone ?? "");
          setAvatarUrl(p.avatarUrl);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  // Load tab-specific data
  useEffect(() => {
    let active = true;
    if (tab === "overview") {
      setOverviewLoading(true);
      Promise.all([getMySkills(), getMyActivity(), getPersonal()])
        .then(([skillsRes, activityRes, personalRes]) => {
          if (!active) return;
          setSkills(skillsRes.items);
          setAvgScore(skillsRes.avgScore);
          setActivity(activityRes.items);
          setDashboardStats(personalRes.stats ?? null);
        })
        .catch(() => {
          if (active) { setSkills([]); setAvgScore(null); setActivity([]); setDashboardStats(null); }
        })
        .finally(() => { if (active) setOverviewLoading(false); });
    } else if (tab === "security") {
      setSessionsLoading(true);
      getSessions()
        .then((s) => { if (active) setSessions(s); })
        .catch(() => { if (active) setSessions([]); })
        .finally(() => { if (active) setSessionsLoading(false); });
    }
    return () => { active = false; };
  }, [tab]);

  const handleSaveProfile = useCallback(async () => {
    setSaving(true);
    setSaved(false);
    try {
      await updateProfile({ fullName: editName, phone: editPhone });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      invalidateProfile();
      const p = await getProfile();
      if (p) { setProfile(p); setEditName(p.fullName ?? ""); setEditPhone(p.phone ?? ""); }
      toast.success("Profile saved.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save profile.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }, [editName, editPhone]);

  const handleChangePassword = useCallback(async () => {
    setPwError(null);
    setPwSuccess(false);
    if (!currentPw || !newPw || newPw !== confirmPw) {
      setPwError("Please fill all fields and ensure passwords match.");
      return;
    }
    setPwLoading(true);
    try {
      await changePassword(currentPw, newPw);
      setPwSuccess(true);
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
      setTimeout(() => setPwSuccess(false), 3000);
      toast.success("Password updated.");
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 400) setPwError(err instanceof ApiError ? err.message : "Current password is incorrect.");
      else if (status === 422) setPwError(err instanceof ApiError ? err.message : "Password does not meet requirements.");
      else setPwError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setPwLoading(false);
    }
  }, [currentPw, newPw, confirmPw]);

  const handleRevokeSession = useCallback(async (id: number) => {
    try {
      await revokeSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      toast.success("Session revoked.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to revoke session.");
    }
  }, []);

  const TABS: { id: Tab; label: string; icon: typeof Star }[] = [
    { id: "overview", label: "Overview", icon: Star },
    { id: "edit", label: "Edit Profile", icon: Edit3 },
    { id: "security", label: "Security", icon: Key },
    { id: "settings", label: "Settings", icon: Settings2 },
    { id: "history", label: "Assessments", icon: ClipboardList },
    { id: "team", label: "My Team", icon: Users },
  ];

  if (loading) {
    return (
      <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text, maxWidth: 960 }}>
        <Skeleton height={200} radius={14} />
        <div style={{ marginTop: 24 }}><Skeleton height={40} width={400} radius={8} /></div>
        <div style={{ marginTop: 24, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Skeleton height={120} radius={12} />
          <Skeleton height={120} radius={12} />
        </div>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text, maxWidth: 960 }}>
        <div style={{ padding: "16px 20px", borderRadius: 12, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)", display: "flex", alignItems: "center", gap: 10 }}>
          <AlertCircle size={18} />
          {error}
        </div>
      </div>
    );
  }

  const displayName = profile?.fullName ?? "—";
  const displayEmail = profile?.email ?? "—";
  const displayPosition = profile?.positionId ? `Position #${profile.positionId}` : "—";
  const displayTeam = "—";
  const displayJoined = profile?.joinedAt ? new Date(profile.joinedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "—";
  const userInitials = displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text, maxWidth: 960 }}>
      {/* Header card */}
      <div style={{ border: `1px solid ${t.border}`, borderRadius: 14, background: t.card, marginBottom: 20, overflow: "hidden" }}>
        {/* Cover strip */}
        <div style={{ height: 80, background: `linear-gradient(135deg, ${t.accent}22 0%, ${t.accent}08 100%)`, borderBottom: `1px solid ${t.border}`, position: "relative" }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: `radial-gradient(${t.accent}18 1px, transparent 1px)`, backgroundSize: "20px 20px" }} />
        </div>

        <div style={{ padding: "0 28px 24px" }}>
          {/* Avatar row */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 20 }}>
            {/* AUT-07: enhanced avatar with upload */}
            <AvatarUpload
              avatarUrl={avatarUrl}
              initials={userInitials}
              t={t}
              onAvatarChange={handleAvatarChange}
            />

            <div style={{ display: "flex", gap: 8, alignItems: "center", paddingBottom: 4 }}>
              <span style={{
                fontSize: 11, fontFamily: FONT_MONO, padding: "3px 9px", borderRadius: 12,
                background: t.accentBg, color: t.accent, border: `1px solid ${t.accentBorder}`,
              }}>{role}</span>
              <button
                onClick={() => setTab("edit")}
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 14px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", cursor: "pointer", fontSize: 12, color: t.textSecondary, fontFamily: FONT_SANS }}
              >
                <Edit3 size={12} strokeWidth={1.5} /> Edit profile
              </button>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{displayName}</h1>
            <MockBadge feature="profile" />
          </div>
          <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 14 }}>{displayPosition} — {displayTeam}</p>

          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            {[
              { Icon: Mail, text: displayEmail },
              { Icon: Building2, text: displayTeam },
              { Icon: Star, text: displayPosition },
              { Icon: Calendar, text: `Joined ${displayJoined}` },
              { Icon: Shield, text: role },
            ].map(({ Icon, text }) => (
              <div key={text} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: t.textSecondary }}>
                <Icon size={13} strokeWidth={1.5} color={t.textMuted} />
                {text}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 2, borderBottom: `1px solid ${t.border}`, marginBottom: 24, flexWrap: "wrap" }}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            style={{
              padding: "8px 14px", background: "none", border: "none", cursor: "pointer",
              fontSize: 13, fontWeight: 500,
              color: tab === id ? t.accent : t.textSecondary,
              borderBottom: tab === id ? `2px solid ${t.accent}` : "2px solid transparent",
              marginBottom: -1, fontFamily: FONT_SANS, transition: "all 120ms",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Overview ── */}
      {tab === "overview" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {/* Skills */}
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden", gridColumn: "span 2" }}>
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 8 }}>
              <Star size={15} strokeWidth={1.5} color={t.accent} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Skill Levels</span>
              <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginLeft: "auto" }}>
                {overviewLoading ? "Loading…" : `${skills.length} skills assessed${avgScore != null ? ` · avg ${avgScore}` : ""}`}
              </span>
            </div>
            {overviewLoading ? (
              <div style={{ padding: "20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <Skeleton height={60} radius={8} /><Skeleton height={60} radius={8} />
                <Skeleton height={60} radius={8} /><Skeleton height={60} radius={8} />
              </div>
            ) : (
              <div style={{ padding: "16px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                {skills.map((s) => (
                  <div key={s.skillsetId}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <div>
                        <span style={{ fontSize: 13, fontWeight: 500 }}>{s.skill}</span>
                        <span style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted, marginLeft: 7 }}>{s.category}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textSecondary }}>{LEVEL_LABEL[s.score]}</span>
                        <span style={{ fontSize: 12, fontFamily: FONT_MONO, fontWeight: 700, color: t.accent }}>L{s.score}</span>
                      </div>
                    </div>
                    <LevelBar level={s.score} max={s.max} accent={t.accent} />
                    <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted, marginTop: 5 }}>Last assessed {s.lastAssessedAt}</div>
                  </div>
                ))}
                {skills.length === 0 && (
                  <div style={{ gridColumn: "span 2", fontSize: 13, color: t.textSecondary, padding: "12px 0" }}>
                    You don't have any assessments yet. Your manager will start one soon.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Stats */}
          {[
            { label: "Avg Skill Level", value: avgScore != null ? String(avgScore) : "—", sub: "across assessed skills", icon: Star },
            { label: "Pending Docs", value: dashboardStats != null ? String(dashboardStats.pendingDocs) : "—", sub: "assigned to you", icon: BookOpen },
            { label: "Active Goals", value: dashboardStats != null ? String(dashboardStats.activeGoals) : "—", sub: "in progress", icon: Target },
            { label: "Active Projects", value: dashboardStats != null ? String(dashboardStats.activeProjects) : "—", sub: "currently allocated", icon: Building2 },
          ].map(({ label, value, sub, icon: Icon }) => (
            <div key={label} style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 12 }}>
                <div style={{ width: 28, height: 28, borderRadius: 7, background: t.accentBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon size={13} strokeWidth={1.5} color={t.accent} />
                </div>
                <span style={{ fontSize: 12, color: t.textSecondary }}>{label}</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: FONT_MONO, color: t.text }}>{value}</div>
              <div style={{ fontSize: 11, color: t.textMuted, marginTop: 2 }}>{sub}</div>
            </div>
          ))}

          {/* Activity */}
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden", gridColumn: "span 2" }}>
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 8 }}>
              <Clock size={15} strokeWidth={1.5} color={t.accent} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Recent Activity</span>
            </div>
            {overviewLoading ? (
              <div style={{ padding: "20px" }}>
                <Skeleton height={48} radius={8} />
                <div style={{ marginTop: 8 }}><Skeleton height={48} radius={8} /></div>
                <div style={{ marginTop: 8 }}><Skeleton height={48} radius={8} /></div>
              </div>
            ) : (
              <div style={{ padding: "8px 20px" }}>
                {activity.map((a, i) => {
                  const meta = ACTIVITY_ICONS[a.type] ?? ACTIVITY_ICONS.login;
                  const Icon = meta.icon;
                  return (
                    <div key={a.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 0", borderBottom: i < activity.length - 1 ? `1px solid ${t.border}` : "none" }}>
                      <div style={{ width: 28, height: 28, borderRadius: 7, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Icon size={13} strokeWidth={1.5} color={meta.color} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13 }}>{a.text}</div>
                      </div>
                      <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted, flexShrink: 0 }}>
                        {new Date(a.occurredAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </div>
                    </div>
                  );
                })}
                {activity.length === 0 && <div style={{ fontSize: 13, color: t.textSecondary, padding: "12px 0" }}>No recent activity.</div>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Edit Profile ── */}
      {tab === "edit" && (
        <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "28px", maxWidth: 560 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 24 }}>Edit Profile</h2>
          {error && (
            <div role="alert" style={{ padding: "9px 12px", borderRadius: 8, fontSize: 13, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)", marginBottom: 16 }}>
              {error}
            </div>
          )}
          {[
            { label: "Full Name", value: editName, onChange: setEditName },
            { label: "Phone", value: editPhone, onChange: setEditPhone },
          ].map((f) => (
            <div key={f.label} style={{ marginBottom: 18 }}>
              <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>{f.label}</label>
              <input
                value={f.value}
                onChange={(e) => f.onChange(e.target.value)}
                type="text"
                style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text }}
                onFocus={(e) => e.target.style.borderColor = t.accent}
                onBlur={(e) => e.target.style.borderColor = t.border}
              />
            </div>
          ))}
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>Email</label>
            <input
              defaultValue={displayEmail}
              disabled
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.bg, color: t.textMuted, cursor: "not-allowed" }}
            />
            <div style={{ fontSize: 11, color: t.textMuted, marginTop: 4 }}>Email is managed by your organization admin.</div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button
              onClick={handleSaveProfile}
              disabled={saving}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 20px", background: saving ? `${t.accent}99` : t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: saving ? "not-allowed" : "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}
            >
              {saving ? <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> : <Save size={13} strokeWidth={2} />}
              {saving ? "Saving…" : "Save changes"}
            </button>
            {saved && <span style={{ fontSize: 12, color: "#10B981", fontFamily: FONT_MONO }}>✓ Saved</span>}
          </div>
        </div>
      )}

      {/* ── Security ── */}
      {tab === "security" && (
        <div style={{ maxWidth: 560 }}>
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "28px", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
              <Key size={15} strokeWidth={1.5} color={t.accent} />
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>Change Password</h2>
            </div>
            {pwError && (
              <div role="alert" style={{ padding: "9px 12px", borderRadius: 8, fontSize: 13, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)", marginBottom: 14 }}>
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div role="alert" style={{ padding: "9px 12px", borderRadius: 8, fontSize: 13, background: "rgba(16,185,129,0.08)", color: "#10B981", border: "1px solid rgba(16,185,129,0.25)", marginBottom: 14 }}>
                Password updated successfully.
              </div>
            )}
            {[
              { label: "Current password", value: currentPw, setter: setCurrentPw },
              { label: "New password", value: newPw, setter: setNewPw },
              { label: "Confirm new password", value: confirmPw, setter: setConfirmPw },
            ].map(({ label, value, setter }, i) => (
              <div key={label} style={{ marginBottom: i < 2 ? 14 : 20 }}>
                <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</label>
                <input
                  type="password"
                  value={value}
                  onChange={(e) => setter(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text }}
                  onFocus={(e) => e.target.style.borderColor = t.accent}
                  onBlur={(e) => e.target.style.borderColor = t.border}
                />
              </div>
            ))}
            <button
              onClick={handleChangePassword}
              disabled={pwLoading}
              style={{ padding: "8px 20px", background: pwLoading ? `${t.accent}99` : t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: pwLoading ? "not-allowed" : "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}
            >
              {pwLoading ? "Updating…" : "Update password"}
            </button>
          </div>

          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "24px" }}>
            <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Active Sessions</h2>
            {sessionsLoading ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <Skeleton height={48} radius={8} />
                <Skeleton height={48} radius={8} />
              </div>
            ) : (
              sessions.map((s, i) => (
                <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: i < sessions.length - 1 ? `1px solid ${t.border}` : "none" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 2 }}>{s.device}</div>
                    <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted }}>{s.ipAddress} · {new Date(s.lastActiveAt).toLocaleString()}</div>
                  </div>
                  {s.current ? (
                    <span style={{ fontSize: 10, fontFamily: FONT_MONO, padding: "2px 8px", borderRadius: 10, background: "rgba(16,185,129,0.1)", color: "#10B981", border: "1px solid rgba(16,185,129,0.3)" }}>Current</span>
                  ) : (
                    <button
                      onClick={() => handleRevokeSession(s.id)}
                      style={{ padding: "5px 10px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "pointer", fontSize: 12, color: "#EF4444", fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 4 }}
                    >
                      <Trash2 size={12} /> Revoke
                    </button>
                  )}
                </div>
              ))
            )}
            {!sessionsLoading && sessions.length === 0 && (
              <div style={{ fontSize: 13, color: t.textSecondary }}>No active sessions.</div>
            )}
          </div>
        </div>
      )}

      {/* ── AUT-08: Settings (notifications + language) ── */}
      {tab === "settings" && (
        <SettingsTab t={t} />
      )}

      {/* ── AUT-09: Assessment History ── */}
      {tab === "history" && (
        <AssessmentHistoryTab t={t} />
      )}

      {/* ── AUT-10: My Team ── */}
      {tab === "team" && (
        <TeamTab t={t} />
      )}

      {/* Spin animation for loaders */}
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:.5; } }
      `}</style>
    </div>
  );
}
