import { useState } from "react";
import { useNavigate } from "react-router";
import { Grid3X3, Eye, EyeOff, ArrowRight } from "lucide-react";
import { getTheme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { getDark, type Role } from "../auth";
import { login as authLogin } from "../../services/auth";
import { useMock } from "../../lib/env";
import { ApiError } from "../../lib/api/client";
import { MockCornerBadge } from "./MockBadge";

const AUTH_MOCK = useMock("auth");

function loginErrorMessage(err: unknown): string {
  const status = err instanceof ApiError ? err.status : 0;
  if (status === 401) return "Invalid email or password.";
  if (status === 423) return "Account locked. Try again in 15 minutes.";
  if (status === 403) return "This account is not active. Contact your administrator.";
  if (status === 0 || status === 503) return "Service temporarily unavailable. Please try again.";
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}

const PANEL_BG  = "#1D4ED8";
const PANEL_MID = "#2563EB";
const PANEL_ACC = "#60A5FA";
const PANEL_FG  = "#FFFFFF";

export function Login() {
  const navigate = useNavigate();
  const t = getTheme(getDark());

  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<Role>("ADMIN");
  const [focused, setFocused] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    if (AUTH_MOCK) {
      // Demo: the role picker drives the session; keep the original feel.
      setTimeout(() => {
        void authLogin(role, email, pass);
        navigate('/dashboard');
      }, 700);
      return;
    }
    authLogin(role, email, pass)
      .then((res) => navigate(res.requiresPasswordChange ? '/change-password' : '/dashboard'))
      .catch((err) => {
        setLoading(false);
        setError(loginErrorMessage(err));
      });
  };

  const inputStyle = (name: string) => ({
    width: "100%", padding: "9px 12px", fontSize: 14,
    border: `1px solid ${focused === name ? t.accent : t.border}`,
    borderRadius: 8, background: t.inputBg, color: t.text,
    outline: "none", boxSizing: "border-box" as const,
    fontFamily: FONT_SANS, transition: "border-color 120ms",
    boxShadow: focused === name ? `0 0 0 3px ${t.accentBg}` : "none",
  });

  return (
    <>
      <MockCornerBadge />
      <div style={{ minHeight: "100vh", background: t.bg, display: "flex", fontFamily: FONT_SANS, color: t.text }}>
      {/* Left panel — corporate blue */}
      <div style={{
        flex: 1, background: PANEL_BG, display: "flex", flexDirection: "column",
        padding: 48, position: "relative", overflow: "hidden"
      }}>
        {/* Decorative blobs */}
        <div style={{ position: "absolute", top: -90, right: -90, width: 320, height: 320, borderRadius: "50%", background: "rgba(255,255,255,0.06)" }} />
        <div style={{ position: "absolute", top: 120, right: -40, width: 180, height: 180, borderRadius: "50%", background: "rgba(255,255,255,0.04)" }} />
        <div style={{ position: "absolute", bottom: -60, left: -70, width: 260, height: 260, borderRadius: "50%", background: "rgba(96,165,250,0.12)" }} />
        <div style={{ position: "absolute", bottom: 160, left: 30, width: 100, height: 100, borderRadius: "50%", background: "rgba(255,255,255,0.05)" }} />

        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "auto", position: "relative" }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Grid3X3 size={18} color={PANEL_FG} />
          </div>
          <span style={{ fontSize: 16, fontWeight: 600, color: PANEL_FG }}>Skill Matrix</span>
        </div>

        {/* Hero text */}
        <div style={{ marginTop: "auto", paddingBottom: 24, position: "relative" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", border: `1px solid ${PANEL_ACC}60`, borderRadius: 20, marginBottom: 18, background: "rgba(255,255,255,0.1)" }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: PANEL_ACC }} />
            <span style={{ fontSize: 11, color: PANEL_ACC, fontFamily: FONT_MONO, letterSpacing: "0.04em" }}>SKILL INTELLIGENCE PLATFORM</span>
          </div>

          <h2 style={{ fontSize: 30, fontWeight: 600, color: PANEL_FG, marginBottom: 14, lineHeight: 1.3 }}>
            See, develop, and<br />deploy your people's skills
          </h2>
          <p style={{ fontSize: 14, color: "rgba(255,255,255,0.7)", lineHeight: 1.7, maxWidth: 340 }}>
            One platform for employees, managers, and admins — with AI that accelerates the work without replacing the judgment.
          </p>

          {/* Stats row */}
          <div style={{ display: "flex", gap: 0, marginTop: 36 }}>
            {[["50+", "Skillsets tracked"], ["12", "AI features"], ["3", "Access roles"]].map(([v, l], i) => (
              <div key={l} style={{ flex: 1, paddingRight: 24, borderRight: i < 2 ? "1px solid rgba(255,255,255,0.15)" : "none", paddingLeft: i > 0 ? 24 : 0 }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: PANEL_ACC, fontFamily: FONT_MONO }}>{v}</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>{l}</div>
              </div>
            ))}
          </div>

          {/* Color swatches */}
          <div style={{ display: "flex", gap: 6, marginTop: 36, alignItems: "center" }}>
            {[PANEL_FG, PANEL_MID, PANEL_ACC, PANEL_BG].map((c, i) => (
              <div key={i} style={{ width: i === 3 ? 28 : 18, height: 18, borderRadius: 4, background: c, border: "1px solid rgba(255,255,255,0.2)", opacity: i === 0 ? 0.9 : 1 }} />
            ))}
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginLeft: 6, fontFamily: FONT_MONO }}>palette</span>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div style={{ width: 460, display: "flex", alignItems: "center", justifyContent: "center", padding: 48, background: t.card }}>
        <div style={{ width: "100%" }}>
          <div style={{ marginBottom: 32 }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 6, color: t.text }}>Welcome back</h1>
            <p style={{ fontSize: 14, color: t.textSecondary }}>Sign in to your workspace</p>
          </div>

          {/* Demo role picker — mock mode only (no role picker against the real backend) */}
          {AUTH_MOCK && (
          <div style={{ marginBottom: 24, padding: "14px 16px", border: `1px solid ${t.border}`, borderRadius: 10, background: t.bg }}>
            <div style={{ fontSize: 11, fontWeight: 500, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
              Demo mode — pick a role
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {(["USER", "MANAGER", "ADMIN"] as const).map(r => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  style={{
                    flex: 1, padding: "7px 0", fontSize: 12, fontWeight: 500,
                    fontFamily: FONT_MONO, border: `1px solid ${role === r ? t.accent : t.border}`,
                    background: role === r ? t.accentBg : "transparent",
                    color: role === r ? t.accent : t.textSecondary,
                    borderRadius: 6, cursor: "pointer", transition: "all 120ms"
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6, color: t.text }}>Email</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="name@company.vn"
                style={inputStyle("email")}
                onFocus={() => setFocused("email")} onBlur={() => setFocused(null)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6, color: t.text }}>Password</label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPass ? "text" : "password"} value={pass} onChange={e => setPass(e.target.value)}
                  placeholder="Enter your password"
                  style={{ ...inputStyle("pass"), paddingRight: 40 }}
                  onFocus={() => setFocused("pass")} onBlur={() => setFocused(null)}
                />
                <button
                  type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: t.textSecondary, padding: 0, display: "flex" }}
                >
                  {showPass ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 7, cursor: "pointer", fontSize: 13, color: t.textSecondary }}>
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ accentColor: t.accent, width: 14, height: 14 }} />
                Remember me
              </label>
              <button type="button" onClick={() => navigate('/forgot-password')} style={{ background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500, padding: 0 }}>
                Forgot password?
              </button>
            </div>

            {error && (
              <div role="alert" style={{
                padding: "9px 12px", borderRadius: 8, fontSize: 13,
                background: "rgba(239,68,68,0.08)", color: "#EF4444",
                border: "1px solid rgba(239,68,68,0.25)"
              }}>
                {error}
              </div>
            )}

            <button
              type="submit" disabled={loading}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                padding: "10px 20px", background: loading ? `${t.accent}99` : t.accent,
                color: "#fff", border: "none", borderRadius: 8, cursor: loading ? "not-allowed" : "pointer",
                fontSize: 14, fontWeight: 500, fontFamily: FONT_SANS, marginTop: 4,
                transition: "background 120ms"
              }}
            >
              {loading ? "Signing in…" : <><span>Sign in</span><ArrowRight size={15} strokeWidth={2} /></>}
            </button>
          </form>

          <p style={{ textAlign: "center", fontSize: 12, color: t.textMuted, marginTop: 24 }}>
            © 2026 Skill Matrix · <span style={{ fontFamily: FONT_MONO }}>v0.24</span>
          </p>
        </div>
      </div>
    </div>
    </>
  );
}
