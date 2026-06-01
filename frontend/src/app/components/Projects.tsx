import { useState } from "react";
import { Plus, ChevronRight, X } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedProjects, type Project } from "../../services/projects";

const STATUS_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  PLANNING: { bg: "rgba(245,158,11,0.1)", color: "#F59E0B", border: "rgba(245,158,11,0.3)" },
  ACTIVE:   { bg: "rgba(16,185,129,0.1)", color: "#10B981", border: "rgba(16,185,129,0.3)" },
  CLOSED:   { bg: "rgba(113,113,122,0.1)", color: "#71717A", border: "rgba(113,113,122,0.3)" },
  ARCHIVED: { bg: "rgba(113,113,122,0.07)", color: "#A1A1AA", border: "rgba(113,113,122,0.2)" },
};

const INITIAL_PROJECTS: Project[] = seedProjects();

function genId(projects: Project[]) {
  return `PRJ-${String(projects.length + 1).padStart(3, "0")}`;
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.ARCHIVED;
  return (
    <span style={{ fontSize: 11, padding: "3px 9px", borderRadius: 12, background: s.bg, color: s.color, border: `1px solid ${s.border}`, fontFamily: FONT_MONO, fontWeight: 500 }}>
      {status}
    </span>
  );
}

function CoveragePill({ met, total, t }: { met: number; total: number; t: Theme }) {
  const pct = total ? met / total : 0;
  const ok = pct >= 0.75;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 6, background: t.bg, borderRadius: 4, border: `1px solid ${t.border}`, overflow: "hidden" }}>
        <div style={{ height: "100%", background: ok ? "#10B981" : t.accent, borderRadius: 4, width: `${pct * 100}%`, transition: "width 300ms" }} />
      </div>
      <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: ok ? "#10B981" : t.accent, fontWeight: 600, minWidth: 28 }}>{met}/{total}</span>
    </div>
  );
}

