// Mock data for the personal dashboard (DSH-01). Shapes mirror
// API_CONTRACT.md §5 GET /api/dashboard/personal. Moved verbatim from
// components/Dashboard.tsx — rendered output is unchanged.

export const radarData = [
  { skill: "Frontend", self: 4, manager: 4 },
  { skill: "Backend", self: 3, manager: 3 },
  { skill: "DevOps", self: 2, manager: 2 },
  { skill: "Architecture", self: 3, manager: 4 },
  { skill: "Leadership", self: 2, manager: 2 },
  { skill: "Product", self: 3, manager: 3 },
];

export const trendData = [
  { month: "Nov", score: 2.8 }, { month: "Dec", score: 3.0 },
  { month: "Jan", score: 3.1 }, { month: "Feb", score: 3.2 },
  { month: "Mar", score: 3.4 }, { month: "Apr", score: 3.6 },
  { month: "May", score: 3.7 },
];

export const strengths = [
  { skill: "React / Next.js", level: 4, label: "Advanced" },
  { skill: "TypeScript", level: 4, label: "Advanced" },
  { skill: "REST API Design", level: 4, label: "Advanced" },
  { skill: "PostgreSQL", level: 3, label: "Intermediate" },
  { skill: "System Architecture", level: 4, label: "Advanced" },
];

export const focusAreas = [
  { skill: "Kubernetes / K8s", target: 3, current: 1, gap: 2 },
  { skill: "Leadership", target: 3, current: 2, gap: 1 },
  { skill: "AWS Cloud", target: 3, current: 2, gap: 1 },
];

export const pendingDocs = [
  { title: "Advanced TypeScript Patterns", type: "PDF", deadline: "Jun 15", status: "IN PROGRESS", urgent: false },
  { title: "K8s for Engineers", type: "VIDEO", deadline: "Jun 1", status: "PENDING", urgent: true },
  { title: "AWS Solutions Architect", type: "LINK", deadline: "Jun 30", status: "PENDING", urgent: false },
];

export const recentAssessments = [
  { skill: "React / Next.js", self: 4, manager: 4, date: "Apr 12", reviewer: "Hương N." },
  { skill: "PostgreSQL", self: 3, manager: 3, date: "Apr 12", reviewer: "Hương N." },
  { skill: "System Architecture", self: 3, manager: 4, date: "Mar 18", reviewer: "Hương N." },
];

export const stats = { avgScore: 3.7, activeGoals: 3, pendingDocs: 2, activeProjects: 2 };

export const personalDashboardMock = {
  greetingName: "Minh Tuấn",
  asOf: "2026-05-28",
  stats,
  radarData,
  trendData,
  strengths,
  focusAreas,
  pendingDocs,
  recentAssessments,
};
