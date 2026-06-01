// Admin config service — API_CONTRACT.md §11. All ADMIN-only.
import { USE_MOCK } from "../lib/env";
import { apiGet } from "../lib/api/client";
import type { PageResponse } from "../lib/api/types";
import { AUDIT_LOGS, PERMISSIONS, POSITIONS, RATING_SCALE, NOTIFICATIONS } from "../mocks/admin";

export function seedAuditLogs() { return USE_MOCK ? AUDIT_LOGS : []; }
export function seedPermissions() { return USE_MOCK ? PERMISSIONS : []; }
export function seedPositions() { return USE_MOCK ? POSITIONS : []; }
export function seedRatingScale() { return USE_MOCK ? RATING_SCALE : []; }
export function seedNotificationRules() { return USE_MOCK ? NOTIFICATIONS : []; }

export async function listAuditLogs(): Promise<typeof AUDIT_LOGS> {
  if (USE_MOCK) return AUDIT_LOGS;
  return (await apiGet<PageResponse<(typeof AUDIT_LOGS)[number]>>("/admin/audit-logs")).items;
}
export async function getPermissions() {
  if (USE_MOCK) return PERMISSIONS;
  return apiGet<typeof PERMISSIONS>("/admin/config/permissions");
}
export async function getPositions() {
  if (USE_MOCK) return POSITIONS;
  return apiGet<typeof POSITIONS>("/admin/config/positions");
}
export async function getRatingScale() {
  if (USE_MOCK) return RATING_SCALE;
  return apiGet<typeof RATING_SCALE>("/admin/config/rating-scale");
}
export async function getNotificationRules() {
  if (USE_MOCK) return NOTIFICATIONS;
  return apiGet<typeof NOTIFICATIONS>("/admin/config/notification-rules");
}
