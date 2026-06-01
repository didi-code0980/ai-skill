// Mock data for AI features (AI-01/02/05). See API_CONTRACT.md §12.
// Moved verbatim from components/AIFeatures.tsx.

export const CHAT: Array<{ role: "user" | "ai"; text?: string; table?: { headers: string[]; rows: string[][] }; path?: { step: number; title: string; doc: string; type: string; why: string }[]; note?: string }> = [
  { role: "user", text: "Who has the biggest skill gap on my team right now?" },
  {
    role: "ai",
    table: {
      headers: ["Member", "Skill", "Current", "Target", "Gap"],
      rows: [
        ["Đức Khải Vũ", "React / Next.js", "1", "3", "+2 HIGH"],
        ["Hà Linh Trần", "DevOps / K8s", "1", "3", "+2 HIGH"],
        ["Văn An Phạm", "Leadership", "1", "3", "+2 HIGH"],
        ["Thu Hiền Đặng", "AWS Cloud", "1", "2", "+1 MED"],
      ]
    },
    note: "Based on manager-scored assessments · last review 2026-04-12"
  },
  { role: "user", text: "Suggest a learning path for Đức Khải Vũ" },
  {
    role: "ai",
    path: [
      { step: 1, title: "React Fundamentals Refresher", doc: "DOC-008", type: "PDF", why: "Close the foundational gap before advanced topics." },
      { step: 2, title: "Advanced React Patterns", doc: "DOC-001", type: "PDF", why: "Component architecture, hooks design, performance." },
      { step: 3, title: "Building Production Next.js Apps", doc: "DOC-010", type: "VIDEO", why: "Apply skills in a real-world context." },
    ],
    note: "All documents are in your library · Est. 3–4 weeks"
  }
];

export const MATCH_RESULTS = [
  { name: "Thu Hiền Đặng", initials: "TH", match: 91, matched: ["React", "TypeScript", "REST API"], missing: [] },
  { name: "Hà Linh Trần", initials: "HL", match: 78, matched: ["React", "TypeScript"], missing: ["Node.js"] },
  { name: "Văn An Phạm", initials: "VA", match: 72, matched: ["Node.js", "PostgreSQL"], missing: ["React"] },
  { name: "Đức Khải Vũ", initials: "ĐK", match: 38, matched: ["TypeScript"], missing: ["React", "Node.js", "REST API"] },
];

export const GAP_BARS = [
  { skill: "React / Next.js", current: 3.4, target: 4, gap: 0.6, severity: "LOW" },
  { skill: "DevOps / K8s", current: 1.5, target: 3, gap: 1.5, severity: "HIGH" },
  { skill: "System Design", current: 2.8, target: 4, gap: 1.2, severity: "MED" },
  { skill: "Leadership", current: 1.8, target: 3, gap: 1.2, severity: "MED" },
];
