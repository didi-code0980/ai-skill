// Auth service — API_CONTRACT.md §1. Mock path keeps the existing localStorage
// demo flow (app/auth.ts); real path calls the FastAPI endpoints + stores tokens.
// The fetch wrapper (lib/api/client.ts) handles the silent 401 -> refresh -> retry.
import { useMock } from "../lib/env";
import { apiGet, apiPost, apiDelete, getRefreshToken, setTokens, clearTokens } from "../lib/api/client";
import { setAuth, clearAuth, getAuth, type Role } from "../app/auth";

// Auth flips independently of other features: VITE_USE_MOCK_AUTH=false → real API.
const AUTH_MOCK = useMock("auth");

export interface AuthUser {
  id: number;
  code: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
  avatarUrl: string | null;
  phone: string | null;
  positionId: number | null;
  mustChangePassword: boolean;
  language: string;
  emailNotifications: boolean;
  joinedAt: string | null;
}

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  requiresPasswordChange: boolean;
  user: AuthUser;
}

export interface LoginResult {
  role: Role;
  requiresPasswordChange: boolean;
  user: AuthUser | null;
}

export interface SessionResponse {
  id: number;
  device: string;
  ipAddress: string;
  lastActiveAt: string;
  current: boolean;
}

/**
 * Log in. In mock mode the Login page's demo role picker drives `role`; in real mode
 * `email`/`password` are sent to the API and the returned user/role wins.
 */
export async function login(role: Role, email?: string, password?: string): Promise<LoginResult> {
  if (AUTH_MOCK) {
    setAuth(role);
    return { role, requiresPasswordChange: false, user: null };
  }
  const data = await apiPost<LoginResponse>("/auth/login", { email, password });
  setTokens(data.accessToken, data.refreshToken);
  setAuth(data.user.role);
  return { role: data.user.role, requiresPasswordChange: data.requiresPasswordChange, user: data.user };
}

export async function logout(): Promise<void> {
  if (!AUTH_MOCK) {
    try {
      await apiPost("/auth/logout", { refreshToken: getRefreshToken() });
    } catch {
      /* non-critical — clear local state regardless */
    }
  }
  clearTokens();
  clearAuth();
}

// TTL result cache for GET /users/me — absorbs React mount/remount cycles and
// multiple components (Layout + Profile) requesting the same identity.
const PROFILE_TTL_MS = 1000;
let cachedProfile: AuthUser | null = null;
let cachedAt = 0;
let profilePromise: Promise<AuthUser | null> | null = null;

function isCacheFresh() {
  return cachedAt > 0 && Date.now() - cachedAt < PROFILE_TTL_MS;
}

/** Current user's profile (GET /api/users/me). Mock synthesises from the stored role. */
export async function getProfile(): Promise<AuthUser | null> {
  if (AUTH_MOCK) {
    const { role } = getAuth();
    return {
      id: 1, code: "USR-001", email: "demo@skillmatrix.local", fullName: "Minh Tuấn Lê",
      role, status: "ACTIVE", avatarUrl: null, phone: "+84 98 765 4321",
      positionId: 1,
      mustChangePassword: false, language: "vi", emailNotifications: true,
      joinedAt: "2024-03-01",
    };
  }
  if (isCacheFresh()) return cachedProfile;
  if (profilePromise) return profilePromise;
  profilePromise = apiGet<AuthUser>("/users/me").then((p) => {
    cachedProfile = p;
    cachedAt = Date.now();
    return p;
  }).finally(() => { profilePromise = null; });
  return profilePromise;
}

/** Invalidate the profile cache so the next getProfile() hits the network. */
export function invalidateProfile(): void {
  cachedAt = 0;
  cachedProfile = null;
}

export async function forgotPassword(email: string): Promise<void> {
  if (AUTH_MOCK) return;
  await apiPost("/auth/forgot-password", { email });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  if (AUTH_MOCK) return;
  await apiPost("/auth/reset-password", { token, newPassword });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  if (AUTH_MOCK) return;
  await apiPost("/auth/change-password", { currentPassword, newPassword });
}

export async function getSessions(): Promise<SessionResponse[]> {
  if (AUTH_MOCK) return [
    { id: 1, device: "Chrome on macOS", ipAddress: "192.168.1.4", lastActiveAt: new Date().toISOString(), current: true },
    { id: 2, device: "Mobile App — iOS", ipAddress: "192.168.1.8", lastActiveAt: "2026-05-26T18:40:00Z", current: false },
  ];
  return apiGet<SessionResponse[]>("/auth/sessions");
}

export async function revokeSession(id: number): Promise<void> {
  if (AUTH_MOCK) return;
  await apiDelete(`/auth/sessions/${id}`);
}
