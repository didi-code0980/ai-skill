// Locks the mock-path contract of the swappable service layer. With
// VITE_USE_MOCK unset, USE_MOCK defaults true, so every seed*() must return the
// demo data that the components render. This is the safety net for the
// mock <-> real swap described in API_CONTRACT.md.
import { describe, it, expect } from "vitest";
import { seedUsers } from "./users";
import { seedProjects } from "./projects";
import { seedTaxonomy, seedAssessments } from "./skills";
import { seedTeams, seedAllUsers } from "./teams";
import { seedLibrary, seedMyAssignments } from "./documents";
import { seedSkillLevels } from "./profile";
import { seedAuditLogs, seedRatingScale } from "./admin";
import { seedMatchResults, seedGapBars } from "./ai";
import { seedEmployees } from "./jd";
import { seedUnreadCount } from "./notifications";
import { USE_MOCK } from "../lib/env";

describe("service layer — mock path", () => {
  it("defaults to mock mode in tests", () => {
    expect(USE_MOCK).toBe(true);
  });

  it("users seed matches the demo accounts and enum", () => {
    const users = seedUsers();
    expect(users).toHaveLength(6);
    expect(users[0]).toMatchObject({ id: 1, code: "USR-001", role: "ADMIN", status: "ACTIVE" });
    expect(users.map((u) => u.status)).toContain("LOCKED"); // kept per mock+HLD
  });

  it("projects seed carries the status enum + nested requirements", () => {
    const projects = seedProjects();
    expect(projects).toHaveLength(3);
    expect(projects[0].status).toBe("ACTIVE");
    expect(projects[0].required[0]).toHaveProperty("skill");
  });

  it("taxonomy seed is careers -> departments -> skillsets with 5 levels", () => {
    const taxonomy = seedTaxonomy();
    expect(taxonomy[0].departments[0].skillsets[0].levels).toHaveLength(5);
    expect(Object.keys(seedAssessments()).length).toBeGreaterThan(0);
  });

  it("teams seed has a manager + members", () => {
    const teams = seedTeams();
    expect(teams[0].members.some((m) => m.teamRole === "Manager")).toBe(true);
    expect(seedAllUsers()).toHaveLength(6);
  });

  it("documents seeds expose library + assignments", () => {
    expect(seedLibrary()[0]).toHaveProperty("skillsets");
    expect(seedMyAssignments().length).toBeGreaterThan(0);
  });

  it("profile / admin / ai / jd / notifications seeds resolve", () => {
    expect(seedSkillLevels().length).toBe(6);
    expect(seedAuditLogs().length).toBeGreaterThan(0);
    expect(seedRatingScale()).toHaveLength(5);
    expect(seedMatchResults()[0]).toHaveProperty("match");
    expect(seedGapBars()[0]).toHaveProperty("severity");
    expect(seedEmployees().length).toBe(6);
    expect(seedUnreadCount()).toBe(3);
  });

  it("profile AUT-08 settings seed uses emailNotifications (not notificationEmail)", async () => {
    const { seedProfileSettings } = await import("../mocks/profile");
    const s = seedProfileSettings();
    // Field name matches UpdateSettingsRequest: "emailNotifications"
    expect(s).toHaveProperty("emailNotifications");
    expect(typeof s.emailNotifications).toBe("boolean");
    expect(["en", "vi"]).toContain(s.language);
  });

  it("profile AUT-09 assessment history seed uses 'skill' and 'department' field names", async () => {
    const { seedAssessmentHistory } = await import("../mocks/profile");
    const items = seedAssessmentHistory();
    expect(items.length).toBeGreaterThan(0);
    // API fields: "skill" (not "skillName"), "department" (not "departmentName")
    expect(items[0]).toHaveProperty("skill");
    expect(items[0]).toHaveProperty("department");
    expect(items[0]).toHaveProperty("selfScore");
    expect(items[0]).toHaveProperty("assessedAt");
  });

  it("profile AUT-10 team info seed uses MyTeamResponse shape { team, members }", async () => {
    const { seedTeamInfo } = await import("../mocks/profile");
    const data = seedTeamInfo();
    expect(data).not.toBeNull();
    // Shape: { team: MyTeamSummary, members: TeammateResponse[] }
    expect(data!).toHaveProperty("team");
    expect(data!).toHaveProperty("members");
    expect(data!.members.length).toBeGreaterThan(0);
    // TeammateResponse: { id, code, name, initials, position, topSkills }
    const mate = data!.members[0] as Record<string, unknown>;
    expect(mate.id).toBeDefined();        // "id" not "userId"
    expect(mate.name).toBeDefined();      // "name" not "fullName"
    expect(mate.initials).toBeDefined();
    expect(mate.email).toBeUndefined();   // privacy
    expect(mate.phone).toBeUndefined();   // privacy
    // TopSkillResponse: { skill, score } (not skillName/selfScore)
    const skills = data!.members[0].topSkills;
    expect(skills.length).toBeGreaterThan(0);
    expect(skills[0]).toHaveProperty("skill");
    expect(skills[0]).toHaveProperty("score");
  });
});
