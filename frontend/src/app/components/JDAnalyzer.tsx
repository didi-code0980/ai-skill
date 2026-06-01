import { useState, useRef, useEffect, useMemo, type ReactNode } from "react";
import {
  Sparkles, Upload, FileText, ChevronDown, ChevronUp, Star,
  Users, BarChart2, Layers, AlertTriangle, CheckCircle2, XCircle,
  ArrowUpDown, ArrowUp, ArrowDown, Plus, Loader2, RotateCcw,
  Briefcase, Clock, Info, Tag, Zap
} from "lucide-react";
import type { Theme } from "../theme";
import { FONT_SANS, FONT_MONO } from "../theme";
import { seedProjectsPicker, seedTeamsPicker, seedEmployees, seedTaxonomySkills, seedSampleJd } from "../../services/jd";

// ─── Mock Data (sourced via the service layer; see API_CONTRACT.md §12) ─────────

const PROJECTS = seedProjectsPicker();
const TEAMS = seedTeamsPicker();
const EMPLOYEES = seedEmployees();
const TAXONOMY_SKILLS = seedTaxonomySkills();
const SAMPLE_JD = seedSampleJd();

// ─── Types ────────────────────────────────────────────────────────────────────

type Criticality = 1 | 2 | 3;
interface ExtractedSkill {
  skill: string;
  category: string;
  level: number;       // required min level 1-5
  criticality: Criticality;
  inTaxonomy: boolean;
  addedToTaxonomy?: boolean;
}

interface SuggestedPosition {
  id: string;
  title: string;
  headcount: number;
  keySkills: string[];
  rationale: string;
}

interface EmployeeMatch {
  employee: typeof EMPLOYEES[0];
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  gapSkills: { skill: string; have: number; need: number }[];
}

interface GapRow {
  skill: string;
  required: number;
  qualified: number;
  gap: number;
}

interface AnalysisResult {
  id: string;
  timestamp: string;
  jdText: string;
  extractedText: string;
  projectId: string | null;
  teamId: string | null;
  summary: string;
  extractedSkills: ExtractedSkill[];
  suggestedPositions: SuggestedPosition[];
  employeeMatches: EmployeeMatch[];
  gapRows: GapRow[];
}

type SortDir = "asc" | "desc" | "none";
type SortCol = "name" | "score" | "workload" | "none";
type Phase = "input" | "analyzing" | "results";

const STAGES = [
  "Extracting skills from JD…",
  "Matching against position taxonomy…",
  "Ranking employees by fit score…",
  "Computing resource gap…",
];

// ─── Utilities ────────────────────────────────────────────────────────────────

function computeAnalysis(
  jdText: string,
  projectId: string | null,
  teamId: string | null
): AnalysisResult {
  const extractedSkills: ExtractedSkill[] = [
    { skill: "React/Next.js", category: "Frontend", level: 4, criticality: 3, inTaxonomy: true },
    { skill: "TypeScript", category: "Frontend", level: 3, criticality: 3, inTaxonomy: true },
    { skill: "Node.js", category: "Backend", level: 3, criticality: 3, inTaxonomy: true },
    { skill: "REST API Design", category: "Backend", level: 4, criticality: 3, inTaxonomy: false },
    { skill: "PostgreSQL", category: "Database", level: 3, criticality: 2, inTaxonomy: true },
    { skill: "DevOps/K8s", category: "Infrastructure", level: 2, criticality: 1, inTaxonomy: true },
  ];

  const teamFilter = teamId && teamId !== "ALL" ? teamId : null;
  const pool = teamFilter
    ? EMPLOYEES.filter(e => e.teamId === teamFilter)
    : EMPLOYEES;

  const employeeMatches: EmployeeMatch[] = pool.map(emp => {
    let matched = 0, total = 0;
    const matchedSkills: string[] = [];
    const missingSkills: string[] = [];
    const gapSkills: { skill: string; have: number; need: number }[] = [];

    extractedSkills.forEach(es => {
      const weight = es.criticality;
      const have = emp.skills[es.skill as keyof typeof emp.skills] ?? 0;
      if (have >= es.level) {
        matched += weight;
        matchedSkills.push(es.skill);
      } else {
        missingSkills.push(es.skill);
        if (have > 0) gapSkills.push({ skill: es.skill, have, need: es.level });
      }
      total += weight;
    });

    return {
      employee: emp,
      score: Math.round((matched / total) * 100),
      matchedSkills,
      missingSkills,
      gapSkills,
    };
  }).sort((a, b) => b.score - a.score);

  const gapRows: GapRow[] = extractedSkills.map(es => {
    const qualified = pool.filter(e =>
      (e.skills[es.skill as keyof typeof e.skills] ?? 0) >= es.level
    ).length;
    const required = es.criticality === 3 ? 2 : 1;
    return { skill: es.skill, required, qualified, gap: required - qualified };
  });

  return {
    id: `JDA-${Date.now()}`,
    timestamp: new Date().toISOString(),
    jdText,
    extractedText: jdText.slice(0, 300) + (jdText.length > 300 ? "…" : ""),
    projectId,
    teamId,
    summary: `Extracted 6 skills; ${extractedSkills.filter(s => s.inTaxonomy).length} matched the taxonomy (1 new: REST API Design). Top candidate is ${employeeMatches[0]?.employee.name} at ${employeeMatches[0]?.score}% fit. 3 skills are in shortage — Node.js, REST API Design, and DevOps/K8s need attention before this contract can be fully staffed.`,
    extractedSkills,
    suggestedPositions: [
      {
        id: "pos-1",
        title: "Senior Full-Stack Engineer",
        headcount: 2,
        keySkills: ["React/Next.js ≥L4", "TypeScript ≥L3", "Node.js ≥L3"],
        rationale: "AI-estimated levels · Core delivery role. Two engineers needed to meet sprint velocity with React and Node.js. Validate headcount against project timeline before committing.",
      },
      {
        id: "pos-2",
        title: "Backend / API Engineer",
        headcount: 1,
        keySkills: ["Node.js ≥L3", "REST API Design ≥L4", "PostgreSQL ≥L3"],
        rationale: "AI-estimated levels · REST API Design is flagged as L4-critical and is currently a team gap. Dedicated back-end specialist reduces risk on API surface.",
      },
      {
        id: "pos-3",
        title: "Tech Lead (part-time)",
        headcount: 1,
        keySkills: ["React/Next.js ≥L4", "System Design", "Leadership"],
        rationale: "AI-estimated levels · Optional but recommended. Provides architectural oversight and code-review capacity. Can be sourced internally from a high-match candidate.",
      },
    ],
    employeeMatches,
    gapRows,
  };
}

