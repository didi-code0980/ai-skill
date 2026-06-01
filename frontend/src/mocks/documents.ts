// Mock data for documents / upskill (DOC). See API_CONTRACT.md §8.
// Moved verbatim from components/Documents.tsx.

export const LIBRARY = [
  { id: "DOC-001", title: "Advanced TypeScript Patterns", type: "PDF", skillsets: ["TypeScript", "React"], author: "Hương Nguyễn", date: "2026-04-10", assigned: 3 },
  { id: "DOC-002", title: "K8s for Application Developers", type: "VIDEO", skillsets: ["DevOps / K8s"], author: "Hương Nguyễn", date: "2026-03-28", assigned: 5 },
  { id: "DOC-003", title: "PostgreSQL Performance Tuning", type: "PDF", skillsets: ["PostgreSQL"], author: "Văn An Phạm", date: "2026-05-02", assigned: 2 },
  { id: "DOC-004", title: "System Design Interview Guide", type: "LINK", skillsets: ["System Design"], author: "Admin", date: "2026-02-15", assigned: 8 },
];

export const MY_ASSIGNMENTS = [
  { id: "ASN-001", title: "Advanced TypeScript Patterns", type: "PDF", deadline: "Jun 15", status: "IN PROGRESS", urgent: false, skillsets: ["TypeScript", "React"] },
  { id: "ASN-002", title: "K8s for Application Developers", type: "VIDEO", deadline: "Jun 1", status: "PENDING", urgent: true, skillsets: ["DevOps / K8s"] },
  { id: "ASN-003", title: "AWS Solutions Architect Prep", type: "PDF", deadline: "Jun 30", status: "PENDING", urgent: false, skillsets: ["AWS Cloud"] },
];

export const TEAM_PROGRESS = [
  { name: "Hà Linh Trần", initials: "HL", done: 3, total: 4 },
  { name: "Văn An Phạm", initials: "VA", done: 2, total: 4 },
  { name: "Thu Hiền Đặng", initials: "TH", done: 4, total: 4 },
  { name: "Đức Khải Vũ", initials: "ĐK", done: 1, total: 4 },
];
