import { useState, useEffect } from "react";
import { ChevronRight, ChevronDown, Plus, Upload, Download, X } from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import {
  getTaxonomy,
  getMyAssessments,
  upsertSelfAssessment,
  getAssessmentHistory,
  createSkillset,
  type Career,
  type Department,
  type Skillset,
  type AssessmentMap,
  type AssessmentHistoryEntry,
} from "../../services/skills";
import { getProfile } from "../../services/auth";
import { MockBadge } from "./MockBadge";

const LEVEL_LABELS = ["Beginner", "Basic", "Intermediate", "Advanced", "Expert"];
const DEFAULT_LEVELS = ["Understands the basics", "Can apply with guidance", "Works independently", "Leads and mentors", "Recognized expert"];

function genId() { return Math.random().toString(36).slice(2, 8); }

function formatDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return iso;
  }
}

function AddSkillModal({ t, taxonomy, onAdd, onClose }: {
  t: Theme;
  taxonomy: Career[];
  onAdd: (careerCode: string, deptCode: string, skill: Skillset) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [careerCode, setCareerCode] = useState(taxonomy[0]?.code ?? "");
  const [deptCode, setDeptCode] = useState(taxonomy[0]?.departments[0]?.code ?? "");
  const [levels, setLevels] = useState<string[]>([...DEFAULT_LEVELS]);

  const career = taxonomy.find(c => c.code === careerCode);
  const departments = career?.departments ?? [];

  function handleCareerCode(code: string) {
    setCareerCode(code);
    const c = taxonomy.find(x => x.code === code);
    setDeptCode(c?.departments[0]?.code ?? "");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(careerCode, deptCode, { id: Date.now(), code: "S" + genId(), name: name.trim(), levels });
    onClose();
  }

  const inputBase: React.CSSProperties = {
    width: "100%", padding: "8px 11px", fontSize: 13,
    border: `1px solid ${t.border}`, borderRadius: 7,
    background: t.inputBg, color: t.text,
    outline: "none", fontFamily: FONT_SANS, boxSizing: "border-box",
  };

  const selectBase: React.CSSProperties = {
    ...inputBase, cursor: "pointer", appearance: "none" as const,
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)",
      display: "flex", alignItems: "center", justifyContent: "center",
    }} onClick={onClose}>
      <div
        style={{
          width: 520, background: t.card, borderRadius: 14,
          border: `1px solid ${t.border}`,
          boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
          overflow: "hidden",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: "18px 24px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>SKL · New Skill</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: t.text }}>Add Skill to Taxonomy</div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: `1px solid ${t.border}`, borderRadius: 7, cursor: "pointer", color: t.textSecondary, padding: "5px 6px", display: "flex" }}>
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16, maxHeight: "60vh", overflowY: "auto" }}>
            {/* Skill name */}
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>Skill Name <span style={{ color: "#EF4444" }}>*</span></label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. GraphQL, Docker, Figma…"
                style={inputBase}
                onFocus={e => (e.target.style.borderColor = t.accent)}
                onBlur={e => (e.target.style.borderColor = t.border)}
                autoFocus
              />
            </div>

            {/* Category + Department row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>Category</label>
                <select value={careerCode} onChange={e => handleCareerCode(e.target.value)} style={selectBase}>
                  {taxonomy.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 6 }}>Department</label>
                <select value={deptCode} onChange={e => setDeptCode(e.target.value)} style={selectBase}>
                  {departments.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}
                </select>
              </div>
            </div>

            {/* Level descriptions */}
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: t.textSecondary, marginBottom: 10 }}>Level Descriptions</label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {LEVEL_LABELS.map((label, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <div style={{
                      width: 26, height: 26, borderRadius: 6, flexShrink: 0, marginTop: 1,
                      background: t.accentBg, border: `1px solid ${t.accentBorder}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontFamily: FONT_MONO, fontSize: 12, fontWeight: 600, color: t.accent,
                    }}>{i + 1}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>{label}</div>
                      <input
                        value={levels[i]}
                        onChange={e => { const n = [...levels]; n[i] = e.target.value; setLevels(n); }}
                        placeholder={DEFAULT_LEVELS[i]}
                        style={{ ...inputBase, fontSize: 12 }}
                        onFocus={ev => (ev.target.style.borderColor = t.accent)}
                        onBlur={ev => (ev.target.style.borderColor = t.border)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{ padding: "14px 24px", borderTop: `1px solid ${t.border}`, display: "flex", justifyContent: "flex-end", gap: 8, background: t.bg }}>
            <button type="button" onClick={onClose} style={{ padding: "8px 18px", border: `1px solid ${t.border}`, borderRadius: 8, background: "transparent", cursor: "pointer", fontSize: 13, color: t.textSecondary, fontFamily: FONT_SANS }}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              style={{
                padding: "8px 20px", background: !name.trim() ? t.border : t.accent,
                color: !name.trim() ? t.textMuted : "#fff", border: "none", borderRadius: 8,
                cursor: !name.trim() ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 500, fontFamily: FONT_SANS,
                display: "flex", alignItems: "center", gap: 6, transition: "background 120ms"
              }}
            >
              <Plus size={13} strokeWidth={2} /> Add Skill
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function Skills({ t }: { t: Theme }) {
  const [taxonomy, setTaxonomy] = useState<Career[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openCareers, setOpenCareers] = useState(new Set(["C1"]));
  const [openDepts, setOpenDepts] = useState(new Set(["D1"]));
  const [selected, setSelected] = useState<Skillset | null>(null);
  const [selfScore, setSelfScore] = useState(0);
  const [tab, setTab] = useState<"assess" | "history">("assess");
  const [assessments, setAssessments] = useState<AssessmentMap>({});
  const [assessmentNotes, setAssessmentNotes] = useState<Record<string, string>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [assessmentHistory, setAssessmentHistory] = useState<AssessmentHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Load taxonomy
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const data = await getTaxonomy();
        if (!cancelled) {
          setTaxonomy(data);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load taxonomy");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Load assessments
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await getMyAssessments();
        if (cancelled) return;
        const map: AssessmentMap = {};
        const notes: Record<string, string> = {};
        for (const a of data) {
          map[a.skill] = { self: a.self_score ?? 0, manager: a.manager_score ?? 0 };
          if (a.self_note) notes[a.skill] = a.self_note;
        }
        setAssessments(map);
        setAssessmentNotes(notes);
      } catch (e) {
        console.error("Failed to load assessments", e);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Load current user id
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const profile = await getProfile();
      if (!cancelled && profile) {
        setCurrentUserId(profile.id);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Load assessment history when selected skill changes
  useEffect(() => {
    if (!selected || !currentUserId) return;
    let cancelled = false;
    async function load() {
      setHistoryLoading(true);
      try {
        const data = await getAssessmentHistory(currentUserId, selected.id);
        if (!cancelled) setAssessmentHistory(data);
      } catch (e) {
        console.error("Failed to load history", e);
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [selected, currentUserId]);

  async function handleAddSkill(careerCode: string, deptCode: string, skill: Skillset) {
    const career = taxonomy.find(c => c.code === careerCode);
    const dept = career?.departments.find(d => d.code === deptCode);
    if (!dept) return;
    try {
      await createSkillset({
        name: skill.name,
        departmentId: dept.id,
        levelDescriptions: skill.levels,
      });
      const data = await getTaxonomy();
      setTaxonomy(data);
      setOpenCareers(prev => new Set([...prev, careerCode]));
      setOpenDepts(prev => new Set([...prev, deptCode]));
      // Select the newly created skill by name
      const newCareer = data.find(c => c.code === careerCode);
      const newDept = newCareer?.departments.find(d => d.code === deptCode);
      const newSkill = newDept?.skillsets.find(s => s.name === skill.name);
      if (newSkill) {
        setSelected(newSkill);
        setSelfScore(0);
        setNote("");
      }
    } catch (e) {
      alert("Failed to add skill");
    }
  }

  async function handleSave() {
    if (!selected || selfScore === 0) return;
    try {
      await upsertSelfAssessment(selected.id, { selfScore, selfNote: note || undefined });
      const data = await getMyAssessments();
      const map: AssessmentMap = {};
      const notes: Record<string, string> = {};
      for (const a of data) {
        map[a.skill] = { self: a.self_score ?? 0, manager: a.manager_score ?? 0 };
        if (a.self_note) notes[a.skill] = a.self_note;
      }
      setAssessments(map);
      setAssessmentNotes(notes);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      alert("Failed to save assessment");
    }
  }

  return (
    <div style={{ display: "flex", height: "calc(100vh - 52px)", fontFamily: FONT_SANS, color: t.text }}>
      {showAdd && (
        <AddSkillModal t={t} taxonomy={taxonomy} onAdd={handleAddSkill} onClose={() => setShowAdd(false)} />
      )}

      {/* Taxonomy tree */}
      <div style={{ width: 276, borderRight: `1px solid ${t.border}`, background: t.card, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "16px 16px 12px", borderBottom: `1px solid ${t.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.06em" }}>SKL · Taxonomy</div>
            <MockBadge feature="skills" />
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={() => setShowAdd(true)}
              style={{ flex: 1, display: "flex", alignItems: "center", gap: 5, padding: "7px 10px", fontSize: 12, fontWeight: 500, background: t.accent, color: "#fff", border: "none", borderRadius: 7, cursor: "pointer", fontFamily: FONT_SANS }}
            >
              <Plus size={12} strokeWidth={2} /> Add
            </button>
            <button style={{ padding: "7px 9px", border: `1px solid ${t.border}`, borderRadius: 7, background: "transparent", cursor: "pointer", color: t.textSecondary, display: "flex" }}>
              <Upload size={13} strokeWidth={1.5} />
            </button>
            <button style={{ padding: "7px 9px", border: `1px solid ${t.border}`, borderRadius: 7, background: "transparent", cursor: "pointer", color: t.textSecondary, display: "flex" }}>
              <Download size={13} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
          {loading ? (
            <div style={{ padding: "20px", textAlign: "center", color: t.textMuted, fontSize: 13 }}>Loading taxonomy…</div>
          ) : error ? (
            <div style={{ padding: "20px", textAlign: "center", color: "#EF4444", fontSize: 13 }}>{error}</div>
          ) : taxonomy.length === 0 ? (
            <div style={{ padding: "20px", textAlign: "center", color: t.textMuted, fontSize: 13 }}>No taxonomy data</div>
          ) : (
            taxonomy.map(career => {
              const cOpen = openCareers.has(career.code);
              return (
                <div key={career.code}>
                  <button
                    onClick={() => { const n = new Set(openCareers); cOpen ? n.delete(career.code) : n.add(career.code); setOpenCareers(n); }}
                    style={{ display: "flex", alignItems: "center", gap: 7, width: "100%", padding: "8px 10px", background: "transparent", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, color: t.text, fontFamily: FONT_SANS, textAlign: "left", borderRadius: 7 }}
                  >
                    {cOpen ? <ChevronDown size={13} strokeWidth={2} /> : <ChevronRight size={13} strokeWidth={2} />}
                    {career.name}
                  </button>

                  {cOpen && career.departments.map(dept => {
                    const dOpen = openDepts.has(dept.code);
                    return (
                      <div key={dept.code}>
                        <button
                          onClick={() => { const n = new Set(openDepts); dOpen ? n.delete(dept.code) : n.add(dept.code); setOpenDepts(n); }}
                          style={{ display: "flex", alignItems: "center", gap: 7, width: "100%", padding: "7px 10px 7px 26px", background: "transparent", border: "none", cursor: "pointer", fontSize: 12, color: t.textSecondary, fontFamily: FONT_SANS, textAlign: "left", borderRadius: 7 }}
                        >
                          {dOpen ? <ChevronDown size={12} strokeWidth={1.5} /> : <ChevronRight size={12} strokeWidth={1.5} />}
                          {dept.name}
                        </button>

                        {dOpen && dept.skillsets.map(s => {
                          const isSel = selected?.code === s.code;
                          const a = assessments[s.name];
                          return (
                            <button
                              key={s.code}
                              onClick={() => { setSelected(s); setSelfScore(a?.self ?? 0); setNote(assessmentNotes[s.name] ?? ""); setSaved(false); }}
                              style={{
                                display: "flex", alignItems: "center", justifyContent: "space-between",
                                width: "100%", padding: "8px 10px 8px 42px",
                                background: isSel ? t.accentBg : "transparent",
                                border: "none", borderRadius: 7,
                                cursor: "pointer", fontSize: 12, color: isSel ? t.accent : t.textSecondary,
                                fontFamily: FONT_SANS, textAlign: "left", fontWeight: isSel ? 500 : 400, transition: "all 100ms"
                              }}
                            >
                              <span>{s.name}</span>
                              {a && (a.manager || a.self) ? (
                                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: t.accent, fontWeight: 600 }}>
                                  {a.manager || a.self}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selected ? (
        <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginBottom: 6, textTransform: "uppercase" }}>Skill · {selected.name}</div>
            <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>{selected.name}</h2>
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", gap: 4, marginBottom: 24, borderBottom: `1px solid ${t.border}` }}>
            {[["assess", "Self-Assess"], ["history", "History"]].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id as "assess" | "history")}
                style={{
                  padding: "8px 16px", background: "none", border: "none", cursor: "pointer",
                  fontSize: 13, fontWeight: 500, color: tab === id ? t.accent : t.textSecondary,
                  borderBottom: tab === id ? `2px solid ${t.accent}` : "2px solid transparent",
                  marginBottom: -1, fontFamily: FONT_SANS, transition: "all 120ms"
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "assess" && (
            <>
              <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, marginBottom: 24, overflow: "hidden" }}>
                <div style={{ padding: "14px 20px", borderBottom: `1px solid ${t.border}`, fontSize: 12, fontWeight: 500, color: t.textSecondary, fontFamily: FONT_MONO, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  Level Descriptions
                </div>
                {selected.levels.map((desc, i) => {
                  const isSel = selfScore === i + 1;
                  return (
                    <div
                      key={i}
                      onClick={() => setSelfScore(i + 1)}
                      style={{
                        padding: "14px 20px", borderBottom: i < 4 ? `1px solid ${t.border}` : "none",
                        background: isSel ? t.accentBg : "transparent",
                        display: "flex", gap: 14, alignItems: "flex-start",
                        cursor: "pointer", transition: "background 120ms"
                      }}
                    >
                      <div style={{
                        width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                        border: `1px solid ${isSel ? t.accent : t.border}`,
                        background: isSel ? t.accent : t.bg,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600,
                        color: isSel ? "#fff" : t.textSecondary
                      }}>
                        {i + 1}
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: isSel ? t.accent : t.textSecondary, marginBottom: 3, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT_MONO }}>
                          {LEVEL_LABELS[i]}
                        </div>
                        <div style={{ fontSize: 13, color: t.text, lineHeight: 1.5 }}>{desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, padding: "24px" }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: t.text, marginBottom: 16 }}>SKL-05 · Self-Assessment</div>
                <div style={{ fontSize: 13, color: t.textSecondary, marginBottom: 14 }}>Select the level that best describes your current ability:</div>
                <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      onClick={() => setSelfScore(n)}
                      style={{
                        flex: 1, padding: "14px 0", border: `1px solid ${selfScore === n ? t.accent : t.border}`,
                        background: selfScore === n ? t.accent : t.bg,
                        color: selfScore === n ? "#fff" : t.text,
                        borderRadius: 8, cursor: "pointer", fontFamily: FONT_MONO, fontSize: 16, fontWeight: 600, transition: "all 120ms"
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {selfScore > 0 && (
                  <div style={{ padding: "10px 14px", background: t.accentBg, border: `1px solid ${t.accentBorder}`, borderRadius: 8, marginBottom: 16, fontSize: 12, color: t.accent, fontFamily: FONT_MONO }}>
                    {selfScore} — {LEVEL_LABELS[selfScore - 1]}: {selected.levels[selfScore - 1]}
                  </div>
                )}
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Optional note — what evidence supports your rating?"
                  style={{ width: "100%", padding: "10px 12px", border: `1px solid ${t.border}`, borderRadius: 8, resize: "vertical" as const, minHeight: 72, fontSize: 13, color: t.text, fontFamily: FONT_SANS, boxSizing: "border-box" as const, outline: "none", background: t.bg, marginBottom: 16 }}
                  onFocus={e => (e.target.style.borderColor = t.accent)}
                  onBlur={e => (e.target.style.borderColor = t.border)}
                />
                <button
                  onClick={handleSave}
                  disabled={selfScore === 0}
                  style={{
                    padding: "10px 24px", border: "none", borderRadius: 8, fontSize: 13,
                    fontFamily: FONT_SANS, fontWeight: 500, transition: "background 120ms",
                    background: saved ? "#10B981" : selfScore === 0 ? t.border : t.accent,
                    color: selfScore === 0 ? t.textMuted : "#fff",
                    cursor: selfScore === 0 ? "not-allowed" : "pointer",
                  }}
                >
                  {saved ? "Saved ✓" : "Save assessment"}
                </button>
              </div>
            </>
          )}

          {tab === "history" && (
            <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden" }}>
              <div style={{ padding: "14px 20px", borderBottom: `1px solid ${t.border}`, fontSize: 12, fontWeight: 500, color: t.textSecondary, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT_MONO }}>
                SKL-07 · Assessment Change Log
              </div>
              <div style={{ padding: "20px 24px" }}>
                {historyLoading ? (
                  <div style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
                ) : assessmentHistory.length === 0 ? (
                  <div style={{ color: t.textMuted, fontSize: 13 }}>No history yet</div>
                ) : (
                  assessmentHistory.map((entry, i) => (
                    <div key={entry.id} style={{ display: "flex", gap: 14, paddingBottom: 20, marginBottom: 20, borderBottom: i < assessmentHistory.length - 1 ? `1px solid ${t.border}` : "none" }}>
                      <div style={{ paddingTop: 3, flexShrink: 0 }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: entry.field === "MANAGER" ? t.accent : t.border, border: `2px solid ${entry.field === "MANAGER" ? t.accentBorder : t.borderStrong}` }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 5 }}>
                          <span style={{ fontSize: 13, fontWeight: 500 }}>{entry.changed_by_name}</span>
                          <span style={{ fontSize: 10, fontFamily: FONT_MONO, padding: "1px 6px", border: `1px solid ${entry.field === "MANAGER" ? t.accentBorder : t.border}`, color: entry.field === "MANAGER" ? t.accent : t.textSecondary, borderRadius: 12 }}>{entry.field}</span>
                          <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, marginLeft: "auto" }}>{formatDate(entry.changed_at)}</span>
                        </div>
                        <div style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textSecondary, marginBottom: entry.changed_by_name ? 5 : 0 }}>
                          {entry.old_value !== null ? `${entry.old_value} → ${entry.new_value}` : `Set to ${entry.new_value}`}
                          <span style={{ marginLeft: 8, color: t.accent }}>({LEVEL_LABELS[(entry.new_value ?? 1) - 1]})</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: t.border }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 12, color: t.border }}>⬡</div>
            <div style={{ fontSize: 13, color: t.textMuted }}>Select a skill from the taxonomy to assess</div>
          </div>
        </div>
      )}
    </div>
  );
}
