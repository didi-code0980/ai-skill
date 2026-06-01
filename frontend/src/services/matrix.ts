// Team matrix service — API_CONTRACT.md §5 GET /api/dashboard/team-matrix.
import { USE_MOCK } from "../lib/env";
import { apiGet } from "../lib/api/client";
import { MEMBERS, SKILLS, SCORES, teamMatrixMock } from "../mocks/matrix";

export function seedMembers() { return USE_MOCK ? MEMBERS : []; }
export function seedSkills() { return USE_MOCK ? SKILLS : []; }
export function seedScores() { return USE_MOCK ? SCORES : {}; }

export async function getTeamMatrix(teamId?: number): Promise<typeof teamMatrixMock> {
  if (USE_MOCK) return teamMatrixMock;
  const qs = teamId != null ? `?teamId=${teamId}` : "";
  return apiGet<typeof teamMatrixMock>(`/dashboard/team-matrix${qs}`);
}
