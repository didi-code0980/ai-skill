// AI service — API_CONTRACT.md §12. Any real failure returns 503; the UI
// degrades to manual flows (AI is augmentation, not a gate).
import { USE_MOCK } from "../lib/env";
import { apiPost } from "../lib/api/client";
import { CHAT, MATCH_RESULTS, GAP_BARS } from "../mocks/ai";

export function seedChat() { return USE_MOCK ? CHAT : []; }
export function seedMatchResults() { return USE_MOCK ? MATCH_RESULTS : []; }
export function seedGapBars() { return USE_MOCK ? GAP_BARS : []; }

export async function resourceMatch(projectId: number): Promise<typeof MATCH_RESULTS> {
  if (USE_MOCK) return MATCH_RESULTS;
  const res = await apiPost<{ results: typeof MATCH_RESULTS }>("/ai/resource-match", { projectId });
  return res.results;
}

export async function gapAnalysis(teamId: number): Promise<typeof GAP_BARS> {
  if (USE_MOCK) return GAP_BARS;
  const res = await apiPost<{ bars: typeof GAP_BARS }>("/ai/gap-analysis", { teamId });
  return res.bars;
}
