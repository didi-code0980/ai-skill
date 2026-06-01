// AUT-10 · View My Team Info
// GET /api/profile/me/team → MyTeamResponse { team: MyTeamSummary|null, members: TeammateResponse[] }
// TeammateResponse: { id, code, name, initials, position, topSkills: TopSkillResponse[] }
// TopSkillResponse: { skill, score }
// Note: avatarUrl and allSkills are NOT returned by the API — use initials fallback.
import { useState, useEffect, useCallback } from "react";
import { X, Users, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { Theme } from "../../theme";
import { FONT_SANS, FONT_MONO } from "../../theme";
import { getTeamInfo } from "../../../services/profile";
import type { TeamData, Teammate, SkillScore } from "../../../types/profile";
import { ApiError } from "../../../lib/api/client";

interface TeamTabProps {
  t: Theme;
}

function InitialsAvatar({ initials, size, t }: { initials: string; size: number; t: Theme }) {
  const radius = size * 0.22;
  return (
    <div style={{
      width: size, height: size, borderRadius: radius,
      background: t.accentBg, border: `1px solid ${t.accentBorder}`,
      display: "flex", alignItems: "center", justifyContent: "center",
      flexShrink: 0,
      fontSize: size * 0.32, fontWeight: 700, color: t.accent, fontFamily: FONT_MONO,
    }}>
      {initials}
    </div>
  );
}

function scoreColor(score: number): { bg: string; color: string; border: string } {
  if (score >= 4) return { bg: "rgba(16,185,129,0.08)", color: "#10B981", border: "rgba(16,185,129,0.2)" };
  if (score === 3) return { bg: "rgba(245,158,11,0.08)", color: "#F59E0B", border: "rgba(245,158,11,0.2)" };
  return { bg: "rgba(239,68,68,0.08)", color: "#EF4444", border: "rgba(239,68,68,0.2)" };
}

function SkillChip({ skill, t }: { skill: SkillScore; t: Theme }) {
  const c = scoreColor(skill.score);
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 3, padding: "2px 7px",
      borderRadius: 10, background: c.bg, color: c.color, border: `1px solid ${c.border}`,
      fontSize: 11, fontFamily: FONT_MONO, whiteSpace: "nowrap",
    }}>
      {skill.skill} · {skill.score}
    </span>
  );
}

// ─── Skeleton cards ───────────────────────────────────────────────────────────

function SkeletonCard({ t }: { t: Theme }) {
  return (
    <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <div style={{ width: 44, height: 44, borderRadius: 10, background: "rgba(148,163,184,0.15)", animation: "pulse 2s infinite" }} />
        <div style={{ flex: 1 }}>
          <div style={{ height: 13, width: 120, borderRadius: 4, background: "rgba(148,163,184,0.15)", animation: "pulse 2s infinite", marginBottom: 6 }} />
          <div style={{ height: 11, width: 80, borderRadius: 4, background: "rgba(148,163,184,0.1)", animation: "pulse 2s infinite" }} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[70, 90, 65].map((w, i) => (
          <div key={i} style={{ height: 20, width: w, borderRadius: 10, background: "rgba(148,163,184,0.1)", animation: "pulse 2s infinite" }} />
        ))}
      </div>
    </div>
  );
}

// ─── Slide-over panel ─────────────────────────────────────────────────────────
// Shows top skills only (API returns topSkills; no allSkills endpoint).

