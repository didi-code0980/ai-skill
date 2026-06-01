// Projects service — API_CONTRACT.md §7.
import { USE_MOCK } from "../lib/env";
import { apiGet } from "../lib/api/client";
import type { PageResponse } from "../lib/api/types";
import { INITIAL_PROJECTS, type Project } from "../mocks/projects";

export type { Project, Requirement, Allocation } from "../mocks/projects";

export function seedProjects(): Project[] { return USE_MOCK ? INITIAL_PROJECTS : []; }

export async function listProjects(): Promise<Project[]> {
  if (USE_MOCK) return INITIAL_PROJECTS;
  return (await apiGet<PageResponse<Project>>("/projects")).items;
}

export async function getProject(id: number): Promise<Project> {
  if (USE_MOCK) return INITIAL_PROJECTS[0];
  return apiGet<Project>(`/projects/${id}`);
}
