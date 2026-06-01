import { useState, useEffect, useCallback, useRef } from "react";
import { Search, Plus, Lock, Unlock, Trash2, Eye, X, AlertTriangle, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { listUsers, createUser, setUserStatus, type User, type CreateUserRequest } from "../../services/users";
import { getProfile } from "../../services/auth";
import { ApiError } from "../../lib/api/client";
import type { PageResponse } from "../../lib/api/types";

const STATUS_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  ACTIVE: { bg: "rgba(16,185,129,0.1)", color: "#10B981", border: "rgba(16,185,129,0.3)" },
  LOCKED: { bg: "rgba(245,158,11,0.1)", color: "#F59E0B", border: "rgba(245,158,11,0.3)" },
  DELETED: { bg: "rgba(113,113,122,0.1)", color: "#71717A", border: "rgba(113,113,122,0.3)" },
};

const ROLE_COLORS: Record<string, string> = { ADMIN: "#2563EB", MANAGER: "#0EA5E9", USER: "#64748B" };

function Avatar({ name, t }: { name: string; t: Theme }) {
  const initials = name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div style={{ width: 32, height: 32, borderRadius: 8, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function Skeleton({ height = 16, width = "100%", radius = 6 }: { height?: number; width?: string | number; radius?: number }) {
  return (
    <div style={{ height, width, borderRadius: radius, background: "rgba(148,163,184,0.15)", animation: "pulse 2s cubic-bezier(0.4,0,0.6,1) infinite" }} />
  );
}

function formatDate(d?: string | null) {
  if (!d) return "—";
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatDateShort(d?: string | null) {
  if (!d) return "—";
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Simple debounce hook
function useDebounce<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function Users({ t }: { t: Theme }) {
  const [data, setData] = useState<PageResponse<User> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);

  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const debouncedQuery = useDebounce(query, 300);

  const [showCreate, setShowCreate] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{ user: User; action: "LOCK" | "UNLOCK" | "DELETE" } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Load current user id for self-prevention
  useEffect(() => {
    getProfile().then((p) => { if (p) setCurrentUserId(p.id); }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listUsers({
        keyword: debouncedQuery || undefined,
        status: statusFilter,
        page,
        size,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, statusFilter, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (body: CreateUserRequest) => {
    setCreateLoading(true);
    try {
      await createUser(body);
      setShowCreate(false);
      setPage(1);
      await load();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to create user.";
      alert(msg); // simple error display for now
    } finally {
      setCreateLoading(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setConfirmLoading(true);
    try {
      await setUserStatus(confirmAction.user.id, confirmAction.action);
      await load();
      setConfirmAction(null);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Action failed.";
      setError(msg);
    } finally {
      setConfirmLoading(false);
    }
  };

  const items = data?.items ?? [];
  const total = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const canPrev = page > 1;
  const canNext = page < totalPages;

  return (
    <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>USM · User Management</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Users</h1>
            <p style={{ fontSize: 13, color: t.textSecondary }}>
              {loading ? "Loading…" : `${total} accounts · ${items.filter((u) => u.status === "ACTIVE").length} active`}
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}
          >
            <Plus size={14} strokeWidth={2} /> New user
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: "10px 14px", borderRadius: 8, fontSize: 13, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)", marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
          <AlertTriangle size={14} /> {error}
        </div>
      )}

      {/* Toolbar */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, border: `1px solid ${t.border}`, borderRadius: 8, padding: "8px 12px", background: t.card }}>
          <Search size={14} strokeWidth={1.5} color={t.textMuted} />
          <input
            value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Search name or email…"
            style={{ border: "none", outline: "none", fontSize: 13, color: t.text, background: "transparent", flex: 1, fontFamily: FONT_SANS }}
          />
        </div>
        <div style={{ display: "flex", border: `1px solid ${t.border}`, borderRadius: 8, overflow: "hidden" }}>
          {["ALL", "ACTIVE", "LOCKED", "DELETED"].map((s, i) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              style={{
                padding: "8px 14px", fontSize: 12, fontFamily: FONT_MONO,
                background: statusFilter === s ? t.accent : t.card,
                color: statusFilter === s ? "#fff" : t.textSecondary,
                border: "none", borderLeft: i > 0 ? `1px solid ${t.border}` : "none",
                cursor: "pointer", transition: "all 120ms"
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: t.bg }}>
              {["Code", "Name", "Role", "Status", "Position", "Team", "Joined", "Last Login", ""].map((h) => (
                <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, fontWeight: 500, borderBottom: `1px solid ${t.border}`, textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: i < 4 ? `1px solid ${t.border}` : "none" }}>
                  <td colSpan={9} style={{ padding: "14px 16px" }}>
                    <Skeleton height={20} radius={6} />
                  </td>
                </tr>
              ))
            ) : (
              items.map((u, i) => {
                const ss = STATUS_STYLES[u.status] || STATUS_STYLES.ACTIVE;
                const isSelf = currentUserId === u.id;
                return (
                  <tr key={u.id} style={{ borderBottom: i < items.length - 1 ? `1px solid ${t.border}` : "none", opacity: u.status === "DELETED" ? 0.6 : 1 }}>
                    <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{u.code}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Avatar name={u.fullName} t={t} />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{u.fullName}</div>
                          <div style={{ fontSize: 11, color: t.textMuted }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: ROLE_COLORS[u.role] ?? t.textSecondary, fontWeight: 500 }}>{u.role}</span>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span style={{ fontSize: 11, fontFamily: FONT_MONO, padding: "3px 8px", borderRadius: 12, background: ss.bg, color: ss.color, border: `1px solid ${ss.border}` }}>
                        {u.status}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 12, color: t.textSecondary }}>{u.position ?? "—"}</td>
                    <td style={{ padding: "12px 16px", fontSize: 12, color: t.textSecondary }}>{u.team ?? "—"}</td>
                    <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{formatDateShort(u.joinedAt)}</td>
                    <td style={{ padding: "12px 16px", fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>{formatDateShort(u.lastLoginAt)}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button title="View" style={{ padding: "5px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "pointer", color: t.textSecondary, display: "flex", transition: "all 120ms" }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLButtonElement).style.color = t.text; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; }}
                        >
                          <Eye size={13} strokeWidth={1.5} />
                        </button>
                        {u.status === "ACTIVE" ? (
                          <button
                            title={isSelf ? "You cannot lock your own account" : "Lock"}
                            disabled={isSelf}
                            onClick={() => !isSelf && setConfirmAction({ user: u, action: "LOCK" })}
                            style={{ padding: "5px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: isSelf ? "not-allowed" : "pointer", color: isSelf ? t.textMuted : t.textSecondary, display: "flex", transition: "all 120ms", opacity: isSelf ? 0.4 : 1 }}
                            onMouseEnter={(e) => { if (!isSelf) { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLButtonElement).style.color = t.text; } }}
                            onMouseLeave={(e) => { if (!isSelf) { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; } }}
                          >
                            <Lock size={13} strokeWidth={1.5} />
                          </button>
                        ) : u.status === "LOCKED" ? (
                          <button
                            title="Unlock"
                            onClick={() => setConfirmAction({ user: u, action: "UNLOCK" })}
                            style={{ padding: "5px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "pointer", color: t.textSecondary, display: "flex", transition: "all 120ms" }}
                            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLButtonElement).style.color = t.text; }}
                            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; (e.currentTarget as HTMLButtonElement).style.color = t.textSecondary; }}
                          >
                            <Unlock size={13} strokeWidth={1.5} />
                          </button>
                        ) : (
                          <button disabled style={{ padding: "5px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: "not-allowed", color: t.textMuted, display: "flex", opacity: 0.4 }}>
                            <Lock size={13} strokeWidth={1.5} />
                          </button>
                        )}
                        <button
                          title={isSelf ? "You cannot delete your own account" : "Delete"}
                          disabled={isSelf}
                          onClick={() => !isSelf && setConfirmAction({ user: u, action: "DELETE" })}
                          style={{ padding: "5px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: "transparent", cursor: isSelf ? "not-allowed" : "pointer", color: isSelf ? t.textMuted : "#EF4444", display: "flex", transition: "all 120ms", opacity: isSelf ? 0.4 : 1 }}
                          onMouseEnter={(e) => { if (!isSelf) { (e.currentTarget as HTMLButtonElement).style.borderColor = "#EF4444"; } }}
                          onMouseLeave={(e) => { if (!isSelf) { (e.currentTarget as HTMLButtonElement).style.borderColor = t.border; } }}
                        >
                          <Trash2 size={13} strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {!loading && items.length === 0 && (
          <div style={{ padding: "48px", textAlign: "center", color: t.textMuted, fontSize: 13 }}>
            No users match your filters.{" "}
            <button style={{ background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: 13 }} onClick={() => { setQuery(""); setStatusFilter("ALL"); setPage(1); }}>
              Clear filters
            </button>
          </div>
        )}

        {/* Pagination */}
        <div style={{ padding: "12px 20px", borderTop: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", background: t.bg }}>
          <span style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textMuted }}>
            {data ? `Page ${data.page} of ${data.totalPages} · ${data.totalElements} total` : "—"}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <select
              value={size}
              onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }}
              style={{ padding: "4px 8px", border: `1px solid ${t.border}`, borderRadius: 6, background: t.card, color: t.text, fontSize: 12, fontFamily: FONT_MONO, cursor: "pointer" }}
            >
              {[20, 50, 100].map((s) => (
                <option key={s} value={s}>{s} / page</option>
              ))}
            </select>
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!canPrev}
              style={{ padding: "4px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: t.card, color: canPrev ? t.text : t.textMuted, cursor: canPrev ? "pointer" : "not-allowed" }}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={!canNext}
              style={{ padding: "4px 6px", border: `1px solid ${t.border}`, borderRadius: 6, background: t.card, color: canNext ? t.text : t.textMuted, cursor: canNext ? "pointer" : "not-allowed" }}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {showCreate && (
        <CreateUserModal
          t={t}
          loading={createLoading}
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <ConfirmDialog
          t={t}
          user={confirmAction.user}
          action={confirmAction.action}
          loading={confirmLoading}
          onCancel={() => setConfirmAction(null)}
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
}

function CreateUserModal({ t, loading, onClose, onSubmit }: { t: Theme; loading: boolean; onClose: () => void; onSubmit: (body: CreateUserRequest) => void }) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("USER");
  const [error, setError] = useState<string | null>(null);

  const canSubmit = email.trim().length > 0 && !loading;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    onSubmit({ email: email.trim(), fullName: fullName.trim() || undefined, role });
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 24 }}>
      <div style={{ width: 420, background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>New User</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: t.textSecondary, padding: 4 }}>
            <X size={16} />
          </button>
        </div>

        {error && (
          <div role="alert" style={{ padding: "9px 12px", borderRadius: 8, fontSize: 13, background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.25)", marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>Full Name</label>
            <input
              value={fullName} onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Nguyễn Văn A"
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text }}
              onFocus={(e) => e.target.style.borderColor = t.accent}
              onBlur={(e) => e.target.style.borderColor = t.border}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>Email *</label>
            <input
              type="email"
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.vn"
              required
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text }}
              onFocus={(e) => e.target.style.borderColor = t.accent}
              onBlur={(e) => e.target.style.borderColor = t.border}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.04em" }}>Role</label>
            <select
              value={role} onChange={(e) => setRole(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: FONT_SANS, background: t.inputBg, color: t.text, cursor: "pointer" }}
            >
              <option value="USER">USER</option>
              <option value="MANAGER">MANAGER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <p style={{ fontSize: 12, color: t.textMuted, lineHeight: 1.5 }}>
            A temporary password will be generated and emailed to the user. They will be required to set a new password on first login.
          </p>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" onClick={onClose} style={{ padding: "8px 16px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", color: t.text, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS }}>
              Cancel
            </button>
            <button type="submit" disabled={!canSubmit} style={{ padding: "8px 16px", background: canSubmit ? t.accent : `${t.accent}80`, color: "#fff", border: "none", borderRadius: 8, cursor: canSubmit ? "pointer" : "not-allowed", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}>
              {loading ? "Creating…" : "Create user"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ConfirmDialog({ t, user, action, loading, onCancel, onConfirm }: { t: Theme; user: User; action: "LOCK" | "UNLOCK" | "DELETE"; loading: boolean; onCancel: () => void; onConfirm: () => void }) {
  const titles = { LOCK: "Lock account", UNLOCK: "Unlock account", DELETE: "Delete account" };
  const bodies = {
    LOCK: `This will sign ${user.fullName} out immediately and prevent them from logging in until unlocked. Their data and history are preserved.`,
    UNLOCK: `${user.fullName} will be able to log in again.`,
    DELETE: `This will soft-delete ${user.fullName}. They will be hidden from active lists but their assessments and audit logs are preserved. An admin can restore this account later.`,
  };
  const btnColors = { LOCK: "#F59E0B", UNLOCK: "#10B981", DELETE: "#EF4444" };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 24 }}>
      <div style={{ width: 400, background: t.card, border: `1px solid ${t.border}`, borderRadius: 14, padding: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: `${btnColors[action]}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <AlertTriangle size={16} color={btnColors[action]} />
          </div>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>{titles[action]}</h2>
        </div>
        <p style={{ fontSize: 13, color: t.textSecondary, lineHeight: 1.6, marginBottom: 20 }}>{bodies[action]}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={{ padding: "8px 16px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", color: t.text, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS }}>
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            style={{ padding: "8px 16px", background: btnColors[action], color: "#fff", border: "none", borderRadius: 8, cursor: loading ? "not-allowed" : "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? "Please wait…" : titles[action]}
          </button>
        </div>
      </div>
    </div>
  );
}
