import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Grid3X3, Eye, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { getTheme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { getDark } from "../auth";
import { resetPassword } from "../../services/auth";
import { ApiError } from "../../lib/api/client";
import { MockCornerBadge } from "./MockBadge";

// AUT-01 reset password. Reads ?token= from the email link, enforces the password
// policy live, then POSTs to /api/auth/reset-password.
const POLICY = [
  { label: "8–32 characters", test: (p: string) => p.length >= 8 && p.length <= 32 },
  { label: "1 uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "1 digit", test: (p: string) => /\d/.test(p) },
  { label: "1 special character", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const t = getTheme(getDark());

  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const policyOk = POLICY.every((r) => r.test(next));
  const matchOk = next.length > 0 && next === confirm;
  const canSubmit = !!token && policyOk && matchOk && !loading;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;
    setLoading(true);
    resetPassword(token, next)
      .then(() => setDone(true))
      .catch((err) => {
        setLoading(false);
        const status = err instanceof ApiError ? err.status : 0;
        if (status === 400) setError("This link is invalid or has expired. Request a new one.");
        else if (status === 422) setError(err instanceof ApiError ? err.message : "Password does not meet requirements.");
        else if (status === 0 || status === 503) setError("Service temporarily unavailable. Please try again.");
        else setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      });
  };

  return (
    <>
      <MockCornerBadge />
      <div style={{ minHeight: "100vh", background: t.bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_SANS, color: t.text, padding: 24 }}>
      <div style={{ width: 420, background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: t.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Grid3X3 size={16} color="#fff" strokeWidth={2} />
          </div>
          <span style={{ fontSize: 15, fontWeight: 600 }}>Skill Matrix</span>
        </div>

        {done ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <CheckCircle2 size={18} color="#10B981" strokeWidth={1.5} />
              <h1 style={{ fontSize: 18, fontWeight: 600 }}>Password reset</h1>
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 20 }}>You can now sign in with your new password.</p>
            <button onClick={() => navigate("/login")} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: 500, fontFamily: FONT_SANS }}>
              <span>Go to sign in</span><ArrowRight size={15} strokeWidth={2} />
            </button>
          </div>
        ) : !token ? (
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>Invalid reset link</h1>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 20 }}>This link is missing its token. Request a new one.</p>
            <button onClick={() => navigate("/forgot-password")} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: 500, fontFamily: FONT_SANS }}>
              Request a reset link
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h1 style={{ fontSize: 18, fontWeight: 600 }}>Set a new password</h1>
            {([["New password", next, setNext], ["Confirm new password", confirm, setConfirm]] as const).map(([label, value, setter]) => (
              <div key={label}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>{label}</label>
                <div style={{ position: "relative" }}>
                  <input type={show ? "text" : "password"} value={value} onChange={(e) => setter(e.target.value)}
                    style={{ width: "100%", padding: "9px 40px 9px 12px", fontSize: 14, border: `1px solid ${t.border}`, borderRadius: 8, background: t.inputBg, color: t.text, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS }} />
                  <button type="button" onClick={() => setShow(!show)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: t.textSecondary, padding: 0, display: "flex" }}>
                    {show ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
                  </button>
                </div>
              </div>
            ))}

            <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "10px 12px", background: t.bg, border: `1px solid ${t.border}`, borderRadius: 8 }}>
              {POLICY.map((r) => {
                const ok = r.test(next);
                return <div key={r.label} style={{ fontSize: 12, fontFamily: FONT_MONO, color: ok ? "#10B981" : t.textMuted }}>{ok ? "✓" : "○"} {r.label}</div>;
              })}
              <div style={{ fontSize: 12, fontFamily: FONT_MONO, color: matchOk ? "#10B981" : t.textMuted }}>{matchOk ? "✓" : "○"} passwords match</div>
            </div>

            {error && (
              <div role="alert" style={{ padding: "9px 12px", borderRadius: 8, fontSize: 13, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)" }}>{error}</div>
            )}

            <button type="submit" disabled={!canSubmit}
              style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 20px", background: canSubmit ? t.accent : `${t.accent}80`, color: "#fff", border: "none", borderRadius: 8, cursor: canSubmit ? "pointer" : "not-allowed", fontSize: 14, fontWeight: 500, fontFamily: FONT_SANS, marginTop: 4 }}>
              {loading ? "Resetting…" : <><span>Reset password</span><ArrowRight size={15} strokeWidth={2} /></>}
            </button>
          </form>
        )}
      </div>
    </div>
    </>
  );
}
