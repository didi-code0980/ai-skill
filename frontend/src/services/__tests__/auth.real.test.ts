// Real-mode auth service tests: force VITE_USE_MOCK_AUTH=false and assert each function
// calls the correct API endpoint with the contract body. The fetch wrapper is mocked
// (no network). Complements auth.test.ts (mock mode).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const apiPost = vi.fn();
const apiGet = vi.fn();
const setTokens = vi.fn();
const clearTokens = vi.fn();

vi.mock("../../lib/api/client", () => ({
  apiPost: (...a: unknown[]) => apiPost(...a),
  apiGet: (...a: unknown[]) => apiGet(...a),
  getRefreshToken: () => "stored-refresh",
  setTokens: (...a: unknown[]) => setTokens(...a),
  clearTokens: (...a: unknown[]) => clearTokens(...a),
  ApiError: class ApiError extends Error { status = 0; },
}));

const store: Record<string, string> = {};

beforeEach(() => {
  vi.resetModules();
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
  });
  vi.stubEnv("VITE_USE_MOCK_AUTH", "false");
  apiPost.mockReset(); apiGet.mockReset(); setTokens.mockReset(); clearTokens.mockReset();
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("auth service (real mode → hits the API)", () => {
  it("login posts credentials, stores tokens, persists role", async () => {
    apiPost.mockResolvedValue({ accessToken: "at", refreshToken: "rt", tokenType: "bearer", requiresPasswordChange: true, user: { role: "ADMIN" } });
    const { login } = await import("../auth");
    const res = await login("USER", "admin@x.com", "pw");
    expect(apiPost).toHaveBeenCalledWith("/auth/login", { email: "admin@x.com", password: "pw" });
    expect(setTokens).toHaveBeenCalledWith("at", "rt");
    expect(res).toMatchObject({ role: "ADMIN", requiresPasswordChange: true });
    expect(store["sm_role"]).toBe("ADMIN");
  });

  it("getProfile GETs /users/me", async () => {
    apiGet.mockResolvedValue({ id: 1, role: "USER" });
    const { getProfile } = await import("../auth");
    await getProfile();
    expect(apiGet).toHaveBeenCalledWith("/users/me");
  });

  it("forgot/reset/change post to the contract endpoints", async () => {
    apiPost.mockResolvedValue({});
    const { forgotPassword, resetPassword, changePassword } = await import("../auth");
    await forgotPassword("a@b.com");
    await resetPassword("tok", "NewPass@123");
    await changePassword("old", "NewPass@123");
    expect(apiPost).toHaveBeenCalledWith("/auth/forgot-password", { email: "a@b.com" });
    expect(apiPost).toHaveBeenCalledWith("/auth/reset-password", { token: "tok", newPassword: "NewPass@123" });
    expect(apiPost).toHaveBeenCalledWith("/auth/change-password", { currentPassword: "old", newPassword: "NewPass@123" });
  });

  it("logout revokes the refresh token then clears local state", async () => {
    apiPost.mockResolvedValue({});
    const { logout } = await import("../auth");
    await logout();
    expect(apiPost).toHaveBeenCalledWith("/auth/logout", { refreshToken: "stored-refresh" });
    expect(clearTokens).toHaveBeenCalled();
  });
});
