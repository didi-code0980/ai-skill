// Typed interfaces for profile sub-features (AUT-07 · AUT-08 · AUT-09 · AUT-10).
// Field names match the actual backend schemas from /openapi.json exactly.

// AUT-08 — maps UpdateSettingsRequest / UserProfileResponse settings fields
export interface ProfileSettings {
  emailNotifications: boolean;   // PATCH /api/profile/me/settings: emailNotifications
  language: "en" | "vi";
}

// AUT-09 — AssessmentHistoryResponse from GET /api/profile/me/assessments
export interface AssessmentHistoryItem {
  id: number;
  skillsetId: number;
  skill: string;               // field is "skill" (not "skillName")
  department: string | null;   // field is "department" (not "departmentName"), nullable
  selfScore: number | null;
  managerScore: number | null;
  managerNote: string | null;
  assessedAt: string | null;
}

// PageResponse<AssessmentHistoryResponse> — standard page envelope
export interface AssessmentHistoryPage {
  items: AssessmentHistoryItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// TopSkillResponse from API — used inside TeammateResponse
export interface SkillScore {
  skill: string;   // field is "skill" (not "skillName")
  score: number;   // field is "score" (not "selfScore")
}

// TeammateResponse from GET /api/profile/me/team
// Privacy: API never returns email, phone, or manager scores.
// Note: avatarUrl and allSkills are NOT returned by the API.
export interface Teammate {
  id: number;
  code: string;
  name: string;
  initials: string;
  position: string | null;
  topSkills: SkillScore[];
}

// MyTeamSummary from GET /api/profile/me/team
export interface TeamSummary {
  id: number;
  code: string;
  name: string;
  managerId: number;
  managerName: string | null;
}

// MyTeamResponse from GET /api/profile/me/team
export interface TeamData {
  team: TeamSummary | null;
  members: Teammate[];
}
