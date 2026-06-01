// AUT-08 · General Settings (notifications + language).
// GET settings from GET /api/profile/me (no dedicated settings GET endpoint).
// PATCH /api/profile/me/settings — { emailNotifications?, language? }
// Field "emailNotifications" matches the UpdateSettingsRequest schema.
import { useState, useEffect, useRef, useCallback } from "react";
import { Bell, Globe, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Theme } from "../../theme";
import { FONT_SANS, FONT_MONO } from "../../theme";
import { getProfileSettings, updateProfileSettings } from "../../../services/profile";
import type { ProfileSettings } from "../../../types/profile";
import { ApiError } from "../../../lib/api/client";

interface SettingsTabProps {
  t: Theme;
  onLanguageChange?: (lang: "en" | "vi") => void;
}

function SkeletonRow({ t }: { t: Theme }) {
  return (
    <div style={{ padding: "16px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
        <div style={{ height: 14, width: 160, borderRadius: 4, background: "rgba(148,163,184,0.15)", animation: "pulse 2s infinite" }} />
        <div style={{ height: 11, width: 240, borderRadius: 4, background: "rgba(148,163,184,0.1)", animation: "pulse 2s infinite" }} />
      </div>
      <div style={{ height: 22, width: 38, borderRadius: 11, background: "rgba(148,163,184,0.15)", animation: "pulse 2s infinite" }} />
    </div>
  );
}

function SavedIndicator({ visible }: { visible: boolean }) {
  return (
    <span style={{
      fontSize: 11, fontFamily: FONT_MONO, color: "#10B981",
      opacity: visible ? 1 : 0, transition: "opacity 400ms",
      whiteSpace: "nowrap", marginLeft: 8,
    }}>
      Saved ✓
    </span>
  );
}

export function SettingsTab({ t, onLanguageChange }: SettingsTabProps) {
  const [settings, setSettings] = useState<ProfileSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notifSaved, setNotifSaved] = useState(false);
  const [langSaved, setLangSaved] = useState(false);
  const notifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const langTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getProfileSettings()
      .then((s) => { if (active) setSettings(s); })
      .catch(() => { toast.error("Failed to load settings."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function flashSaved(which: "notif" | "lang") {
    if (which === "notif") {
      setNotifSaved(true);
      if (notifTimer.current) clearTimeout(notifTimer.current);
      notifTimer.current = setTimeout(() => setNotifSaved(false), 2000);
    } else {
      setLangSaved(true);
      if (langTimer.current) clearTimeout(langTimer.current);
      langTimer.current = setTimeout(() => setLangSaved(false), 2000);
    }
  }

  const handleToggleEmailNotif = useCallback(async () => {
    if (!settings) return;
    const prev = settings;
    // Optimistic update against the "emailNotifications" field.
    const next: ProfileSettings = { ...settings, emailNotifications: !settings.emailNotifications };
    setSettings(next);
    setSaving(true);
    try {
      await updateProfileSettings(next);
      flashSaved("notif");
    } catch (err) {
      setSettings(prev);
      toast.error(err instanceof ApiError ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }, [settings]);

  const handleLanguageChange = useCallback(async (lang: "en" | "vi") => {
    if (!settings) return;
    const prev = settings;
    const next: ProfileSettings = { ...settings, language: lang };
    setSettings(next);
    setSaving(true);
    try {
      await updateProfileSettings(next);
      flashSaved("lang");
      onLanguageChange?.(lang);
      try { localStorage.setItem("sm_language", lang); } catch { /* ignore */ }
    } catch (err) {
      setSettings(prev);
      toast.error(err instanceof ApiError ? err.message : "Failed to save language preference.");
    } finally {
      setSaving(false);
    }
  }, [settings, onLanguageChange]);

  return (
    <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, maxWidth: 560, overflow: "hidden" }}>
      <div style={{ padding: "16px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 8 }}>
        <Bell size={15} strokeWidth={1.5} color={t.accent} />
        <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>Preferences</span>
        {saving && <Loader2 size={14} style={{ marginLeft: "auto", color: t.textMuted, animation: "spin 1s linear infinite" }} />}
      </div>

      {loading ? (
        <>
          <SkeletonRow t={t} />
          <SkeletonRow t={t} />
        </>
      ) : settings ? (
        <div style={{ padding: "8px 0" }}>
          {/* Email notifications toggle — field: emailNotifications */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "16px 24px", borderBottom: `1px solid ${t.border}` }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: t.text }}>Email notifications</span>
                <SavedIndicator visible={notifSaved} />
              </div>
              <div style={{ fontSize: 11, color: t.textMuted, marginTop: 4, maxWidth: 320 }}>
                Security emails (password reset, account lock) are always sent regardless of this setting.
              </div>
            </div>
            <button
              onClick={handleToggleEmailNotif}
              role="switch"
              aria-checked={settings.emailNotifications}
              aria-label="Toggle email notifications"
              disabled={saving}
              style={{
                width: 38, height: 22, borderRadius: 11, flexShrink: 0, marginLeft: 16,
                background: settings.emailNotifications ? t.accent : t.border,
                cursor: saving ? "not-allowed" : "pointer",
                transition: "background 120ms", border: "none", padding: 0, position: "relative",
              }}
            >
              <div style={{
                width: 16, height: 16, borderRadius: "50%", background: "#fff",
                position: "absolute", top: 3,
                left: settings.emailNotifications ? 19 : 3,
                transition: "left 120ms",
              }} />
            </button>
          </div>

          {/* Language dropdown */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Globe size={15} strokeWidth={1.5} color={t.accent} />
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: t.text }}>Language</span>
                  <SavedIndicator visible={langSaved} />
                </div>
                <div style={{ fontSize: 11, color: t.textMuted, marginTop: 2 }}>
                  Changes take effect immediately.
                </div>
              </div>
            </div>
            <select
              value={settings.language}
              onChange={(e) => handleLanguageChange(e.target.value as "en" | "vi")}
              disabled={saving}
              style={{
                padding: "7px 28px 7px 10px", border: `1px solid ${t.border}`, borderRadius: 7,
                background: t.inputBg, color: t.text, fontSize: 13, fontFamily: FONT_SANS,
                cursor: saving ? "not-allowed" : "pointer", outline: "none",
                appearance: "auto",
              }}
            >
              <option value="en">English</option>
              <option value="vi">Tiếng Việt</option>
            </select>
          </div>
        </div>
      ) : (
        <div style={{ padding: "20px 24px", fontSize: 13, color: t.textSecondary, fontFamily: FONT_SANS }}>
          Failed to load preferences.
        </div>
      )}
    </div>
  );
}