function saveAnalysis(result: AnalysisResult) {
  const existing: AnalysisResult[] = JSON.parse(
    localStorage.getItem("ai_jd_analyses") ?? "[]"
  );
  existing.unshift(result);
  localStorage.setItem("ai_jd_analyses", JSON.stringify(existing.slice(0, 20)));
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ProgressStages({ stage, t }: { stage: number; t: Theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {STAGES.map((label, i) => {
        const done = i < stage;
        const active = i === stage;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, opacity: i > stage ? 0.35 : 1, transition: "opacity 300ms" }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: done ? "rgba(16,185,129,0.15)" : active ? t.accentBg : t.bg, border: `1px solid ${done ? "rgba(16,185,129,0.4)" : active ? t.accentBorder : t.border}`, transition: "all 300ms" }}>
              {done
                ? <CheckCircle2 size={14} color="#10B981" strokeWidth={2} />
                : active
                  ? <Loader2 size={14} color={t.accent} strokeWidth={2} style={{ animation: "spin 1s linear infinite" }} />
                  : <div style={{ width: 6, height: 6, borderRadius: "50%", background: t.border }} />
              }
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: active ? 600 : done ? 500 : 400, color: done ? "#10B981" : active ? t.text : t.textMuted }}>{label}</div>
              {done && <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO, marginTop: 1 }}>done</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SkillChip({ skill, t, onAdd, isAdmin }: {
  skill: ExtractedSkill;
  t: Theme;
  onAdd?: (s: ExtractedSkill) => void;
  isAdmin?: boolean;
}) {
  const inTax = skill.inTaxonomy || skill.addedToTaxonomy;
  const color = inTax ? t.accent : "#F59E0B";
  const bg = inTax ? t.accentBg : "rgba(245,158,11,0.1)";
  const border = inTax ? t.accentBorder : "rgba(245,158,11,0.35)";

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 10px", border: `1px solid ${border}`, borderRadius: 20, background: bg, fontSize: 12, color }}>
      <span style={{ fontFamily: FONT_MONO, fontSize: 10, color }}>{skill.category}</span>
      <span style={{ fontWeight: 600 }}>{skill.skill}</span>
      <span style={{ fontFamily: FONT_MONO, color, opacity: 0.8 }}>L{skill.level}</span>
      <span title={`Criticality: ${skill.criticality}/3`} style={{ display: "flex", gap: 1 }}>
        {[1, 2, 3].map(n => (
          <Star key={n} size={9} fill={n <= skill.criticality ? color : "transparent"} color={color} strokeWidth={1.5} />
        ))}
      </span>
      {!inTax && !skill.addedToTaxonomy && isAdmin && onAdd && (
        <button
          onClick={() => onAdd(skill)}
          style={{ marginLeft: 2, padding: "2px 6px", borderRadius: 10, border: "1px solid rgba(245,158,11,0.5)", background: "rgba(245,158,11,0.15)", cursor: "pointer", color: "#F59E0B", fontSize: 10, fontFamily: FONT_SANS, display: "flex", alignItems: "center", gap: 3 }}
        >
          <Plus size={9} />+ Add to taxonomy
        </button>
      )}
      {skill.addedToTaxonomy && (
        <span style={{ fontSize: 10, color: "#10B981", fontFamily: FONT_MONO }}>✓ Added</span>
      )}
    </div>
  );
}

