// Notifications service — API_CONTRACT.md §10. Drives the header bell badge.
import { USE_MOCK } from "../lib/env";
import { apiGet } from "../lib/api/client";

const UNREAD_COUNT = 3; // mock: Layout.tsx notifCount

export function seedUnreadCount() { return USE_MOCK ? UNREAD_COUNT : 0; }

export async function getUnreadCount(): Promise<number> {
  if (USE_MOCK) return UNREAD_COUNT;
  const res = await apiGet<{ count: number }>("/notifications/unread-count");
  return res.count;
}
