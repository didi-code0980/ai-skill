// Mock data for skill taxonomy + self-assessment (SKL). See API_CONTRACT.md
// §3 GET /api/skills/taxonomy and §4 assessments. Moved verbatim from
// components/Skills.tsx — string ids (C1/D1/S1) become `code` once wired.

export type MockSkillset = { id: string; name: string; levels: string[] };
export type MockDepartment = { id: string; name: string; skillsets: MockSkillset[] };
export type MockCareer = { id: string; name: string; departments: MockDepartment[] };

export const INITIAL_TAXONOMY: MockCareer[] = [
  {
    id: "C1", name: "Engineering", departments: [
      {
        id: "D1", name: "Frontend", skillsets: [
          { id: "S1", name: "React / Next.js", levels: ["Can read and understand basic components", "Can build simple pages with guidance", "Can build features independently", "Can architect complex apps and mentor others", "Deep OSS-contribution level expertise"] },
          { id: "S2", name: "TypeScript", levels: ["Understands basic types", "Uses generics and interfaces", "Advanced types, utility types", "Type system design, custom utilities", "Compiler internals, language proposal level"] },
          { id: "S3", name: "CSS / Design Systems", levels: ["Knows basics", "Responsive layouts", "Component-level design systems", "Tokens, theming architecture", "Cross-platform design system architecture"] },
        ]
      },
      {
        id: "D2", name: "Backend", skillsets: [
          { id: "S4", name: "Node.js", levels: ["Basic scripts", "Express APIs", "Production services", "Distributed systems", "Runtime internals"] },
          { id: "S5", name: "PostgreSQL", levels: ["Basic queries", "Joins and indexes", "Query optimization", "Schema design, partitioning", "Replication, extension development"] },
        ]
      }
    ]
  },
  {
    id: "C2", name: "Product & Design", departments: [
      { id: "D3", name: "Product Management", skillsets: [{ id: "S6", name: "Product Strategy", levels: ["Understands concept", "Contributes to roadmap", "Owns a roadmap area", "Cross-functional product leadership", "Company-level strategy"] }] }
    ]
  }
];

export const INITIAL_ASSESSMENTS: Record<string, { self: number; manager: number }> = {
  "React / Next.js": { self: 4, manager: 4 },
  "TypeScript": { self: 4, manager: 4 },
  "PostgreSQL": { self: 3, manager: 3 },
};

export type MockAssessmentHistory = { date: string; actor: string; type: string; old: number | null; new: number; note: string };

export const ASSESSMENT_HISTORY: MockAssessmentHistory[] = [
  { date: "2026-04-12", actor: "Hương Nguyễn", type: "REVIEW", old: 3, new: 4, note: "Consistent delivery on complex features." },
  { date: "2026-03-20", actor: "Minh Tuấn Lê", type: "SELF", old: null, new: 3, note: "" },
  { date: "2025-11-08", actor: "Hương Nguyễn", type: "REVIEW", old: 2, new: 3, note: "Improved significantly after Q4 project." },
];
