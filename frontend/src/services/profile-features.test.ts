// Tests for AUT-07 · AUT-08 · AUT-09 · AUT-10 profile sub-features.
// Field names verified against GET /openapi.json schemas.
// Run in mock mode (VITE_USE_MOCK=true by default in vitest).
import { describe, it, expect } from "vitest";
import { USE_MOCK } from "../lib/env";

describe("profile features — AUT-07-10 (mock path)", () => {
  it("runs in mock mode", () => {
    expect(USE_MOCK).toBe(true);
  });

  // ─── AUT-07 avatar seed ───────────────────────────────────────────────────
  it("avatar seed returns null (no default avatar)", async () => {
    const { seedAvatarUrl } = await import("../mocks/profile");
    expect(seedAvatarUrl()).toBeNull();
  });

  // ─── AUT-08 settings ─────────────────────────────────────────────────────
  it("getProfileSettings returns emailNotifications boolean and language enum", async () => {
    const { getProfileSettings } = await import("./profile");
    const s = await getProfileSettings();
    // Field is "emailNotifications" (matches UpdateSettingsRequest schema)
    expect(typeof s.emailNotifications).toBe("boolean");
    expect(["en", "vi"]).toContain(s.language);
  });

  it("updateProfileSettings resolves without error in mock mode", async () => {
    const { updateProfileSettings } = await import("./profile");
    await expect(
      updateProfileSettings({ emailNotifications: false, language: "vi" })
    ).resolves.toBeUndefined();
  });

  it("settings seed uses emailNotifications field name", async () => {
    const { seedProfileSettings } = await import("../mocks/profile");
    const s = seedProfileSettings();
    // Must use "emailNotifications", NOT "notificationEmail"
    expect(s).toHaveProperty("emailNotifications");
    expect(s).not.toHaveProperty("notificationEmail");
    expect(s.emailNotifications).toBe(true);
    expect(s.language).toBe("en");
  });

  // ─── AUT-09 assessment history ────────────────────────────────────────────
  it("getAssessmentHistory returns PageResponse shape (items/totalElements/size)", async () => {
    const { getAssessmentHistory } = await import("./profile");
    const result = await getAssessmentHistory(1);
    // PageResponse<AssessmentHistoryResponse>
    expect(result).toHaveProperty("items");
    expect(result).toHaveProperty("totalElements");
    expect(result).toHaveProperty("size");
    expect(result).toHaveProperty("page");
    expect(Array.isArray(result.items)).toBe(true);
  });

  it("assessment history items use 'skill' and 'department' field names", async () => {
    const { getAssessmentHistory } = await import("./profile");
    const { items } = await getAssessmentHistory(1);
    expect(items.length).toBeGreaterThan(0);
    const item = items[0];
    // API field is "skill" not "skillName"
    expect(item).toHaveProperty("skill");
    expect(item).not.toHaveProperty("skillName");
    // API field is "department" not "departmentName"
    expect(item).toHaveProperty("department");
    expect(item).not.toHaveProperty("departmentName");
    // Standard fields
    expect(typeof item.id).toBe("number");
    expect(typeof item.skillsetId).toBe("number");
    expect(typeof item.selfScore).toBe("number");
  });

  it("assessment history seed length matches mock data", async () => {
    const { seedAssessmentHistory } = await import("../mocks/profile");
    expect(seedAssessmentHistory().length).toBeGreaterThan(0);
  });

  it("pagination: page 1 returns page=1 in response", async () => {
    const { getAssessmentHistory } = await import("./profile");
    const result = await getAssessmentHistory(1);
    expect(result.page).toBe(1);
    expect(result.size).toBe(20);
  });

  // ─── AUT-10 team info ─────────────────────────────────────────────────────
  it("getTeamInfo returns MyTeamResponse shape { team, members }", async () => {
    const { getTeamInfo } = await import("./profile");
    const data = await getTeamInfo();
    if (data === null) return;
    // MyTeamResponse has "team" and "members" (not "teammates")
    expect(data).toHaveProperty("team");
    expect(data).toHaveProperty("members");
    expect(Array.isArray(data.members)).toBe(true);
  });

  it("team summary uses 'name' (not 'teamName')", async () => {
    const { getTeamInfo } = await import("./profile");
    const data = await getTeamInfo();
    if (!data?.team) return;
    expect(data.team).toHaveProperty("name");
    expect(data.team).not.toHaveProperty("teamName");
    expect(data.team).toHaveProperty("managerName");
  });

  it("teammate objects use 'name' not 'fullName', 'id' not 'userId'", async () => {
    const { getTeamInfo } = await import("./profile");
    const data = await getTeamInfo();
    if (!data || data.members.length === 0) return;
    const mate = data.members[0];
    expect(mate).toHaveProperty("id");       // not "userId"
    expect(mate).not.toHaveProperty("userId");
    expect(mate).toHaveProperty("name");     // not "fullName"
    expect(mate).not.toHaveProperty("fullName");
    expect(mate).toHaveProperty("initials");
    expect(mate).toHaveProperty("topSkills");
  });

  it("topSkills items use 'skill' and 'score' (not 'skillName'/'selfScore')", async () => {
    const { getTeamInfo } = await import("./profile");
    const data = await getTeamInfo();
    if (!data || data.members.length === 0) return;
    const skills = data.members[0].topSkills;
    if (skills.length === 0) return;
    expect(skills[0]).toHaveProperty("skill");  // not "skillName"
    expect(skills[0]).not.toHaveProperty("skillName");
    expect(skills[0]).toHaveProperty("score");   // not "selfScore"
    expect(skills[0]).not.toHaveProperty("selfScore");
  });

  it("teammate objects do NOT expose email or phone (privacy)", async () => {
    const { getTeamInfo } = await import("./profile");
    const data = await getTeamInfo();
    if (!data || data.members.length === 0) return;
    const mate = data.members[0] as Record<string, unknown>;
    expect(mate.email).toBeUndefined();
    expect(mate.phone).toBeUndefined();
  });

  it("team info seed returns expected MyTeamResponse shape", async () => {
    const { seedTeamInfo } = await import("../mocks/profile");
    const data = seedTeamInfo();
    expect(data).not.toBeNull();
    expect(data!.team).not.toBeNull();
    expect(data!.members.length).toBeGreaterThan(0);
  });
});
