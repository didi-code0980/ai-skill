// Mock data for projects (PRJ). See API_CONTRACT.md §7 GET /api/projects.
// Moved verbatim from components/Projects.tsx.

export type Allocation = { name: string; initials: string; role: string; from: string; match: number };
export type Requirement = { skill: string; min: number; met: number; total: number };
export type Project = {
  id: string; name: string; customer: string; status: string;
  start: string; end: string; members: number;
  required: Requirement[]; allocations: Allocation[];
};

export const INITIAL_PROJECTS: Project[] = [
  {
    id: "PRJ-001", name: "E-Commerce Platform Rewrite", customer: "VietShop Corp", status: "ACTIVE",
    start: "2026-02-01", end: "2026-08-31", members: 4,
    required: [
      { skill: "React / Next.js", min: 3, met: 4, total: 4 },
      { skill: "Node.js", min: 3, met: 2, total: 4 },
      { skill: "PostgreSQL", min: 3, met: 3, total: 4 },
      { skill: "REST API", min: 4, met: 3, total: 4 },
      { skill: "DevOps / K8s", min: 2, met: 1, total: 4 },
    ],
    allocations: [
      { name: "Minh Tuấn Lê", initials: "MT", role: "Tech Lead", from: "2026-02-01", match: 92 },
      { name: "Hà Linh Trần", initials: "HL", role: "Frontend Dev", from: "2026-02-15", match: 78 },
      { name: "Văn An Phạm", initials: "VA", role: "Backend Dev", from: "2026-03-01", match: 85 },
      { name: "Thu Hiền Đặng", initials: "TH", role: "Fullstack Dev", from: "2026-03-01", match: 74 },
    ]
  },
  {
    id: "PRJ-002", name: "Internal HR Portal", customer: "Internal", status: "PLANNING",
    start: "2026-06-01", end: "2026-11-30", members: 0,
    required: [
      { skill: "React / Next.js", min: 3, met: 0, total: 0 },
      { skill: "PostgreSQL", min: 3, met: 0, total: 0 },
    ],
    allocations: []
  },
  {
    id: "PRJ-003", name: "Analytics Dashboard v2", customer: "Fintech Co.", status: "CLOSED",
    start: "2025-09-01", end: "2026-03-31", members: 3, required: [], allocations: []
  },
];
