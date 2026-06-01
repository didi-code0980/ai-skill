// Users service — API_CONTRACT.md §2.
import { USE_MOCK } from "../lib/env";
import { apiGet, apiPost, apiPatch } from "../lib/api/client";
import type { PageResponse } from "../lib/api/types";
import { USERS, type User } from "../mocks/users";

export type { User } from "../mocks/users";

export function seedUsers(): User[] { return USE_MOCK ? USERS : []; }

export async function listUsers(params?: { keyword?: string; status?: string; teamId?: number; page?: number; size?: number }): Promise<PageResponse<User>> {
  if (USE_MOCK) {
    let items = [...USERS];
    if (params?.keyword) {
      const q = params.keyword.toLowerCase();
      items = items.filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    }
    if (params?.status && params.status !== "ALL") {
      items = items.filter((u) => u.status === params.status);
    }
    const page = params?.page ?? 1;
    const size = params?.size ?? 20;
    const total = items.length;
    const start = (page - 1) * size;
    const paginated = items.slice(start, start + size);
    return {
      items: paginated,
      page,
      size,
      totalElements: total,
      totalPages: Math.ceil(total / size),
    };
  }
  const search = new URLSearchParams();
  if (params?.keyword) search.set("keyword", params.keyword);
  if (params?.status && params.status !== "ALL") search.set("status", params.status);
  if (params?.teamId) search.set("teamId", String(params.teamId));
  search.set("page", String(params?.page ?? 1));
  search.set("size", String(params?.size ?? 20));
  return apiGet<PageResponse<User>>(`/users?${search.toString()}`);
}

export async function getUser(id: number): Promise<User> {
  if (USE_MOCK) return USERS.find((u) => u.id === id) ?? USERS[0];
  return apiGet<User>(`/users/${id}`);
}

export interface CreateUserRequest {
  email: string;
  role: string;
  fullName?: string;
  careerId?: number;
  departmentId?: number;
  teamId?: number;
  positionIds?: number[];
}

export async function createUser(body: CreateUserRequest): Promise<User> {
  if (USE_MOCK) {
    const nextId = Math.max(...USERS.map((u) => u.id)) + 1;
    const newUser: User = {
      id: nextId,
      code: `USR-00${nextId}`,
      fullName: body.fullName ?? body.email.split("@")[0],
      email: body.email,
      role: body.role,
      status: "ACTIVE",
      avatarUrl: null,
      position: null,
      team: null,
      joinedAt: new Date().toISOString().slice(0, 10),
      lastLoginAt: null,
    };
    USERS.unshift(newUser);
    return newUser;
  }
  return apiPost<User>("/users", body);
}

export async function setUserStatus(id: number, action: "LOCK" | "UNLOCK" | "DELETE"): Promise<User> {
  if (USE_MOCK) {
    const user = USERS.find((u) => u.id === id);
    if (!user) throw new Error("User not found");
    if (action === "LOCK") user.status = "LOCKED";
    else if (action === "UNLOCK") user.status = "ACTIVE";
    else if (action === "DELETE") user.status = "DELETED";
    return { ...user };
  }
  return apiPatch<User>(`/admin/users/${id}/status`, { action });
}
