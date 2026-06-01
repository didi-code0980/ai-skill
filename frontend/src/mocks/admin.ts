// Mock data for admin config (CFG). See API_CONTRACT.md §11.
// Moved verbatim from components/Settings.tsx.

export const AUDIT_LOGS = [
  { id: "EVT-8821", actor: "Hương Nguyễn", action: "ASSESSMENT_REVIEWED", entity: "Skill: React / Next.js / User: Minh Tuấn Lê", date: "2026-05-28 09:14", ip: "192.168.1.4" },
  { id: "EVT-8820", actor: "Admin", action: "USER_LOCKED", entity: "User: Đức Khải Vũ", date: "2026-05-20 15:22", ip: "192.168.1.1" },
  { id: "EVT-8819", actor: "Minh Tuấn Lê", action: "SELF_ASSESSMENT", entity: "Skill: TypeScript", date: "2026-05-18 11:05", ip: "192.168.1.4" },
  { id: "EVT-8818", actor: "Hương Nguyễn", action: "DOCUMENT_ASSIGNED", entity: "DOC-002 → Team: Platform Eng", date: "2026-05-15 14:00", ip: "192.168.1.4" },
  { id: "EVT-8817", actor: "Admin", action: "USER_CREATED", entity: "User: Thu Hiền Đặng", date: "2026-04-30 10:30", ip: "192.168.1.1" },
];

export const PERMISSIONS = [
  { feature: "Cross-team read", USER: false, MANAGER: false, ADMIN: true },
  { feature: "AI features — team scope", USER: false, MANAGER: true, ADMIN: true },
  { feature: "Export team Excel", USER: false, MANAGER: true, ADMIN: true },
  { feature: "View audit logs", USER: false, MANAGER: false, ADMIN: true },
  { feature: "JD Analyzer", USER: false, MANAGER: true, ADMIN: true },
  { feature: "Team formation optimizer", USER: false, MANAGER: true, ADMIN: true },
];

export const POSITIONS = [
  { id: "POS-001", title: "Junior Developer", skills: 4 },
  { id: "POS-002", title: "Mid Developer", skills: 5 },
  { id: "POS-003", title: "Senior Developer", skills: 6 },
  { id: "POS-004", title: "Engineering Manager", skills: 8 },
  { id: "POS-005", title: "Tech Lead", skills: 7 },
];

export const RATING_SCALE = [
  { level: 1, label: "Beginner", desc: "Awareness level. Can perform with close supervision." },
  { level: 2, label: "Basic", desc: "Can perform simple tasks independently." },
  { level: 3, label: "Intermediate", desc: "Works independently on standard assignments." },
  { level: 4, label: "Advanced", desc: "Works on complex tasks, mentors others." },
  { level: 5, label: "Expert", desc: "Thought leader, OSS-contribution or equivalent level." },
];

export const NOTIFICATIONS = [
  { event: "User account created", email: true, inApp: true, critical: true },
  { event: "Password reset requested", email: true, inApp: false, critical: true },
  { event: "Document assigned", email: true, inApp: true, critical: true },
  { event: "Assessment reviewed by manager", email: true, inApp: true, critical: false },
  { event: "Goal suggested by manager", email: true, inApp: true, critical: false },
  { event: "Learning reminder (overdue)", email: true, inApp: true, critical: false },
  { event: "Project allocated", email: false, inApp: true, critical: false },
];
