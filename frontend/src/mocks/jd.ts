// Mock data for the JD Analyzer (AI-06). See API_CONTRACT.md §12.
// Moved verbatim from components/JDAnalyzer.tsx. `workload` is mock/AI-only
// (no HLD column). Picker lists reuse /api/projects, /api/teams, /api/users.

export const PROJECTS = [
  { id: "PRJ-001", name: "E-Commerce Platform" },
  { id: "PRJ-002", name: "Data Analytics Dashboard" },
  { id: "PRJ-003", name: "Mobile Banking App" },
  { id: "PRJ-004", name: "DevOps Modernisation" },
];

export const TEAMS = [
  { id: "T01", name: "Platform Engineering" },
  { id: "T02", name: "Data Engineering" },
  { id: "T03", name: "Mobile Team" },
  { id: "T04", name: "Infrastructure" },
  { id: "ALL", name: "All Teams" },
];

export const EMPLOYEES = [
  {
    id: "USR-001", name: "Thu Hiền Đặng", initials: "TH", position: "Full-Stack Engineer",
    team: "Mobile Team", teamId: "T03", workload: 70,
    skills: { "React/Next.js": 4, "TypeScript": 4, "Node.js": 4, "REST API Design": 4, "PostgreSQL": 2, "DevOps/K8s": 1 },
  },
  {
    id: "USR-002", name: "Minh Tuấn Lê", initials: "MT", position: "Senior Full-Stack Engineer",
    team: "Platform Engineering", teamId: "T01", workload: 80,
    skills: { "React/Next.js": 4, "TypeScript": 4, "Node.js": 3, "PostgreSQL": 3, "REST API Design": 3, "DevOps/K8s": 2 },
  },
  {
    id: "USR-003", name: "Hương Nguyễn", initials: "HN", position: "Backend Engineer",
    team: "Data Engineering", teamId: "T02", workload: 60,
    skills: { "React/Next.js": 1, "TypeScript": 2, "Node.js": 4, "PostgreSQL": 4, "REST API Design": 3, "DevOps/K8s": 2 },
  },
  {
    id: "USR-004", name: "Hà Linh Trần", initials: "HL", position: "Frontend Engineer",
    team: "Platform Engineering", teamId: "T01", workload: 45,
    skills: { "React/Next.js": 3, "TypeScript": 3, "Node.js": 2, "PostgreSQL": 1, "REST API Design": 2, "DevOps/K8s": 1 },
  },
  {
    id: "USR-005", name: "Văn An Phạm", initials: "VA", position: "Backend Engineer",
    team: "Platform Engineering", teamId: "T01", workload: 90,
    skills: { "React/Next.js": 1, "TypeScript": 2, "Node.js": 3, "PostgreSQL": 3, "REST API Design": 2, "DevOps/K8s": 3 },
  },
  {
    id: "USR-006", name: "Đức Khải Vũ", initials: "ĐK", position: "Junior Engineer",
    team: "Platform Engineering", teamId: "T01", workload: 30,
    skills: { "React/Next.js": 1, "TypeScript": 2, "Node.js": 1, "PostgreSQL": 1, "REST API Design": 1, "DevOps/K8s": 1 },
  },
];

// Taxonomy skills (some JD skills may be "unmatched" — not in the taxonomy)
export const TAXONOMY_SKILLS = new Set([
  "React/Next.js", "TypeScript", "Node.js", "PostgreSQL",
  "DevOps/K8s", "Python", "AWS Cloud", "Leadership", "System Design"
]);

export const SAMPLE_JD = `Senior Full-Stack Engineer — E-Commerce Platform

We're seeking an experienced Senior Full-Stack Engineer to join our growing platform team. You'll lead the design and implementation of new customer-facing features and internal tooling for our e-commerce platform.

Requirements:
• 5+ years of experience with React / Next.js (production scale)
• Strong TypeScript skills across the full stack
• Node.js with RESTful API design experience (L4+)
• PostgreSQL at production scale (indexing, query optimisation)
• Experience with Docker / Kubernetes (basic familiarity sufficient)
• REST API Design: ability to design versioned, well-documented APIs

Nice to have:
• GraphQL, Redis, Kafka
• CI/CD pipelines`;