function SlideOver({ mate, t, onClose }: { mate: Teammate; t: Theme; onClose: () => void }) {
  const sorted = [...mate.topSkills].sort((a, b) => b.score - a.score);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div
        style={{ position: "fixed", inset: 0, zIndex: 900, background: "rgba(0,0,0,0.4)" }}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${mate.name} profile`}
        style={{
          position: "fixed", top: 0, right: 0, bottom: 0, zIndex: 901,
          width: 380, maxWidth: "100vw",
          background: t.card, borderLeft: `1px solid ${t.border}`,
          display: "flex", flexDirection: "column", fontFamily: FONT_SANS,
          overflowY: "auto",
          animation: "slideInRight 200ms ease",
        }}
      >
        {/* Header */}
        <div style={{ padding: "20px 20px 16px", borderBottom: `1px solid ${t.border}`, flexShrink: 0 }}>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", color: t.textSecondary, padding: 4, display: "flex" }}>
              <X size={18} />
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* No avatarUrl from API — always use initials */}
            <InitialsAvatar initials={mate.initials} size={56} t={t} />
            <div>
              <div style={{ fontSize: 16, fontWeight: 600, color: t.text, marginBottom: 3 }}>{mate.name}</div>
              <div style={{ fontSize: 12, color: t.textSecondary }}>{mate.position ?? "—"}</div>
            </div>
          </div>
        </div>

        {/* Skills — sorted by score DESC (self-scores only; no manager scores per privacy rules) */}
        <div style={{ flex: 1, padding: "16px 20px", overflowY: "auto" }}>
          <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 12 }}>
            Skills · Self assessment
          </div>
          {sorted.length === 0 ? (
            <div style={{ fontSize: 13, color: t.textMuted }}>No skills recorded.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {sorted.map((s) => {
                const c = scoreColor(s.score);
                return (
                  <div key={s.skill} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", borderRadius: 8, border: `1px solid ${t.border}`, background: t.bg }}>
                    {/* API field: "skill" (not "skillName") */}
                    <span style={{ fontSize: 13, color: t.text }}>{s.skill}</span>
                    {/* API field: "score" (not "selfScore") */}
                    <span style={{ fontSize: 12, fontFamily: FONT_MONO, fontWeight: 700, padding: "2px 8px", borderRadius: 8, background: c.bg, color: c.color, border: `1px solid ${c.border}` }}>
                      {s.score} / 5
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── TeamTab ──────────────────────────────────────────────────────────────────

export function TeamTab({ t }: TeamTabProps) {
  const [teamData, setTeamData] = useState<TeamData | null | "none">(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMate, setSelectedMate] = useState<Teammate | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getTeamInfo()
      .then((res) => setTeamData(res ?? "none"))
      .catch((err) => {
        const msg = err instanceof ApiError ? err.message : "Failed to load team info.";
        setError(msg);
        toast.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div>
        <div style={{ height: 56, borderRadius: 12, background: "rgba(148,163,184,0.1)", marginBottom: 20, animation: "pulse 2s infinite" }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} t={t} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: "48px 0", textAlign: "center", fontFamily: FONT_SANS }}>
        <div style={{ fontSize: 13, color: "#EF4444", marginBottom: 16 }}>{error}</div>
        <button
          onClick={load}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", border: `1px solid ${t.border}`, borderRadius: 7, background: "transparent", cursor: "pointer", fontSize: 13, color: t.textSecondary, fontFamily: FONT_SANS }}
        >
          <RotateCcw size={13} /> Retry
        </button>
      </div>
    );
  }

  // No team assigned: API returns { team: null, members: [] }
  if (teamData === "none" || !teamData || !teamData.team) {
    return (
      <div style={{ padding: "64px 24px", textAlign: "center", fontFamily: FONT_SANS }}>
        <Users size={36} color={t.textMuted} strokeWidth={1} style={{ marginBottom: 16 }} />
        <div style={{ fontSize: 14, color: t.text, fontWeight: 500, marginBottom: 8 }}>No team yet</div>
        <div style={{ fontSize: 13, color: t.textSecondary }}>You haven't been assigned to a team yet.</div>
      </div>
    );
  }

  const { team, members } = teamData;

  // Derive manager initials from name for the banner.
  const managerInitials = (team.managerName ?? "?").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <>
      {/* Team banner */}
      <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "16px 20px", marginBottom: 20, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* API field: team.name */}
          <div style={{ fontSize: 15, fontWeight: 700, color: t.text, marginBottom: 2 }}>{team.name}</div>
          <div style={{ fontSize: 12, color: t.textSecondary }}>Manager</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <InitialsAvatar initials={managerInitials} size={32} t={t} />
          {/* API field: team.managerName */}
          <span style={{ fontSize: 13, fontWeight: 500, color: t.text }}>{team.managerName ?? "—"}</span>
        </div>
      </div>

      {/* Teammate grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
        {members.map((mate) => (
          <button
            key={mate.id}  // API field: "id" (not "userId")
            onClick={() => setSelectedMate(mate)}
            style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "20px", textAlign: "left", cursor: "pointer", transition: "border-color 120ms, background 120ms", fontFamily: FONT_SANS }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLButtonElement).style.background = t.cardHover; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; (e.currentTarget as HTMLButtonElement).style.background = t.card; }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              {/* API field: "initials" (derived by backend) */}
              <InitialsAvatar initials={mate.initials} size={44} t={t} />
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* API field: "name" (not "fullName") */}
                <div style={{ fontSize: 13, fontWeight: 600, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mate.name}</div>
                {/* API field: "position" (nullable) */}
                <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mate.position ?? "—"}</div>
              </div>
            </div>
            {/* Top 3 skill chips — TopSkillResponse: { skill, score } */}
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {mate.topSkills.slice(0, 3).map((s) => (
                <SkillChip key={s.skill} skill={s} t={t} />
              ))}
            </div>
          </button>
        ))}
      </div>

      {/* Slide-over */}
      {selectedMate && (
        <SlideOver mate={selectedMate} t={t} onClose={() => setSelectedMate(null)} />
      )}

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }
      `}</style>
    </>
  );
}
