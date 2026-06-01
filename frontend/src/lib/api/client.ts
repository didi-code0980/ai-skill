// Single fetch wrapper (plan.md: native fetch, no axios). Injects the Bearer
// token and handles 401 -> refresh -> retry-once. While VITE_USE_MOCK=true the
// service layer short-circuits to mock data and never calls this, so it is a
// ready-to-use stub for real wiring.
import { API_BASE_URL } from "../env";
import type { ApiResponse } from "./types";

const ACCESS_KEY = "sm_accessToken";
const REFRESH_KEY = "sm_refreshToken";
const LOGGED_IN_KEY = "sm_loggedIn";
const ROLE_KEY = "sm_role";

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}
export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}
export function setTokens(accessToken: string, refreshToken?: string): void {
  localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}
export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  // Also reset the application auth state so route guards don't
  // immediately bounce the user back to /dashboard after a 401 redirect.
  localStorage.removeItem(LOGGED_IN_KEY);
  localStorage.removeItem(ROLE_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public errorCode?: string) {
    super(message);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const json = (await res.json()) as ApiResponse<{ accessToken: string }>;
    if (!json?.success || !json.data?.accessToken) return false;
    setTokens(json.data.accessToken);
    return true;
  } catch {
    return false;
  }
}

async function request<T>(method: Method, path: string, body?: unknown, retry = false): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !retry) {
    if (await tryRefresh()) return request<T>(method, path, body, true);
    clearTokens();
    if (typeof window !== "undefined") {
      // Use replace() so the broken/expired page doesn't remain in history.
      window.location.replace("/login");
    }
    throw new ApiError(401, "Unauthorized");
  }

  let json: ApiResponse<T> | undefined;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    json = undefined;
  }
  if (!res.ok || json?.success === false) {
    throw new ApiError(res.status, json?.message ?? res.statusText, (json as { errorCode?: string })?.errorCode);
  }
  return (json as ApiResponse<T>).data;
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiPost = <T>(path: string, body?: unknown) => request<T>("POST", path, body);
export const apiPut = <T>(path: string, body?: unknown) => request<T>("PUT", path, body);
export const apiPatch = <T>(path: string, body?: unknown) => request<T>("PATCH", path, body);
export const apiDelete = <T>(path: string) => request<T>("DELETE", path);

/**
 * Multipart/form-data upload using XMLHttpRequest so we get real upload
 * progress events (fetch does not expose upload progress).
 * Handles 401 by clearing tokens and redirecting to /login (no retry —
 * file uploads are user-initiated and can just be retried after re-login).
 */
export function apiPostMultipart<T>(
  path: string,
  fields: Record<string, Blob | string>,
  onProgress?: (pct: number) => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const token = getAccessToken();

    xhr.open("POST", `${API_BASE_URL}${path}`);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
    }

    xhr.onload = () => {
      if (xhr.status === 401) {
        clearTokens();
        if (typeof window !== "undefined") window.location.replace("/login");
        reject(new ApiError(401, "Unauthorized"));
        return;
      }
      let json: ApiResponse<T> | undefined;
      try { json = JSON.parse(xhr.responseText) as ApiResponse<T>; } catch { json = undefined; }
      if (xhr.status >= 400 || json?.success === false) {
        reject(new ApiError(xhr.status, json?.message ?? xhr.statusText));
        return;
      }
      resolve((json as ApiResponse<T>).data);
    };

    xhr.onerror = () => reject(new ApiError(0, "Network error"));
    xhr.ontimeout = () => reject(new ApiError(0, "Request timed out"));

    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    xhr.send(fd);
  });
}
