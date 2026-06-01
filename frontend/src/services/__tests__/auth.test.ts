// Auth service mock-path tests (VITE_USE_MOCK defaults to true in vitest).
// localStorage is stubbed since vitest runs in node.
import { describe, it, expect, beforeEach, vi } from "vitest";

const store: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
  });
});

import { login, logout, getProfile, forgotPassword, resetPassword, changePassword } from "../auth";

describe("auth service (mock mode)", () => {
  it("login persists the demo role and reports no forced password change", async () => {
    const res = await login("MANAGER");
    expect(res.role).toBe("MANAGER");
    expect(res.requiresPasswordChange).toBe(false);
    expect(store["sm_loggedIn"]).toBe("true");
    expect(store["sm_role"]).toBe("MANAGER");
  });

  it("getProfile reflects the stored role", async () => {
    await login("ADMIN");
    const profile = await getProfile();
    expect(profile?.role).toBe("ADMIN");
    expect(profile?.status).toBe("ACTIVE");
  });

  it("logout clears auth state", async () => {
    await login("USER");
    await logout();
    expect(store["sm_loggedIn"]).toBeUndefined();
    expect(store["sm_role"]).toBeUndefined();
  });

  it("password flows are no-ops in mock mode (never throw, no network)", async () => {
    await expect(forgotPassword("a@b.com")).resolves.toBeUndefined();
    await expect(resetPassword("tok", "NewPass@123")).resolves.toBeUndefined();
    await expect(changePassword("old", "NewPass@123")).resolves.toBeUndefined();
  });
});
