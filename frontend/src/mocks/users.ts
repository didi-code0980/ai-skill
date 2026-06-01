// Mock data for user management (USM). See API_CONTRACT.md §2 GET /api/users.
// Shape matches UserResponse: numeric id + code field.

export interface User {
  id: number;
  code: string;
  fullName: string;
  email: string;
  role: string;
  status: string;
  avatarUrl: string | null;
  position: string | null;
  team: string | null;
  joinedAt: string;
  lastLoginAt: string | null;
}

export const USERS: User[] = [
  { id: 1, code: "USR-001", fullName: "Minh Tuấn Lê", email: "tuan.le@company.vn", role: "ADMIN", status: "ACTIVE", avatarUrl: null, position: "Senior FE Dev", team: "Platform Eng", joinedAt: "2024-03-01", lastLoginAt: "2026-05-28T00:00:00Z" },
  { id: 2, code: "USR-002", fullName: "Hương Nguyễn", email: "huong.nguyen@company.vn", role: "MANAGER", status: "ACTIVE", avatarUrl: null, position: "Eng Manager", team: "Platform Eng", joinedAt: "2023-08-15", lastLoginAt: "2026-05-27T00:00:00Z" },
  { id: 3, code: "USR-003", fullName: "Hà Linh Trần", email: "linh.tran@company.vn", role: "USER", status: "ACTIVE", avatarUrl: null, position: "FE Developer", team: "Platform Eng", joinedAt: "2024-09-10", lastLoginAt: "2026-05-28T00:00:00Z" },
  { id: 4, code: "USR-004", fullName: "Văn An Phạm", email: "an.pham@company.vn", role: "USER", status: "ACTIVE", avatarUrl: null, position: "Backend Dev", team: "Platform Eng", joinedAt: "2025-01-20", lastLoginAt: "2026-05-27T00:00:00Z" },
  { id: 5, code: "USR-005", fullName: "Đức Khải Vũ", email: "khai.vu@company.vn", role: "USER", status: "LOCKED", avatarUrl: null, position: "Junior Dev", team: "Platform Eng", joinedAt: "2025-06-01", lastLoginAt: "2026-05-01T00:00:00Z" },
  { id: 6, code: "USR-006", fullName: "Thu Hiền Đặng", email: "hien.dang@company.vn", role: "USER", status: "ACTIVE", avatarUrl: null, position: "Fullstack Dev", team: "Platform Eng", joinedAt: "2024-11-03", lastLoginAt: "2026-05-28T00:00:00Z" },
];
