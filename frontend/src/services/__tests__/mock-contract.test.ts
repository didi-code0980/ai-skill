// Locks the mock-path contract of the service layer (the mock <-> real swap seam).
// With VITE_USE_MOCK unset, env.ts defaults USE_MOCK=true, so every seed* function
// must return the demo data the components render. If a future change drops or
// reshapes a mock, these fail loudly.
import { describe, it, expect } from "vitest";

import { seedUsers } from "../users";
import { seedProjects } from "../projects";
import { seedTeams, seedAllUsers, seedChangeLogs } from "../teams";
import { seedTaxonomy, seedAssessments, seedAssessmentHistory } from "../skills";
import { seedLibrary, seedMyAssignments, seedTeamProgress } from "../documents";
import { seedPersonalDashboard } from "../dashboard";
import { seedMembers, seedSkills, seedScores } from "../matrix";
import { seedSkillLevels, seedRecentActivity } from "../profile";
import { seedAuditLogs, seedPermissions, seedPositions, seedRatingScale, seedNotificationRules } from "../admin";
import { seedChat, seedMatchResults, seedGapBars } from "../ai";
import { seedProjectsPicker, seedTeamsPicker, seedEmployees } from "../jd";
import { seedUnreadCount } from "../notifications";

describe("service layer — mock seeds (VITE_USE_MOCK=true)", () => {
  it("users: 6 accounts, stable codes + status enum", () => {
    const users = seedUsers();
    expect(users).toHaveLength(6);
    expect(users[0]).toMatchObject({ id: 1, code: "USR-001", role: "ADMIN", status: "ACTIVE" });
    // LOCKED is the chosen enum (mock + HLD), not plan.md's DEACTIVE.
    expect(users.some((u) => u.status === "LOCKED")).toBe(true);
  });

  it("projects: 3 projects with requirements + allocations", () => {
    const projects = seedProjects();
    expect(projects).toHaveLength(3);
    expect(projects[0]).toMatchObject({ id: "PRJ-001", status: "ACTIVE" });
    expect(Array.isArray(projects[0].required)).toBe(true);
    expect(Array.isArray(projects[0].allocations)).toBe(true);
  });

  it("teams: 3 teams, 6 directory users, change logs keyed by user", () => {
    expect(seedTeams()).toHaveLength(3);
    expect(seedAllUsers()).toHaveLength(6);
    expect(Object.keys(seedChangeLogs())).toContain("USR-001");
  });

  it("skills: 2 careers, seeded assessments + history", () => {
    const taxonomy = seedTaxonomy();
    expect(taxonomy).toHaveLength(2);
    expect(taxonomy[0].departments[0].skillsets[0].levels).toHaveLength(5);
    expect(Object.keys(seedAssessments()).length).toBeGreaterThan(0);
    expect(seedAssessmentHistory().length).toBeGreaterThan(0);
  });

  it("documents: library, my assignments, team progress", () => {
    expect(seedLibrary()).toHaveLength(4);
    expect(seedMyAssignments()).toHaveLength(3);
    expect(seedTeamProgress()).toHaveLength(4);
  });

  it("dashboard: composite bundle has every panel", () => {
    const d = seedPersonalDashboard();
    expect(d).toHaveProperty("radarData");
    expect(d).toHaveProperty("trendData");
    expect(d).toHaveProperty("strengths");
    expect(d).toHaveProperty("focusAreas");
    expect(d).toHaveProperty("pendingDocs");
    expect(d).toHaveProperty("recentAssessments");
  });

  it("matrix: 5 members, 7 skills, scores per member", () => {
    expect(seedMembers()).toHaveLength(5);
    expect(seedSkills()).toHaveLength(7);
    expect(Object.keys(seedScores())).toHaveLength(5);
  });

  it("profile: skill levels + activity", () => {
    expect(seedSkillLevels()).toHaveLength(6);
    expect(seedRecentActivity()).toHaveLength(6);
  });

  it("admin config: audit, permissions, positions, rating, rules", () => {
    expect(seedAuditLogs().length).toBeGreaterThan(0);
    expect(seedPermissions().length).toBeGreaterThan(0);
    expect(seedPositions()).toHaveLength(5);
    expect(seedRatingScale()).toHaveLength(5);
    expect(seedNotificationRules().length).toBeGreaterThan(0);
  });

  it("ai: chat transcript, match results, gap bars", () => {
    expect(seedChat().length).toBeGreaterThan(0);
    expect(seedMatchResults()).toHaveLength(4);
    expect(seedGapBars()).toHaveLength(4);
  });

  it("jd analyzer: pickers + employees", () => {
    expect(seedProjectsPicker().length).toBeGreaterThan(0);
    expect(seedTeamsPicker().length).toBeGreaterThan(0);
    expect(seedEmployees()).toHaveLength(6);
  });

  it("notifications: unread badge count", () => {
    expect(seedUnreadCount()).toBe(3);
  });
});
