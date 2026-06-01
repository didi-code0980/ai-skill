import { useState } from "react";
import { useNavigate } from "react-router";
import { Grid3X3, ArrowRight, ArrowLeft, MailCheck } from "lucide-react";
import { getTheme } from "../theme";
import { FONT_SANS } from "../theme";
import { getDark } from "../auth";
import { forgotPassword } from "../../services/auth";
import { MockCornerBadge } from "./MockBadge";

// AUT-01 forgot password. Always shows the same generic confirmation — the API never
// reveals whether the email exists (no enumeration).
export function ForgotPassword() {
  const navigate = useNavigate();
  const t = getTheme(getDark());
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    // Always resolve to the same UI, even on error (no enumeration / no leak).
    forgotPassword(email).finally(() => { setLoading(false); setSent(true); });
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

        {sent ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <MailCheck size={18} color={t.accent} strokeWidth={1.5} />
              <h1 style={{ fontSize: 18, fontWeight: 600 }}>Check your email</h1>
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary, lineHeight: 1.6, marginBottom: 20 }}>
              If an account exists for <b style={{ color: t.text }}>{email}</b>, you'll receive a
              link to reset your password (valid for 1 hour).
            </p>
            <button onClick={() => navigate("/login")} style={linkBtn(t)}>
              <ArrowLeft size={15} strokeWidth={2} /> Back to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>Forgot your password?</h1>
            <p style={{ fontSize: 13, color: t.textSecondary, marginBottom: 20 }}>
              Enter your email and we'll send you a reset link.
            </p>
            <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Email</label>
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus
              style={{ width: "100%", padding: "9px 12px", fontSize: 14, border: `1px solid ${t.border}`, borderRadius: 8, background: t.inputBg, color: t.text, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, marginBottom: 16 }}
            />
            <button type="submit" disabled={!email.trim() || loading}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%",
                padding: "10px 20px", background: email.trim() && !loading ? t.accent : `${t.accent}80`,
                color: "#fff", border: "none", borderRadius: 8, cursor: email.trim() && !loading ? "pointer" : "not-allowed",
                fontSize: 14, fontWeight: 500, fontFamily: FONT_SANS,
              }}>
              {loading ? "Sending…" : <><span>Send reset link</span><ArrowRight size={15} strokeWidth={2} /></>}
            </button>
            <button type="button" onClick={() => navigate("/login")} style={{ ...linkBtn(t), marginTop: 16 }}>
              <ArrowLeft size={15} strokeWidth={2} /> Back to sign in
            </button>
          </form>
        )}
      </div>
    </div>
    </>
  );
}

function linkBtn(t: ReturnType<typeof getTheme>): React.CSSProperties {
  return { display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500, padding: 0 };
}
