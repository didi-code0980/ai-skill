// Mock data for teams (TEM). See API_CONTRACT.md §6 GET /api/teams and the
// member change-log. Moved verbatim from components/Teams.tsx.

export type TeamRole = "Manager" | "Member";

export type TeamMember = {
  id: string; name: string; initials: string; jobTitle: string;
  joined: string; skills: string[]; teamRole: TeamRole;
};

export type Team = { id: string; name: string; members: TeamMember[] };
export type Note = { date: string; author: string; text: string };

export type ActionType = "MEMBER_ADDED" | "MEMBER_REMOVED" | "ROLE_CHANGED" | "SKILL_SCORE" | "NOTE_ADDED" | "POSITION_CHANGED" | "BULK_IMPORT";

export type ChangeLogEntry = {
  id: string;
  timestamp: string;
  action: ActionType;
  detail: string;
  actor: string;
  actorRole: string;
  diff?: { from: string; to: string };
  bulkCount?: number;
};

export const CHANGE_LOGS: Record<string, ChangeLogEntry[]> = {
  "USR-001": [
    { id: "cl-01", timestamp: "2026-05-10 14:22", action: "NOTE_ADDED",       detail: "Manager note recorded",                            actor: "Hương Nguyễn",  actorRole: "Manager" },
    { id: "cl-02", timestamp: "2026-04-12 09:30", action: "SKILL_SCORE",      detail: "React / Next.js — Manager score updated",          actor: "Hương Nguyễn",  actorRole: "Manager",  diff: { from: "3 (Intermediate)", to: "4 (Advanced)" } },
    { id: "cl-03", timestamp: "2026-03-18 11:15", action: "NOTE_ADDED",       detail: "1:1 note recorded",                                actor: "Hương Nguyễn",  actorRole: "Manager" },
    { id: "cl-04", timestamp: "2026-02-20 16:00", action: "POSITION_CHANGED", detail: "Job title updated",                                actor: "Hương Nguyễn",  actorRole: "Manager",  diff: { from: "FE Developer", to: "Senior FE Dev" } },
    { id: "cl-05", timestamp: "2026-01-05 09:00", action: "ROLE_CHANGED",     detail: "Team role updated",                                actor: "Hương Nguyễn",  actorRole: "Manager",  diff: { from: "Member", to: "Tech Lead" } },
    { id: "cl-06", timestamp: "2025-11-08 14:30", action: "SKILL_SCORE",      detail: "TypeScript — Manager score updated",               actor: "Hương Nguyễn",  actorRole: "Manager",  diff: { from: "3 (Intermediate)", to: "4 (Advanced)" } },
    { id: "cl-07", timestamp: "2025-09-15 10:00", action: "SKILL_SCORE",      detail: "PostgreSQL — self-assessment submitted",           actor: "Minh Tuấn Lê",  actorRole: "Self",     diff: { from: "2 (Basic)", to: "3 (Intermediate)" } },
    { id: "cl-08", timestamp: "2025-06-01 09:00", action: "BULK_IMPORT",      detail: "Skill assessments updated via CSV import",         actor: "System",         actorRole: "System",   bulkCount: 8 },
    { id: "cl-09", timestamp: "2025-03-12 13:45", action: "SKILL_SCORE",      detail: "CSS / Design Systems — self-assessment submitted", actor: "Minh Tuấn Lê",  actorRole: "Self",     diff: { from: "—", to: "3 (Intermediate)" } },
    { id: "cl-10", timestamp: "2024-09-20 10:30", action: "ROLE_CHANGED",     detail: "Team role assigned on join",                       actor: "Hương Nguyễn",  actorRole: "Manager",  diff: { from: "—", to: "Member" } },
    { id: "cl-11", timestamp: "2024-03-01 09:00", action: "MEMBER_ADDED",     detail: "Joined Platform Engineering",                      actor: "Hương Nguyễn",  actorRole: "Manager" },
  ],
  "USR-002": [
    { id: "cl-20", timestamp: "2026-05-01 10:00", action: "ROLE_CHANGED",  detail: "Team role updated",              actor: "Admin",         actorRole: "Admin",   diff: { from: "Member", to: "Manager" } },
    { id: "cl-21", timestamp: "2023-08-15 09:00", action: "MEMBER_ADDED",  detail: "Joined Platform Engineering",    actor: "Admin",         actorRole: "Admin" },
  ],
  "USR-003": [
    { id: "cl-30", timestamp: "2026-04-28 15:00", action: "SKILL_SCORE",  detail: "React / Next.js — self-assessment", actor: "Hà Linh Trần", actorRole: "Self",    diff: { from: "2 (Basic)", to: "3 (Intermediate)" } },
    { id: "cl-31", timestamp: "2024-09-10 09:00", action: "MEMBER_ADDED", detail: "Joined Platform Engineering",       actor: "Hương Nguyễn", actorRole: "Manager" },
  ],
  "USR-004": [
    { id: "cl-40", timestamp: "2026-03-01 09:00", action: "MEMBER_ADDED", detail: "Joined Platform Engineering", actor: "Hương Nguyễn", actorRole: "Manager" },
  ],
  "USR-005": [
    { id: "cl-50", timestamp: "2025-06-01 09:00", action: "MEMBER_ADDED", detail: "Joined Platform Engineering", actor: "Hương Nguyễn", actorRole: "Manager" },
  ],
  "USR-006": [
    { id: "cl-60", timestamp: "2026-04-15 11:00", action: "SKILL_SCORE",  detail: "Node.js — Manager score updated",   actor: "Hương Nguyễn", actorRole: "Manager", diff: { from: "3 (Intermediate)", to: "4 (Advanced)" } },
    { id: "cl-61", timestamp: "2024-11-03 09:00", action: "MEMBER_ADDED", detail: "Joined Platform Engineering",        actor: "Hương Nguyễn", actorRole: "Manager" },
  ],
};

