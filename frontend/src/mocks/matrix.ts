// Mock data for the team skill matrix (DSH-02). See API_CONTRACT.md §5
// GET /api/dashboard/team-matrix. Moved verbatim from components/TeamMatrix.tsx.

export const MEMBERS = [
  { id: 1, name: "Minh Tuấn Lê", role: "Senior FE Dev", initials: "MT" },
  { id: 2, name: "Hà Linh Trần", role: "FE Developer", initials: "HL" },
  { id: 3, name: "Văn An Phạm", role: "Backend Dev", initials: "VA" },
  { id: 4, name: "Thu Hiền Đặng", role: "Fullstack Dev", initials: "TH" },
  { id: 5, name: "Đức Khải Vũ", role: "Junior Dev", initials: "ĐK" },
];

export const SKILLS = ["React / Next.js", "TypeScript", "Node.js", "PostgreSQL", "REST API", "DevOps / K8s", "System Design"];

export const SCORES: Record<number, Record<string, { self: number; manager: number | null }>> = {
  1: { "React / Next.js": { self: 4, manager: 4 }, "TypeScript": { self: 4, manager: 4 }, "Node.js": { self: 3, manager: 3 }, "PostgreSQL": { self: 3, manager: 3 }, "REST API": { self: 4, manager: 4 }, "DevOps / K8s": { self: 1, manager: 2 }, "System Design": { self: 3, manager: 4 } },
  2: { "React / Next.js": { self: 3, manager: 3 }, "TypeScript": { self: 3, manager: 3 }, "Node.js": { self: 2, manager: 2 }, "PostgreSQL": { self: 2, manager: null }, "REST API": { self: 3, manager: 3 }, "DevOps / K8s": { self: 1, manager: null }, "System Design": { self: 2, manager: 2 } },
  3: { "React / Next.js": { self: 2, manager: 2 }, "TypeScript": { self: 3, manager: 3 }, "Node.js": { self: 4, manager: 4 }, "PostgreSQL": { self: 4, manager: 4 }, "REST API": { self: 4, manager: 5 }, "DevOps / K8s": { self: 2, manager: 3 }, "System Design": { self: 3, manager: 3 } },
  4: { "React / Next.js": { self: 4, manager: 4 }, "TypeScript": { self: 4, manager: 4 }, "Node.js": { self: 3, manager: 3 }, "PostgreSQL": { self: 3, manager: 3 }, "REST API": { self: 3, manager: 3 }, "DevOps / K8s": { self: 2, manager: 2 }, "System Design": { self: 3, manager: null } },
  5: { "React / Next.js": { self: 2, manager: 1 }, "TypeScript": { self: 2, manager: 2 }, "Node.js": { self: 2, manager: 2 }, "PostgreSQL": { self: 1, manager: null }, "REST API": { self: 2, manager: 2 }, "DevOps / K8s": { self: 1, manager: null }, "System Design": { self: 1, manager: null } },
};

export const teamMatrixMock = { members: MEMBERS, skills: SKILLS, scores: SCORES };
