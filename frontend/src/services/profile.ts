// Profile service — routes verified against GET /openapi.json.
// AUT-07 · AUT-08 · AUT-09 · AUT-10 new endpoints.
import { useMock } from "../lib/env";
import { apiGet, apiPut, apiPatch, apiPostMultipart } from "../lib/api/client";
import type { PageResponse } from "../lib/api/types";
import type { ProfileSettings, AssessmentHistoryPage, AssessmentHistoryItem, TeamData } from "../types/profile";
import {
  SKILL_LEVELS,
  RECENT_ACTIVITY,
  seedProfileSettings,
  seedAssessmentHistory,
  seedTeamInfo,
} from "../mocks/profile";
import type { AuthUser } from "./auth";

const PROFILE_MOCK = useMock("profile");

export interface UserSkill {
  skillsetId: number;
  skill: string;
  category: string;
  score: number;
  scoreSource: "MANAGER" | "SELF";
  max: number;
  lastAssessedAt: string;
}

export interface UserActivity {
  id: number;
  type: string;
  text: string;
  occurredAt: string;
}

export interface NotificationPrefs {
  emailNotifications: boolean;
}

export interface ProfileUpdate {
  fullName?: string;
  phone?: string;
}

export function seedSkillLevels() {
  return PROFILE_MOCK ? SKILL_LEVELS : [];
}

export function seedRecentActivity() {
  return PROFILE_MOCK ? RECENT_ACTIVITY : [];
}

/** AssessmentResponse from GET /api/assessments/me */
interface AssessmentResponse {
  id: number;
  userId: number;
  skillsetId: number;
  skill: string;
  selfScore: number | null;
  managerScore: number | null;
  score: number | null;
  scoreSource: string | null;
  selfNote: string | null;
  managerNote: string | null;
  levelDescription: string | null;
  assessedBy: number | null;
  assessedAt: string | null;
}

export async function getMySkills(): Promise<{ items: UserSkill[]; avgScore: number }> {
  if (PROFILE_MOCK) {
    return {
      items: SKILL_LEVELS.map((s) => ({
        skillsetId: 0,
        skill: s.skill,
        category: s.category,
        score: s.level,
        scoreSource: "MANAGER" as const,
        max: s.max,
        lastAssessedAt: s.lastAssessed,
      })),
      avgScore: 3.7,
    };
  }
  const res = await apiGet<AssessmentResponse[]>("/assessments/me");
  const items: UserSkill[] = res.map((a) => ({
    skillsetId: a.skillsetId,
    skill: a.skill,
    category: "",
    score: a.score ?? 0,
    scoreSource: (a.scoreSource as "MANAGER" | "SELF") ?? "SELF",
    max: 5,
    lastAssessedAt: a.assessedAt ?? "",
  }));
  const avgScore = items.length
    ? Math.round((items.reduce((sum, s) => sum + s.score, 0) / items.length) * 10) / 10
    : 0;
  return { items, avgScore };
}

export async function getMyActivity(): Promise<PageResponse<UserActivity>> {
  if (PROFILE_MOCK) {
    return {
      items: RECENT_ACTIVITY.map((a, i) => ({
        id: i,
        type: a.type,
        text: a.text,
        occurredAt: a.date,
      })),
      page: 1,
      size: 20,
      totalElements: RECENT_ACTIVITY.length,
      totalPages: 1,
    };
  }
  return { items: [], page: 1, size: 20, totalElements: 0, totalPages: 0 };
}

export async function updateProfile(body: ProfileUpdate): Promise<void> {
  if (PROFILE_MOCK) return;
  await apiPut("/users/me", body);
}

export async function getNotificationPrefs(): Promise<NotificationPrefs> {
  if (PROFILE_MOCK) {
    return { emailNotifications: true };
  }
  return { emailNotifications: true };
}

export async function updateNotificationPrefs(body: NotificationPrefs): Promise<void> {
  if (PROFILE_MOCK) return;
  await apiPatch("/users/me/settings", { emailNotifications: body.emailNotifications });
}

// ─── AUT-07 · Avatar upload ───────────────────────────────────────────────────
// POST /api/profile/me/avatar  (multipart/form-data, field: "file")
// Returns ApiResponse<UserProfileResponse> — we extract avatarUrl.

export async function uploadAvatar(
  file: Blob,
  onProgress?: (pct: number) => void,
): Promise<{ avatarUrl: string | null }> {
  if (PROFILE_MOCK) {
    if (onProgress) {
      await new Promise<void>((r) => {
        let p = 0;
        const iv = setInterval(() => {
          p = Math.min(100, p + 20);
          onProgress(p);
          if (p >= 100) { clearInterval(iv); r(); }
        }, 120);
      });
    }
    return { avatarUrl: URL.createObjectURL(file) };
  }
  // Response is UserProfileResponse; extract avatarUrl.
  const profile = await apiPostMultipart<AuthUser>("/profile/me/avatar", { file }, onProgress);
  return { avatarUrl: profile.avatarUrl };
}

// ─── AUT-08 · General settings (notifications + language) ────────────────────
// GET  — no dedicated settings endpoint; read from GET /api/profile/me.
// PATCH /api/profile/me/settings — { emailNotifications?, language? }
// Response: ApiResponse<UserProfileResponse>

export async function getProfileSettings(): Promise<ProfileSettings> {
  if (PROFILE_MOCK) return seedProfileSettings();
  // Settings live inside the profile; fetch and project them.
  const profile = await apiGet<AuthUser>("/profile/me");
  return {
    emailNotifications: profile.emailNotifications ?? true,
    language: (profile.language === "vi" ? "vi" : "en"),
  };
}

export async function updateProfileSettings(settings: ProfileSettings): Promise<void> {
  if (PROFILE_MOCK) return;
  await apiPatch("/profile/me/settings", {
    emailNotifications: settings.emailNotifications,
    language: settings.language,
  });
}

// ─── AUT-09 · Assessment history ─────────────────────────────────────────────
// GET /api/profile/me/assessments
// Response: ApiResponse<PageResponse<AssessmentHistoryResponse>>

export async function getAssessmentHistory(page: number): Promise<AssessmentHistoryPage> {
  if (PROFILE_MOCK) {
    const all = seedAssessmentHistory();
    return {
      items: all,
      page,
      size: 20,
      totalElements: all.length,
      totalPages: 1,
    };
  }
  return apiGet<AssessmentHistoryPage>(
    `/profile/me/assessments?page=${page}&size=20`,
  );
}

// ─── AUT-10 · My team info ────────────────────────────────────────────────────
// GET /api/profile/me/team
// Response: ApiResponse<MyTeamResponse> → { team: MyTeamSummary|null, members: TeammateResponse[] }

export async function getTeamInfo(): Promise<TeamData | null> {
  if (PROFILE_MOCK) return seedTeamInfo();
  return apiGet<TeamData>("/profile/me/team");
}
