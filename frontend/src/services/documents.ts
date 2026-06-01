// Documents / assignments service — API_CONTRACT.md §8.
import { USE_MOCK } from "../lib/env";
import { apiGet } from "../lib/api/client";
import type { PageResponse } from "../lib/api/types";
import { LIBRARY, MY_ASSIGNMENTS, TEAM_PROGRESS } from "../mocks/documents";

export function seedLibrary() { return USE_MOCK ? LIBRARY : []; }
export function seedMyAssignments() { return USE_MOCK ? MY_ASSIGNMENTS : []; }
export function seedTeamProgress() { return USE_MOCK ? TEAM_PROGRESS : []; }

export async function listDocuments(): Promise<typeof LIBRARY> {
  if (USE_MOCK) return LIBRARY;
  return (await apiGet<PageResponse<(typeof LIBRARY)[number]>>("/documents")).items;
}

export async function listMyAssignments(): Promise<typeof MY_ASSIGNMENTS> {
  if (USE_MOCK) return MY_ASSIGNMENTS;
  return (await apiGet<PageResponse<(typeof MY_ASSIGNMENTS)[number]>>("/assignments?me=true")).items;
}

export async function getTeamProgress(teamId?: number) {
  if (USE_MOCK) return { members: TEAM_PROGRESS };
  const qs = teamId != null ? `?teamId=${teamId}` : "";
  return apiGet<{ members: typeof TEAM_PROGRESS }>(`/documents/team-progress${qs}`);
}
