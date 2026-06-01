// Mock data for the profile page. See API_CONTRACT.md §2
// Field names match actual backend schemas from /openapi.json.

import type { ProfileSettings, AssessmentHistoryItem, TeamData } from "../types/profile";

export const SKILL_LEVELS = [
  { skill: "React / Next.js", category: "Frontend", level: 4, max: 5, lastAssessed: "2026-04-12" },
  { skill: "TypeScript", category: "Frontend", level: 4, max: 5, lastAssessed: "2026-05-18" },
  { skill: "PostgreSQL", category: "Backend", level: 3, max: 5, lastAssessed: "2026-03-22" },
  { skill: "Node.js", category: "Backend", level: 3, max: 5, lastAssessed: "2026-03-22" },
  { skill: "DevOps / K8s", category: "Infra", level: 2, max: 5, lastAssessed: "2026-01-15" },
  { skill: "REST API Design", category: "Backend", level: 4, max: 5, lastAssessed: "2026-04-12" },
];

export const RECENT_ACTIVITY = [
  { date: "2026-05-28", type: "login", text: "Signed in from 192.168.1.4" },
  { date: "2026-05-18", type: "assessment", text: "Self-assessed TypeScript → L4" },
  { date: "2026-05-10", type: "note", text: "Manager note added by Hương Nguyễn" },
  { date: "2026-04-22", type: "doc", text: "Completed 'Advanced TypeScript Patterns'" },
  { date: "2026-04-12", type: "assessment", text: "Assessment reviewed — React L3 → L4" },
  { date: "2026-03-01", type: "project", text: "Allocated to E-Commerce Platform Rewrite" },
];

// ─── AUT-07 · Avatar ─────────────────────────────────────────────────────────

export function seedAvatarUrl(): string | null {
  return null;
}

// ─── AUT-08 · Profile settings ───────────────────────────────────────────────
// Field names match UpdateSettingsRequest / UserProfileResponse from the API.

const PROFILE_SETTINGS: ProfileSettings = {
  emailNotifications: true,   // matches API field "emailNotifications"
  language: "en",
};

export function seedProfileSettings(): ProfileSettings {
  return { ...PROFILE_SETTINGS };
}

// ─── AUT-09 · Assessment history ─────────────────────────────────────────────
// Field names match AssessmentHistoryResponse from the API.

const ASSESSMENT_HISTORY: AssessmentHistoryItem[] = [
  {
    id: 1,
    skillsetId: 1,
    skill: "React / Next.js",           // "skill" (not "skillName")
    department: "Frontend",             // "department" (not "departmentName")
    selfScore: 4,
    managerScore: 4,
    managerNote: "Strong in hooks and performance optimisation.",
    assessedAt: "2026-04-12T00:00:00Z",
  },
  {
    id: 2,
    skillsetId: 2,
    skill: "TypeScript",
    department: "Frontend",
    selfScore: 4,
    managerScore: null,
    managerNote: null,
    assessedAt: "2026-05-18T00:00:00Z",
  },
  {
    id: 3,
    skillsetId: 3,
    skill: "PostgreSQL",
    department: "Backend",
    selfScore: 3,
    managerScore: 3,
    managerNote: "Good understanding of query optimisation.",
    assessedAt: "2026-03-22T00:00:00Z",
  },
  {
    id: 4,
    skillsetId: 4,
    skill: "Node.js",
    department: "Backend",
    selfScore: 3,
    managerScore: null,
    managerNote: null,
    assessedAt: "2026-03-22T00:00:00Z",
  },
  {
    id: 5,
    skillsetId: 5,
    skill: "DevOps / K8s",
    department: "Infra",
    selfScore: 2,
    managerScore: 2,
    managerNote: "Improving steadily. Recommend K8s for Engineers doc.",
    assessedAt: "2026-01-15T00:00:00Z",
  },
  {
    id: 6,
    skillsetId: 6,
    skill: "REST API Design",
    department: "Backend",
    selfScore: 4,
    managerScore: 5,
    managerNote: "Excellent design skills — leads API review for the team.",
    assessedAt: "2026-04-12T00:00:00Z",
  },
];

export function seedAssessmentHistory(): AssessmentHistoryItem[] {
  return ASSESSMENT_HISTORY;
}

// ─── AUT-10 · Team info ───────────────────────────────────────────────────────
// Structure matches MyTeamResponse from GET /api/profile/me/team.
// TeammateResponse: { id, code, name, initials, position, topSkills }
// TopSkillResponse: { skill, score }  — no allSkills, no avatarUrl in API.

const TEAM_DATA: TeamData = {
  team: {
    id: 1,
    code: "TEM-001",
    name: "Frontend Guild",
    managerId: 2,
    managerName: "Hương Nguyễn",
  },
  members: [
    {
      id: 2,
      code: "USR-002",
      name: "Bob Trần",
      initials: "BT",
      position: "Senior Engineer",
      topSkills: [
        { skill: "React", score: 4 },
        { skill: "TypeScript", score: 5 },
        { skill: "SQL", score: 3 },
      ],
    },
    {
      id: 3,
      code: "USR-003",
      name: "Linh Phạm",
      initials: "LP",
      position: "Mid Engineer",
      topSkills: [
        { skill: "Vue.js", score: 4 },
        { skill: "CSS", score: 4 },
        { skill: "REST API", score: 3 },
      ],
    },
    {
      id: 4,
      code: "USR-004",
      name: "An Lê",
      initials: "AL",
      position: "Junior Engineer",
      topSkills: [
        { skill: "HTML/CSS", score: 4 },
        { skill: "React", score: 3 },
        { skill: "JavaScript", score: 3 },
      ],
    },
    {
      id: 5,
      code: "USR-005",
      name: "Thu Hiền Đặng",
      initials: "TH",
      position: "Tech Lead",
      topSkills: [
        { skill: "System Design", score: 5 },
        { skill: "React", score: 5 },
        { skill: "TypeScript", score: 4 },
      ],
    },
  ],
};

export function seedTeamInfo(): TeamData | null {
  return TEAM_DATA;
}