function Section({
  id, title, icon, open, onToggle, children, t, badge
}: {
  id: string; title: string; icon: ReactNode; open: boolean;
  onToggle: () => void; children: ReactNode; t: Theme; badge?: number;
}) {
  return (
    <div style={{ border: `1px solid ${t.border}`, borderRadius: 12, background: t.card, overflow: "hidden", marginBottom: 16 }}>
      <button
        onClick={onToggle}
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "14px 20px", background: "none", border: "none", cursor: "pointer", textAlign: "left", borderBottom: open ? `1px solid ${t.border}` : "none", fontFamily: FONT_SANS }}
      >
        <span style={{ fontSize: 16 }}>{icon}</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: t.text, flex: 1 }}>{title}</span>
        {badge !== undefined && (
          <span style={{ padding: "2px 8px", borderRadius: 10, background: t.accentBg, border: `1px solid ${t.accentBorder}`, fontSize: 11, fontFamily: FONT_MONO, color: t.accent }}>{badge}</span>
        )}
        {open ? <ChevronUp size={16} color={t.textMuted} /> : <ChevronDown size={16} color={t.textMuted} />}
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

function SortIcon({ col, sortCol, sortDir, accent, textMuted }: { col: SortCol; sortCol: SortCol; sortDir: SortDir; accent: string; textMuted: string }) {
  if (sortCol !== col || sortDir === "none") return <ArrowUpDown size={12} color={textMuted} />;
  return sortDir === "asc" ? <ArrowUp size={12} color={accent} /> : <ArrowDown size={12} color={accent} />;
}

// ─── Main Component ────────────────────────────────────────────────────────────

