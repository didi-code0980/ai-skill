// Dashboard service — derives personal overview stats from available endpoints.
// There is no single /api/dashboard/personal; stats are aggregated from
// assignments (pending docs) and goals (active goals).
import { useMock } from "../lib/env";
import { apiGet } from "../lib/api/client";
import { personalDashboardMock } from "../mocks/dashboard";

const DASHBOARD_MOCK = useMock("dashboard");

interface MyUpskillResponse {
  pending: unknown[];
  completed: unknown[];
  summary: { pending: number; overdue: number; completed: number };
}

interface GoalResponse {
  id: number;
  status: string;
}

export interface PersonalStats {
  pendingDocs: number;
  activeGoals: number;
  activeProjects: number;
}

export function seedPersonalDashboard() {
  return personalDashboardMock;
}

export async function getPersonal(): Promise<{ stats: PersonalStats }> {
  if (DASHBOARD_MOCK) {
    return { stats: personalDashboardMock.stats };
  }
  const [assignments, goals] = await Promise.all([
    apiGet<MyUpskillResponse>("/assignments/me"),
    apiGet<GoalResponse[]>("/goals/me"),
  ]);
  const pendingDocs = assignments.summary?.pending ?? 0;
  const activeGoals = goals.filter((g) => g.status === "ACTIVE" || g.status === "PENDING").length;
  const activeProjects = 0; // no projects endpoint yet
  return { stats: { pendingDocs, activeGoals, activeProjects } };
}