function NewProjectModal({ t, projects, onAdd, onClose }: {
  t: Theme; projects: Project[];
  onAdd: (p: Project) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [customer, setCustomer] = useState("");
  const [status, setStatus] = useState("PLANNING");
  const [start, setStart] = useState("2026-06-01");
  const [end, setEnd] = useState("2026-12-31");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Project name is required";
    if (start && end && start > end) e.end = "End date must be after start date";
    return e;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    onAdd({
      id: genId(projects),
      name: name.trim(),
      customer: customer.trim() || "—",
      status,
      start,
      end,
      members: 0,
      required: [],
      allocations: [],
    });
    onClose();
  }

  const inputBase: React.CSSProperties = {
    width: "100%", padding: "8px 11px", fontSize: 13,
    border: `1px solid ${t.border}`, borderRadius: 7,
    background: t.inputBg, color: t.text, outline: "none",
    fontFamily: FONT_SANS, boxSizing: "border-box",
    transition: "border-color 120ms",
  };

  const field = (label: string, key: string, children: React.ReactNode) => (
    <div>
      <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>
        {label}
      </label>
      {children}
      {errors[key] && <div style={{ fontSize: 11, color: "#EF4444", marginTop: 4 }}>{errors[key]}</div>}
    </div>
  );

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={onClose}
    >
      <div
        style={{ width: 500, background: t.card, borderRadius: 14, border: `1px solid ${t.border}`, boxShadow: "0 20px 60px rgba(0,0,0,0.18)", overflow: "hidden" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: "18px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>PRJ · New Project</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: t.text }}>Create Project</div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: `1px solid ${t.border}`, borderRadius: 7, cursor: "pointer", color: t.textSecondary, padding: "5px 6px", display: "flex" }}>
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
            {field("Project Name *", "name",
              <input
                value={name} onChange={e => { setName(e.target.value); setErrors(p => ({ ...p, name: "" })); }}
                placeholder="e.g. Customer Portal Redesign"
                style={{ ...inputBase, borderColor: errors.name ? "#EF4444" : t.border }}
                onFocus={e => (e.target.style.borderColor = errors.name ? "#EF4444" : t.accent)}
                onBlur={e => (e.target.style.borderColor = errors.name ? "#EF4444" : t.border)}
                autoFocus
              />
            )}

            {field("Customer / Client", "customer",
              <input
                value={customer} onChange={e => setCustomer(e.target.value)}
                placeholder="e.g. Acme Corp, Internal"
                style={inputBase}
                onFocus={e => (e.target.style.borderColor = t.accent)}
                onBlur={e => (e.target.style.borderColor = t.border)}
              />
            )}

            {field("Status", "status",
              <select
                value={status} onChange={e => setStatus(e.target.value)}
                style={{ ...inputBase, cursor: "pointer" }}
              >
                {Object.keys(STATUS_STYLES).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {field("Start Date", "start",
                <input
                  type="date" value={start} onChange={e => setStart(e.target.value)}
                  style={inputBase}
                  onFocus={e => (e.target.style.borderColor = t.accent)}
                  onBlur={e => (e.target.style.borderColor = t.border)}
                />
              )}
              {field("End Date", "end",
                <input
                  type="date" value={end} onChange={e => { setEnd(e.target.value); setErrors(p => ({ ...p, end: "" })); }}
                  style={{ ...inputBase, borderColor: errors.end ? "#EF4444" : t.border }}
                  onFocus={e => (e.target.style.borderColor = errors.end ? "#EF4444" : t.accent)}
                  onBlur={e => (e.target.style.borderColor = errors.end ? "#EF4444" : t.border)}
                />
              )}
            </div>
          </div>

          {/* Footer */}
          <div style={{ padding: "14px 24px", borderTop: `1px solid ${t.border}`, display: "flex", justifyContent: "flex-end", gap: 8, background: t.bg }}>
            <button type="button" onClick={onClose} style={{ padding: "8px 18px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", cursor: "pointer", fontSize: 13, color: t.textSecondary, fontFamily: FONT_SANS }}>
              Cancel
            </button>
            <button
              type="submit"
              style={{ padding: "8px 20px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 500, fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 6 }}
            >
              <Plus size={13} strokeWidth={2} /> Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function Projects({ t }: { t: Theme }) {
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [view, setView] = useState<"list" | "detail">("list");
  const [selected, setSelected] = useState(INITIAL_PROJECTS[0]);
  const [showNew, setShowNew] = useState(false);

  const active = projects.filter(p => p.status === "ACTIVE" || p.status === "PLANNING").length;

  function handleAdd(p: Project) {
    setProjects(prev => [...prev, p]);
    setSelected(p);
    setView("detail");
  }

  if (view === "detail") {
    return (
      <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text }}>
        <button onClick={() => setView("list")} style={{ display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", color: t.accent, cursor: "pointer", fontSize: 13, padding: 0, marginBottom: 24, fontFamily: FONT_SANS, fontWeight: 500 }}>
          ← Back to projects
        </button>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase" }}>{selected.id}</div>
            <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>{selected.name}</h1>
            <p style={{ fontSize: 13, color: t.textSecondary }}>
              {selected.customer} · <span style={{ fontFamily: FONT_MONO }}>{selected.start} → {selected.end}</span>
            </p>
          </div>
          <StatusBadge status={selected.status} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {/* Skill gap */}
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${t.border}`, fontSize: 13, fontWeight: 600 }}>PRJ-06 · Skill Gap Analysis</div>
            <div style={{ padding: "20px" }}>
              {selected.required.length === 0 ? (
                <div style={{ textAlign: "center", padding: "24px", color: t.textMuted, fontSize: 13 }}>No skill requirements defined.</div>
              ) : selected.required.map(req => {
                const pct = req.total ? req.met / req.total : 0;
                const badge = pct >= 0.8 ? "Met" : pct >= 0.5 ? "Partial" : "Gap";
                const bc = pct >= 0.8 ? "#10B981" : pct >= 0.5 ? "#F59E0B" : "#EF4444";
                return (
                  <div key={req.skill} style={{ marginBottom: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>{req.skill}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted }}>min L{req.min}</span>
                        <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 8, background: `${bc}1A`, color: bc, border: `1px solid ${bc}40`, fontFamily: FONT_MONO }}>{badge}</span>
                      </div>
                    </div>
                    <CoveragePill met={req.met} total={req.total} t={t} />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Members */}
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>PRJ-03 · Allocations</span>
              <button style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", background: t.accent, color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontFamily: FONT_SANS }}>
                <Plus size={12} strokeWidth={2} /> Add
              </button>
            </div>
            <div style={{ padding: "12px 20px" }}>
              {selected.allocations.length === 0 ? (
                <div style={{ textAlign: "center", padding: "32px", color: t.textMuted, fontSize: 13 }}>No members allocated yet.</div>
              ) : selected.allocations.map(a => (
                <div key={a.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: `1px solid ${t.border}` }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>
                    {a.initials}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{a.name}</div>
                    <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>{a.role} · from {a.from}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 18, fontWeight: 700, fontFamily: FONT_MONO, color: a.match >= 80 ? "#10B981" : t.accent }}>{a.match}%</div>
                    <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted }}>MATCH</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "28px", fontFamily: FONT_SANS, color: t.text }}>
      {showNew && (
        <NewProjectModal t={t} projects={projects} onAdd={handleAdd} onClose={() => setShowNew(false)} />
      )}

      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>PRJ · Projects</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Projects</h1>
              <MockBadge feature="projects" />
            </div>
            <p style={{ fontSize: 13, color: t.textSecondary }}>{projects.length} projects · {active} active</p>
          </div>
          <button
            onClick={() => setShowNew(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", background: t.accent, color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: FONT_SANS, fontWeight: 500 }}
          >
            <Plus size={14} strokeWidth={2} /> New project
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {projects.map(p => (
          <div
            key={p.id}
            onClick={() => { setSelected(p); setView("detail"); }}
            style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "20px 24px", cursor: "pointer", display: "flex", alignItems: "center", gap: 20, transition: "all 120ms" }}
            onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = t.borderStrong; (e.currentTarget as HTMLDivElement).style.boxShadow = "0 2px 8px rgba(0,0,0,0.05)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = t.border; (e.currentTarget as HTMLDivElement).style.boxShadow = "none"; }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted }}>{p.id}</span>
                <StatusBadge status={p.status} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{p.name}</div>
              <div style={{ fontSize: 12, color: t.textSecondary }}>{p.customer}</div>
            </div>
            <div style={{ display: "flex", gap: 32, alignItems: "center" }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: t.text }}>{p.members}</div>
                <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase" }}>Members</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: t.text }}>{p.required.length}</div>
                <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase" }}>Skills</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: t.textSecondary }}>{p.start}</div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: t.textMuted }}>→ {p.end}</div>
              </div>
              <ChevronRight size={16} strokeWidth={1.5} color={t.textMuted} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