export const ALL_USERS = [
  { id: "USR-001", name: "Minh Tuấn Lê",  initials: "MT", jobTitle: "Senior FE Dev",  joined: "2024-03-01", skills: ["React", "TypeScript", "PostgreSQL"] },
  { id: "USR-002", name: "Hương Nguyễn",  initials: "HN", jobTitle: "Eng Manager",    joined: "2023-08-15", skills: ["Leadership", "Product", "Agile"] },
  { id: "USR-003", name: "Hà Linh Trần",  initials: "HL", jobTitle: "FE Developer",   joined: "2024-09-10", skills: ["React", "TypeScript"] },
  { id: "USR-004", name: "Văn An Phạm",   initials: "VA", jobTitle: "Backend Dev",    joined: "2025-01-20", skills: ["Node.js", "PostgreSQL", "REST API"] },
  { id: "USR-005", name: "Đức Khải Vũ",  initials: "ĐK", jobTitle: "Junior Dev",     joined: "2025-06-01", skills: ["TypeScript"] },
  { id: "USR-006", name: "Thu Hiền Đặng", initials: "TH", jobTitle: "Fullstack Dev",  joined: "2024-11-03", skills: ["React", "Node.js", "TypeScript"] },
];

export const INITIAL_TEAMS: Team[] = [
  {
    id: "TEM-001", name: "Platform Engineering",
    members: [
      { ...ALL_USERS[1], teamRole: "Manager" },
      { ...ALL_USERS[0], teamRole: "Member" },
      { ...ALL_USERS[2], teamRole: "Member" },
      { ...ALL_USERS[3], teamRole: "Member" },
      { ...ALL_USERS[5], teamRole: "Member" },
    ],
  },
  {
    id: "TEM-002", name: "Data & Analytics",
    members: [
      { ...ALL_USERS[3], teamRole: "Manager" },
      { ...ALL_USERS[4], teamRole: "Member" },
    ],
  },
  { id: "TEM-003", name: "Mobile Team", members: [] },
];

export const INITIAL_NOTES: Record<string, Note[]> = {
  "USR-001": [
    { date: "2026-05-10", author: "Hương Nguyễn", text: "Strong Q1 performance. Ready for tech lead responsibilities." },
    { date: "2026-03-18", author: "Hương Nguyễn", text: "1:1 — wants to grow into a tech lead role within 12 months." },
  ],
};