export function JDAnalyzer({ t, role }: { t: Theme; role: string }) {
  const [phase, setPhase] = useState<Phase>("input");
  const [jdText, setJdText] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [teamId, setTeamId] = useState<string>("ALL");
  const [stageIdx, setStageIdx] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [skills, setSkills] = useState<ExtractedSkill[]>([]);
  const [openSections, setOpenSections] = useState(new Set(["skills", "positions", "matching", "gap"]));
  const [sortCol, setSortCol] = useState<SortCol>("score");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selected, setSelected] = useState(new Set<string>());
  const [allocated, setAllocated] = useState(new Set<string>());
  const [showExtracted, setShowExtracted] = useState(false);
  const [fileError, setFileError] = useState("");
  const [charError, setCharError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const isAdmin = role === "ADMIN";

  // Progress simulation
  useEffect(() => {
    if (phase !== "analyzing") return;
    setStageIdx(0);
    const delays = [3500, 4500, 4000, 3000];
    let t0 = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    delays.forEach((d, i) => {
      t0 += d;
      timers.push(setTimeout(() => setStageIdx(i + 1), t0));
    });
    const done = t0 + 600;
    timers.push(
      setTimeout(() => {
        const r = computeAnalysis(jdText, projectId || null, teamId === "ALL" ? null : teamId);
        setResult(r);
        setSkills(r.extractedSkills.map(s => ({ ...s })));
        saveAnalysis(r);
        setPhase("results");
      }, done)
    );
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  function handleFileUpload(file: File) {
    setFileError("");
    if (file.size > 5 * 1024 * 1024) { setFileError("File too large. Maximum size is 5 MB."); return; }
    if (!file.name.endsWith(".pdf") && !file.name.endsWith(".txt")) { setFileError("Only PDF and .txt files are supported."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      if (text.length > 8000) { setFileError("Extracted text exceeds 8,000 characters. Please paste the relevant section directly."); return; }
      setJdText(text.slice(0, 8000));
    };
    reader.readAsText(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }

  function handleTextChange(val: string) {
    if (val.length > 8000) {
      setCharError("Maximum 8,000 characters. Text has been trimmed.");
      setJdText(val.slice(0, 8000));
    } else {
      setCharError("");
      setJdText(val);
    }
  }

  function handleAnalyze() {
    if (jdText.trim().length < 50) { setFileError("Please enter at least 50 characters of JD text."); return; }
    setFileError("");
    setPhase("analyzing");
  }

  function handleReset() {
    setPhase("input");
    setJdText("");
    setResult(null);
    setSkills([]);
    setSelected(new Set());
    setAllocated(new Set());
    setOpenSections(new Set(["skills", "positions", "matching", "gap"]));
    setStageIdx(0);
  }

  function toggleSection(id: string) {
    setOpenSections(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function addToTaxonomy(skill: ExtractedSkill) {
    setSkills(prev => prev.map(s => s.skill === skill.skill ? { ...s, addedToTaxonomy: true, inTaxonomy: true } : s));
  }

  function handleSort(col: SortCol) {
    if (sortCol === col) {
      setSortDir(d => d === "asc" ? "desc" : d === "desc" ? "none" : "asc");
      if (sortDir === "desc") setSortCol("none");
    } else {
      setSortCol(col);
      setSortDir("desc");
    }
  }

  function toggleSelect(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (!result) return;
    if (selected.size === result.employeeMatches.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(result.employeeMatches.map(m => m.employee.id)));
    }
  }

  function handleAllocate() {
    setAllocated(prev => new Set([...prev, ...selected]));
    setSelected(new Set());
  }

  const sortedMatches = useMemo(() => {
    if (!result || !Array.isArray(result.employeeMatches)) return [];
    const arr = [...result.employeeMatches];
    if (sortCol === "none" || sortDir === "none") return arr;
    arr.sort((a, b) => {
      let va = 0, vb = 0;
      if (sortCol === "score") { va = a.score; vb = b.score; }
      else if (sortCol === "workload") { va = a.employee.workload; vb = b.employee.workload; }
      else if (sortCol === "name") return sortDir === "asc" ? a.employee.name.localeCompare(b.employee.name) : b.employee.name.localeCompare(a.employee.name);
      return sortDir === "asc" ? va - vb : vb - va;
    });
    return arr;
  }, [result, sortCol, sortDir]);

  // ── Render ──────────────────────────────────────────────────────────────────

  if (phase === "input") {
    return (
      <div style={{ flex: 1, overflowY: "auto", padding: "28px", maxWidth: 820, margin: "0 auto", width: "100%", boxSizing: "border-box" as const }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <div style={{ width: 34, height: 34, borderRadius: 9, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <FileText size={16} color={t.accent} strokeWidth={1.5} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: t.text }}>JD Analyzer &amp; Resource Planner</h2>
              <MockBadge feature="ai" />
            </div>
            <p style={{ fontSize: 12, color: t.textSecondary, margin: 0, fontFamily: FONT_MONO }}>AI-09 · Upload or paste a Job Description to extract skills, match people, and plan resources</p>
          </div>
        </div>

        <div style={{ height: 1, background: t.border, margin: "20px 0" }} />

        {/* Upload / Paste zone */}
        <div style={{ border: `2px dashed ${t.border}`, borderRadius: 12, background: t.card, marginBottom: 16, transition: "border-color 150ms" }}
          onDragOver={e => { e.preventDefault(); (e.currentTarget as HTMLDivElement).style.borderColor = t.accent; }}
          onDragLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = t.border; }}
          onDrop={e => { (e.currentTarget as HTMLDivElement).style.borderColor = t.border; handleDrop(e); }}
        >
          <div style={{ padding: "16px 20px 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: t.text }}>Job Description text</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>{jdText.length}/8,000 chars</span>
              <button
                onClick={() => setJdText(SAMPLE_JD)}
                style={{ padding: "4px 10px", borderRadius: 6, border: `1px solid ${t.border}`, background: t.bg, cursor: "pointer", fontSize: 11, color: t.textSecondary, fontFamily: FONT_SANS }}
              >
                Load sample
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 6, border: `1px solid ${t.accentBorder}`, background: t.accentBg, cursor: "pointer", fontSize: 11, color: t.accent, fontFamily: FONT_SANS }}
              >
                <Upload size={11} />Upload PDF / TXT
              </button>
              <input ref={fileRef} type="file" accept=".pdf,.txt" style={{ display: "none" }} onChange={e => { if (e.target.files?.[0]) handleFileUpload(e.target.files[0]); }} />
            </div>
          </div>
          <textarea
            value={jdText}
            onChange={e => handleTextChange(e.target.value)}
            placeholder="Paste the full job description here — or drag & drop a PDF/TXT file above…"
            style={{ width: "100%", padding: "14px 20px", border: "none", borderRadius: 0, minHeight: 220, fontSize: 13, fontFamily: FONT_SANS, color: t.text, resize: "vertical" as const, boxSizing: "border-box" as const, outline: "none", background: "transparent", lineHeight: 1.6 }}
          />
        </div>

        {(fileError || charError) && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 8, border: "1px solid rgba(239,68,68,0.35)", background: "rgba(239,68,68,0.08)", marginBottom: 12 }}>
            <AlertTriangle size={14} color="#EF4444" />
            <span style={{ fontSize: 12, color: "#EF4444" }}>{fileError || charError}</span>
          </div>
        )}

        {/* Options row */}
        <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" as const }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label style={{ fontSize: 12, color: t.textSecondary, display: "block", marginBottom: 6, fontWeight: 500 }}>
              <Briefcase size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
              Link to project <span style={{ color: t.textMuted }}>(optional)</span>
            </label>
            <select
              value={projectId}
              onChange={e => setProjectId(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT_SANS, color: t.text, background: t.card, cursor: "pointer", outline: "none" }}
            >
              <option value="">— No project —</option>
              {PROJECTS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label style={{ fontSize: 12, color: t.textSecondary, display: "block", marginBottom: 6, fontWeight: 500 }}>
              <Users size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
              Scope to team <span style={{ color: t.textMuted }}>(optional)</span>
            </label>
            <select
              value={teamId}
              onChange={e => setTeamId(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${t.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT_SANS, color: t.text, background: t.card, cursor: "pointer", outline: "none" }}
            >
              {TEAMS.map(tm => <option key={tm.id} value={tm.id}>{tm.name}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={handleAnalyze}
            disabled={jdText.trim().length < 50}
            style={{ display: "flex", alignItems: "center", gap: 7, padding: "11px 24px", background: jdText.trim().length < 50 ? t.border : t.accent, color: jdText.trim().length < 50 ? t.textMuted : "#fff", border: "none", borderRadius: 9, cursor: jdText.trim().length < 50 ? "not-allowed" : "pointer", fontSize: 14, fontFamily: FONT_SANS, fontWeight: 600 }}
          >
            <Sparkles size={15} />
            Analyse
          </button>
          <span style={{ fontSize: 12, color: t.textMuted }}>~10–20 seconds · 4 stages</span>
        </div>

        {/* Recent analyses hint */}
        <div style={{ marginTop: 28, padding: "12px 16px", border: `1px solid ${t.border}`, borderRadius: 10, background: t.card, display: "flex", alignItems: "center", gap: 8 }}>
          <Clock size={13} color={t.textMuted} />
          <span style={{ fontSize: 12, color: t.textSecondary }}>Analyses are persisted locally. Previous results can be reloaded from the <span style={{ color: t.accent, fontFamily: FONT_MONO }}>ai_jd_analyses</span> store without re-running.</span>
        </div>
      </div>
    );
  }

  if (phase === "analyzing") {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
        <div style={{ border: `1px solid ${t.border}`, borderRadius: 16, background: t.card, padding: "40px 48px", maxWidth: 480, width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Sparkles size={16} color={t.accent} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: t.text }}>Analysing JD…</div>
              <div style={{ fontSize: 12, color: t.textSecondary }}>AI-estimated results — validate before acting</div>
            </div>
          </div>
          <ProgressStages stage={stageIdx} t={t} />
          <div style={{ marginTop: 24, height: 4, background: t.bg, borderRadius: 2, overflow: "hidden", border: `1px solid ${t.border}` }}>
            <div style={{ height: "100%", background: t.accent, borderRadius: 2, width: `${(Math.min(stageIdx, 4) / 4) * 100}%`, transition: "width 800ms ease" }} />
          </div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── Results phase ───────────────────────────────────────────────────────────
  if (!result) return null;

  const projectName = PROJECTS.find(p => p.id === result.projectId)?.name;
  const teamName = TEAMS.find(t => t.id === result.teamId)?.name;
  const unmatched = skills.filter(s => !s.inTaxonomy && !s.addedToTaxonomy);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 28px" }}>
      {/* Topbar */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20, flexWrap: "wrap" as const }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: t.text, margin: 0 }}>JD Analysis Results</h2>
            <span style={{ padding: "2px 9px", borderRadius: 10, background: t.accentBg, border: `1px solid ${t.accentBorder}`, fontSize: 11, fontFamily: FONT_MONO, color: t.accent }}>{result.id}</span>
            {projectName && <span style={{ padding: "2px 9px", borderRadius: 10, background: t.bg, border: `1px solid ${t.border}`, fontSize: 11, color: t.textSecondary }}><Briefcase size={10} style={{ verticalAlign: "middle", marginRight: 3 }} />{projectName}</span>}
            {teamName && teamName !== "All Teams" && <span style={{ padding: "2px 9px", borderRadius: 10, background: t.bg, border: `1px solid ${t.border}`, fontSize: 11, color: t.textSecondary }}><Users size={10} style={{ verticalAlign: "middle", marginRight: 3 }} />{teamName}</span>}
          </div>
          <div style={{ fontSize: 12, color: t.textMuted, marginTop: 3, fontFamily: FONT_MONO }}>{new Date(result.timestamp).toLocaleString()}</div>
        </div>
        <button
          onClick={handleReset}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", border: `1px solid ${t.border}`, borderRadius: 8, background: t.card, cursor: "pointer", fontSize: 12, color: t.textSecondary, fontFamily: FONT_SANS }}
        >
          <RotateCcw size={13} />New analysis
        </button>
      </div>

      {/* AI Summary */}
      <div style={{ border: `1px solid ${t.accentBorder}`, borderRadius: 12, background: t.accentBg, padding: "16px 20px", marginBottom: 20, display: "flex", gap: 12 }}>
        <Sparkles size={18} color={t.accent} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <div style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.accent, marginBottom: 5, fontWeight: 600 }}>AI Summary · Verify before acting</div>
          <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6 }}>{result.summary}</div>
        </div>
      </div>

      {/* Extracted JD text toggle */}
      <div style={{ border: `1px solid ${t.border}`, borderRadius: 10, background: t.card, marginBottom: 20, overflow: "hidden" }}>
        <button
          onClick={() => setShowExtracted(!showExtracted)}
          style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "12px 18px", background: "none", border: "none", cursor: "pointer", textAlign: "left", fontFamily: FONT_SANS }}
        >
          <Info size={14} color={t.textMuted} />
          <span style={{ fontSize: 13, color: t.textSecondary, flex: 1 }}>Extracted JD text — click to verify AI read it correctly</span>
          {showExtracted ? <ChevronUp size={14} color={t.textMuted} /> : <ChevronDown size={14} color={t.textMuted} />}
        </button>
        {showExtracted && (
          <div style={{ padding: "4px 18px 16px", borderTop: `1px solid ${t.border}` }}>
            <pre style={{ fontSize: 12, fontFamily: FONT_MONO, color: t.textSecondary, whiteSpace: "pre-wrap", margin: 0, lineHeight: 1.6 }}>{result.extractedText}</pre>
          </div>
        )}
      </div>

      {/* ── Section 1: Extracted Skills ── */}
      <Section id="skills" title="🏷 Extracted Skills" icon="" open={openSections.has("skills")} onToggle={() => toggleSection("skills")} t={t} badge={skills.length}>
        <div style={{ padding: "20px" }}>
          {unmatched.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 13px", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 8, background: "rgba(245,158,11,0.07)", marginBottom: 14, fontSize: 12, color: "#F59E0B" }}>
              <AlertTriangle size={13} />
              {unmatched.length} skill{unmatched.length !== 1 ? "s" : ""} not found in taxonomy (shown in amber).
              {isAdmin ? ' Use “+ Add to taxonomy” to seed them.' : ' Ask an Admin to add them.'}
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 8 }}>
            {skills.map(s => (
              <SkillChip key={s.skill} skill={s} t={t} isAdmin={isAdmin} onAdd={addToTaxonomy} />
            ))}
          </div>
          <div style={{ marginTop: 14, fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO, display: "flex", alignItems: "center", gap: 5 }}>
            <Sparkles size={11} color={t.accent} />AI-estimated levels · star = criticality · L = min required proficiency level
          </div>
        </div>
      </Section>

      {/* ── Section 2: Suggested Positions ── */}
      <Section id="positions" title="🧰 Suggested Positions" icon="" open={openSections.has("positions")} onToggle={() => toggleSection("positions")} t={t} badge={result.suggestedPositions?.length}>
        <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
          {(result.suggestedPositions ?? []).map(pos => (
            <div key={pos.id} style={{ border: `1px solid ${t.border}`, borderRadius: 10, background: t.bg, padding: "16px 18px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Layers size={13} color={t.accent} strokeWidth={1.5} />
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: t.text }}>{pos.title}</span>
                </div>
                <span style={{ padding: "3px 10px", borderRadius: 12, background: t.accentBg, border: `1px solid ${t.accentBorder}`, fontSize: 11, fontFamily: FONT_MONO, color: t.accent, flexShrink: 0 }}>×{pos.headcount} headcount</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6, marginBottom: 10 }}>
                {pos.keySkills.map(s => (
                  <span key={s} style={{ padding: "3px 9px", borderRadius: 10, border: `1px solid ${t.border}`, background: t.card, fontSize: 11, fontFamily: FONT_MONO, color: t.textSecondary }}>{s}</span>
                ))}
              </div>
              <div style={{ fontSize: 12, color: t.textSecondary, lineHeight: 1.6, borderTop: `1px solid ${t.border}`, paddingTop: 10 }}>
                <span style={{ color: t.accent, fontFamily: FONT_MONO, fontSize: 11 }}><Zap size={10} style={{ verticalAlign: "middle", marginRight: 3 }} />AI-estimated · </span>
                {pos.rationale}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* ── Section 3: Employee Matching ── */}
      <Section id="matching" title="👥 Employee Matching" icon="" open={openSections.has("matching")} onToggle={() => toggleSection("matching")} t={t} badge={sortedMatches.length}>
        <div>
          {/* Bulk action bar */}
          <div style={{ padding: "10px 20px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 10, background: t.bg }}>
            <input
              type="checkbox"
              checked={selected.size === (result.employeeMatches?.length ?? 0) && (result.employeeMatches?.length ?? 0) > 0}
              onChange={toggleSelectAll}
              style={{ cursor: "pointer", width: 14, height: 14 }}
            />
            <span style={{ fontSize: 12, color: t.textSecondary, flex: 1 }}>{selected.size > 0 ? `${selected.size} selected` : "Select all"}</span>
            {selected.size > 0 && (
              <button
                onClick={handleAllocate}
                style={{ padding: "6px 14px", background: t.accent, color: "#fff", border: "none", borderRadius: 7, cursor: "pointer", fontSize: 12, fontFamily: FONT_SANS, fontWeight: 500 }}
              >
                Allocate selected ({selected.size}) →
              </button>
            )}
            {allocated.size > 0 && (
              <span style={{ fontSize: 11, color: "#10B981", fontFamily: FONT_MONO }}>{allocated.size} allocated to project</span>
            )}
          </div>
          {/* Table header */}
          <div style={{ display: "grid", gridTemplateColumns: "32px 2fr 1fr 1fr 140px 1fr 120px", gap: 0, padding: "8px 20px", borderBottom: `1px solid ${t.border}`, background: t.bg }}>
            {[
              { label: "", col: "none" as SortCol },
              { label: "Employee", col: "name" as SortCol },
              { label: "Team", col: "none" as SortCol },
              { label: "Match Score", col: "score" as SortCol },
              { label: "Matched / Missing", col: "none" as SortCol },
              { label: "Workload", col: "workload" as SortCol },
              { label: "", col: "none" as SortCol },
            ].map(({ label, col }, i) => (
              <div
                key={i}
                onClick={() => col !== "none" && handleSort(col)}
                style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase" as const, letterSpacing: "0.04em", display: "flex", alignItems: "center", gap: 4, cursor: col !== "none" ? "pointer" : "default", userSelect: "none" as const }}
              >
                {label}
                {col !== "none" && <SortIcon col={col} sortCol={sortCol} sortDir={sortDir} accent={t.accent} textMuted={t.textMuted} />}
              </div>
            ))}
          </div>
          {/* Rows */}
          {sortedMatches.map((m, ri) => {
            const isSelected = selected.has(m.employee.id);
            const isAllocated = allocated.has(m.employee.id);
            const scoreColor = m.score >= 80 ? "#10B981" : m.score >= 50 ? t.accent : "#EF4444";
            return (
              <div
                key={m.employee.id}
                style={{ display: "grid", gridTemplateColumns: "32px 2fr 1fr 1fr 140px 1fr 120px", gap: 0, padding: "12px 20px", borderBottom: ri < sortedMatches.length - 1 ? `1px solid ${t.border}` : "none", background: isSelected ? t.accentBg : isAllocated ? "rgba(16,185,129,0.04)" : "transparent", alignItems: "center", transition: "background 150ms" }}
              >
                <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(m.employee.id)} style={{ cursor: "pointer", width: 14, height: 14 }} />
                {/* Avatar + name */}
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 9, background: t.accentBg, border: `1px solid ${t.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: t.accent, fontFamily: FONT_MONO, flexShrink: 0 }}>{m.employee.initials}</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: t.text }}>{m.employee.name}</div>
                    <div style={{ fontSize: 11, color: t.textMuted, fontFamily: FONT_MONO }}>{m.employee.position}</div>
                  </div>
                </div>
                {/* Team */}
                <div style={{ fontSize: 12, color: t.textSecondary }}>{m.employee.team}</div>
                {/* Match score */}
                <div style={{ paddingRight: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, fontFamily: FONT_MONO, color: scoreColor }}>{m.score}%</span>
                    {isAllocated && <CheckCircle2 size={12} color="#10B981" />}
                  </div>
                  <div style={{ height: 5, background: t.bg, borderRadius: 3, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                    <div style={{ height: "100%", background: scoreColor, borderRadius: 3, width: `${m.score}%`, transition: "width 600ms ease" }} />
                  </div>
                </div>
                {/* Matched / Missing skills */}
                <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 4 }}>
                  {m.matchedSkills.slice(0, 3).map(s => (
                    <span key={s} style={{ fontSize: 10, padding: "2px 6px", borderRadius: 8, background: "rgba(16,185,129,0.1)", color: "#10B981", border: "1px solid rgba(16,185,129,0.3)", fontFamily: FONT_MONO }}>✓ {s}</span>
                  ))}
                  {m.missingSkills.slice(0, 2).map(s => (
                    <span key={s} style={{ fontSize: 10, padding: "2px 6px", borderRadius: 8, background: "rgba(239,68,68,0.1)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.3)", fontFamily: FONT_MONO }}>✕ {s}</span>
                  ))}
                  {(m.matchedSkills.length + m.missingSkills.length > 5) && (
                    <span style={{ fontSize: 10, color: t.textMuted, padding: "2px 4px" }}>+{m.matchedSkills.length + m.missingSkills.length - 5} more</span>
                  )}
                </div>
                {/* Workload */}
                <div>
                  <div style={{ fontSize: 12, fontFamily: FONT_MONO, color: m.employee.workload >= 85 ? "#EF4444" : m.employee.workload >= 70 ? "#F59E0B" : "#10B981", marginBottom: 4 }}>{m.employee.workload}%</div>
                  <div style={{ height: 4, background: t.bg, borderRadius: 2, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                    <div style={{ height: "100%", background: m.employee.workload >= 85 ? "#EF4444" : m.employee.workload >= 70 ? "#F59E0B" : "#10B981", width: `${m.employee.workload}%`, borderRadius: 2 }} />
                  </div>
                </div>
                {/* Assign button */}
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  {isAllocated
                    ? <span style={{ fontSize: 11, color: "#10B981", fontFamily: FONT_MONO, display: "flex", alignItems: "center", gap: 4 }}><CheckCircle2 size={12} />Allocated</span>
                    : (
                      <button
                        onClick={() => { setAllocated(prev => new Set([...prev, m.employee.id])); }}
                        style={{ padding: "6px 12px", border: "none", borderRadius: 7, background: t.accent, color: "#fff", cursor: "pointer", fontSize: 11, fontFamily: FONT_SANS, fontWeight: 500 }}
                      >
                        Assign →
                      </button>
                    )}
                </div>
              </div>
            );
          })}
          <div style={{ padding: "10px 20px", borderTop: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: 6, background: t.bg }}>
            <Sparkles size={12} color={t.accent} />
            <span style={{ fontSize: 11, color: t.textMuted }}>Match scores use manager-scored assessments with self-score fallback · AI-estimated — validate before assigning</span>
          </div>
        </div>
      </Section>

      {/* ── Section 4: Resource Gap ── */}
      <Section id="gap" title="📊 Resource Gap" icon="" open={openSections.has("gap")} onToggle={() => toggleSection("gap")} t={t} badge={(result.gapRows?.filter(r => r.gap > 0).length ?? 0) > 0 ? result.gapRows.filter(r => r.gap > 0).length : undefined}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr style={{ background: t.bg, borderBottom: `1px solid ${t.border}` }}>
                {["Skill", "Required Count", "Currently Qualified", "Gap"].map(h => (
                  <th key={h} style={{ padding: "10px 20px", fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textAlign: "left", fontWeight: 500, textTransform: "uppercase" as const, letterSpacing: "0.04em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(result.gapRows ?? []).map((row, ri) => {
                const shortage = row.gap > 0;
                const surplus = row.gap < 0;
                const gapColor = shortage ? "#EF4444" : surplus ? "#10B981" : t.textMuted;
                const gapBg = shortage ? "rgba(239,68,68,0.08)" : surplus ? "rgba(16,185,129,0.08)" : "transparent";
                return (
                  <tr key={row.skill} style={{ borderBottom: ri < (result.gapRows?.length ?? 0) - 1 ? `1px solid ${t.border}` : "none", background: gapBg }}>
                    <td style={{ padding: "12px 20px", fontSize: 13, fontWeight: 500, color: t.text }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Tag size={12} color={t.textMuted} />
                        {row.skill}
                      </div>
                    </td>
                    <td style={{ padding: "12px 20px", fontSize: 13, fontFamily: FONT_MONO, color: t.textSecondary }}>{row.required}</td>
                    <td style={{ padding: "12px 20px", fontSize: 13, fontFamily: FONT_MONO, color: t.textSecondary }}>{row.qualified}</td>
                    <td style={{ padding: "12px 20px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 10, background: shortage ? "rgba(239,68,68,0.12)" : surplus ? "rgba(16,185,129,0.12)" : t.bg, border: `1px solid ${shortage ? "rgba(239,68,68,0.3)" : surplus ? "rgba(16,185,129,0.3)" : t.border}`, fontSize: 12, fontFamily: FONT_MONO, fontWeight: 600, color: gapColor }}>
                        {shortage ? <XCircle size={12} /> : surplus ? <CheckCircle2 size={12} /> : <div style={{ width: 12 }} />}
                        {shortage ? `+${row.gap} shortage` : surplus ? `${row.gap} surplus` : "Met"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ padding: "10px 20px", borderTop: `1px solid ${t.border}`, background: t.bg, fontSize: 11, color: t.textMuted, display: "flex", alignItems: "center", gap: 5 }}>
            <Sparkles size={11} color={t.accent} />Scoped to {teamName && teamName !== "All Teams" ? teamName : "all teams"} · Counts employees with skill at or above required level
          </div>
        </div>
      </Section>
    </div>
  );
}
