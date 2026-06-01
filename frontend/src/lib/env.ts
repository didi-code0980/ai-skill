// Backend toggle. The SPA runs on mock data by default; flip features to the real
// API as their backend lands (see API_CONTRACT.md → migration order).
//
// Global default:
export const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? "true") !== "false";

// Per-feature override so a single feature can go real while the rest stay on mock —
// e.g. set VITE_USE_MOCK_AUTH=false to wire only auth. Falls back to the global flag.
export function useMock(feature?: string): boolean {
  if (feature) {
    const key = `VITE_USE_MOCK_${feature.toUpperCase()}`;
    const v = (import.meta.env as Record<string, string | undefined>)[key];
    if (v != null) return v !== "false";
  }
  return USE_MOCK;
}

// API base. Dev uses the Vite proxy (/api -> http://localhost:8000); override
// with VITE_API_URL for other environments.
export const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api";
