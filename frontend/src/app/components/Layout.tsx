import { useState, useEffect } from "react";
import { Outlet, useNavigate, useLocation } from "react-router";
import {
  LayoutDashboard, Users, Briefcase, BookOpen, Settings,
  Bell, LogOut, Grid3X3, Brain, FolderOpen, Menu, X,
  User, Shield, Sun, Moon, ChevronRight, MessageSquare, UserCheck, BarChart2, FileSearch
} from "lucide-react";
import { getTheme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { getAuth, getDark, setDark, type Role } from "../auth";
import { logout as authLogout, getProfile } from "../../services/auth";
import { seedUnreadCount } from "../../services/notifications";
import { useMock } from "../../lib/env";
import { MockBanner } from "./MockBadge";

const AUTH_MOCK = useMock("auth");

const AI_SUB = [
  { path: "/ai/chat", label: "Agent Chat", icon: MessageSquare },
  { path: "/ai/matching", label: "Resource Matching", icon: UserCheck },
  { path: "/ai/gap", label: "Gap Analysis", icon: BarChart2 },
  { path: "/ai/jd-analyzer", label: "JD Analyzer", icon: FileSearch },
];

const NAV = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/matrix", label: "Team Matrix", icon: Grid3X3, roles: ["MANAGER", "ADMIN"] },
  { path: "/skills", label: "Skills", icon: BookOpen },
  { path: "/projects", label: "Projects", icon: Briefcase },
  { path: "/teams", label: "Teams", icon: Users, roles: ["MANAGER", "ADMIN"] },
  { path: "/documents", label: "Upskill Docs", icon: FolderOpen },
  { path: "/ai", label: "AI Features", icon: Brain, roles: ["MANAGER", "ADMIN"], hasChildren: true },
  { path: "/users", label: "Users", icon: Shield, roles: ["ADMIN"] },
  { path: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
];

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = getAuth();

  const [isDark, setIsDarkState] = useState(() => getDark());
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const t = getTheme(isDark);
  const isAiPage = location.pathname.startsWith('/ai');
  const notifCount = seedUnreadCount();

  // Identity for the sidebar. Mock keeps the demo name; real mode loads the current
  // user from GET /api/users/me (a protected GET that also exercises silent refresh).
  const [displayName, setDisplayName] = useState(AUTH_MOCK ? "Minh Tuấn Lê" : "");
  useEffect(() => {
    if (AUTH_MOCK) return;
    let active = true;
    getProfile().then((p) => { if (active && p) setDisplayName(p.fullName); }).catch(() => {});
    return () => { active = false; };
  }, []);

  function toggleDark() {
    const next = !isDark;
    setIsDarkState(next);
    setDark(next);
  }

  function handleLogout() {
    void authLogout();
    navigate('/login');
  }

  const nav = NAV.filter(n => !n.roles || n.roles.includes(role as Role));

  function getBreadcrumb() {
    if (isAiPage) {
      const sub = AI_SUB.find(s => s.path === location.pathname || (location.pathname === "/ai/jd" && s.path === "/ai/jd-analyzer"));
      return sub ? `AI Features / ${sub.label}` : 'AI Features';
    }
    const item = NAV.find(n => n.path === location.pathname);
    return item?.label ?? location.pathname.slice(1);
  }

  return (
    <div style={{ background: t.bg, height: "100vh", overflow: "hidden", fontFamily: FONT_SANS, color: t.text, display: "flex", flexDirection: "column" }}>
      <MockBanner />
      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
      {/* Sidebar — pinned to the full viewport height; its nav scrolls internally */}
      <aside style={{
        width: sidebarOpen ? 228 : 0,
        minWidth: sidebarOpen ? 228 : 0,
        height: "100%",
        background: t.card,
        borderRight: `1px solid ${t.border}`,
        transition: "width 150ms ease, min-width 150ms ease",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{ padding: "20px 20px 16px", borderBottom: `1px solid ${t.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, background: t.accent,
              display: "flex", alignItems: "center", justifyContent: "center"
            }}>
              <Grid3X3 size={16} color="#fff" strokeWidth={2} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: t.text, whiteSpace: "nowrap" }}>Skill Matrix</div>
              <div style={{ fontSize: 11, color: t.textSecondary, fontFamily: FONT_MONO, whiteSpace: "nowrap" }}>v0.24</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ padding: "12px 10px", flex: 1, overflowY: "auto" }}>
          <div style={{ fontSize: 11, fontWeight: 500, color: t.textMuted, padding: "6px 10px 8px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Navigation
          </div>
          {nav.map(({ path, label, icon: Icon, hasChildren }) => {
            const isAiParent = path === "/ai";
            const active = isAiParent ? isAiPage : location.pathname === path;
            return (
              <div key={path}>
                <button
                  onClick={() => navigate(isAiParent ? '/ai/chat' : path)}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    width: "100%", padding: "8px 10px", borderRadius: 6,
                    background: active ? t.accentBg : "transparent",
                    border: "none", color: active ? t.accent : t.textSecondary,
                    cursor: "pointer", textAlign: "left", fontSize: 13, fontWeight: active ? 500 : 400,
                    fontFamily: FONT_SANS, whiteSpace: "nowrap", transition: "all 120ms", marginBottom: 1,
                  }}
                  onMouseEnter={e => { if (!active) { (e.currentTarget as HTMLButtonElement).style.background = t.cardHover; (e.currentTarget as HTMLButtonElement).style.color = t.text; } }}
                  onMouseLeave={e => { if (!active) { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; } }}
                >
                  <Icon size={15} strokeWidth={active ? 2 : 1.5} />
                  <span style={{ flex: 1 }}>{label}</span>
                  {hasChildren && (
                    <ChevronRight
                      size={12} strokeWidth={1.5}
                      style={{ transform: isAiPage ? "rotate(90deg)" : "none", transition: "transform 150ms" }}
                    />
                  )}
                </button>

                {/* AI sub-menu */}
                {isAiParent && isAiPage && (
                  <div style={{ marginLeft: 10, marginBottom: 2, borderLeft: `2px solid ${t.accentBorder}`, paddingLeft: 8 }}>
                    {AI_SUB.map(({ path: subPath, label: subLabel, icon: SubIcon }) => {
                      const subActive = location.pathname === subPath || (subPath === "/ai/jd-analyzer" && location.pathname === "/ai/jd");
                      return (
                        <button
                          key={subPath}
                          onClick={() => navigate(subPath)}
                          style={{
                            display: "flex", alignItems: "center", gap: 7, width: "100%",
                            padding: "7px 8px", borderRadius: 6, border: "none",
                            background: subActive ? t.accentBg : "transparent",
                            color: subActive ? t.accent : t.textSecondary,
                            cursor: "pointer", textAlign: "left", fontSize: 12,
                            fontWeight: subActive ? 500 : 400, fontFamily: FONT_SANS,
                            whiteSpace: "nowrap", transition: "all 100ms", marginBottom: 1,
                          }}
                          onMouseEnter={e => { if (!subActive) { (e.currentTarget as HTMLButtonElement).style.background = t.cardHover; (e.currentTarget as HTMLButtonElement).style.color = t.text; } }}
                          onMouseLeave={e => { if (!subActive) { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; } }}
                        >
                          <SubIcon size={13} strokeWidth={subActive ? 2 : 1.5} />
                          {subLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User section */}
        <div style={{ padding: "14px 10px", borderTop: `1px solid ${t.border}` }}>
          <button
            onClick={() => navigate('/profile')}
            style={{
              display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8,
              background: location.pathname === '/profile' ? t.accentBg : t.cardHover, marginBottom: 8,
              border: location.pathname === '/profile' ? `1px solid ${t.accentBorder}` : "1px solid transparent",
              cursor: "pointer", width: "100%", textAlign: "left", transition: "all 120ms", fontFamily: FONT_SANS
            }}
          >
            <div style={{
              width: 30, height: 30, borderRadius: 8, background: t.accentBg,
              border: `1px solid ${t.accentBorder}`,
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
            }}>
              <User size={14} color={t.accent} strokeWidth={1.5} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: t.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{displayName}</div>
              <div style={{ fontSize: 11, color: t.accent, fontFamily: FONT_MONO }}>{role}</div>
            </div>
          </button>
          <button
            onClick={handleLogout}
            style={{
              display: "flex", alignItems: "center", gap: 6, width: "100%",
              padding: "7px 10px", borderRadius: 6, background: "transparent", border: "none",
              color: t.textSecondary, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS,
              transition: "all 120ms"
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = t.cardHover; (e.currentTarget as HTMLButtonElement).style.color = t.text; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; }}
          >
            <LogOut size={14} strokeWidth={1.5} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0 }}>
        {/* Topbar */}
        <header style={{
          height: 52, borderBottom: `1px solid ${t.border}`,
          display: "flex", alignItems: "center", padding: "0 20px", gap: 12,
          background: t.card, flexShrink: 0
        }}>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{ background: "none", border: `1px solid ${t.border}`, borderRadius: 6, cursor: "pointer", color: t.textSecondary, padding: "6px 7px", display: "flex", alignItems: "center", transition: "all 120ms" }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLButtonElement).style.color = t.text; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; }}
          >
            {sidebarOpen ? <X size={15} strokeWidth={1.5} /> : <Menu size={15} strokeWidth={1.5} />}
          </button>

          {/* Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: t.textSecondary }}>
            <span>Skill Matrix</span>
            <ChevronRight size={13} strokeWidth={1.5} />
            {isAiPage ? (
              <>
                <span>AI Features</span>
                <ChevronRight size={13} strokeWidth={1.5} />
                <span style={{ color: t.text, fontWeight: 500 }}>
                  {AI_SUB.find(s => s.path === location.pathname || (location.pathname === "/ai/jd" && s.path === "/ai/jd-analyzer"))?.label ?? ""}
                </span>
              </>
            ) : (
              <span style={{ color: t.text, fontWeight: 500 }}>
                {getBreadcrumb()}
              </span>
            )}
          </div>

          <div style={{ flex: 1 }} />

          {/* Theme toggle */}
          <button
            onClick={toggleDark}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "6px 10px",
              border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent",
              cursor: "pointer", color: t.textSecondary, fontSize: 12, fontFamily: FONT_SANS,
              transition: "all 120ms"
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLButtonElement).style.color = t.text; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; }}
          >
            {isDark ? <Sun size={14} strokeWidth={1.5} /> : <Moon size={14} strokeWidth={1.5} />}
            {isDark ? "Light" : "Dark"}
          </button>

          {/* Notifications */}
          <button style={{
            position: "relative", background: "none", border: `1px solid ${t.border}`, borderRadius: 6,
            cursor: "pointer", color: t.textSecondary, padding: "6px 7px", display: "flex", alignItems: "center", transition: "all 120ms"
          }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; }}
          >
            <Bell size={15} strokeWidth={1.5} />
            {notifCount > 0 && (
              <span style={{
                position: "absolute", top: -3, right: -3, width: 16, height: 16,
                background: t.accent, borderRadius: "50%", fontSize: 9,
                color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: FONT_MONO, border: `2px solid ${t.card}`
              }}>{notifCount}</span>
            )}
          </button>

          {/* Avatar */}
          <button
            onClick={() => navigate('/profile')}
            title="View profile"
            style={{
              width: 32, height: 32, borderRadius: 8,
              background: location.pathname === '/profile' ? t.accent : t.accentBg,
              border: `1px solid ${location.pathname === '/profile' ? t.accent : t.accentBorder}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", transition: "all 120ms", padding: 0
            }}
          >
            <User size={15} color={location.pathname === '/profile' ? "#fff" : t.accent} strokeWidth={1.5} />
          </button>
        </header>

        <main style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          <Outlet context={{ t, role }} />
        </main>
      </div>
      </div>
    </div>
  );
}
