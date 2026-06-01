// Skills/taxonomy + assessment service — API_CONTRACT.md §3, §4.
import { useMock } from "../lib/env";
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "../lib/api/client";
import {
  INITIAL_TAXONOMY, INITIAL_ASSESSMENTS, ASSESSMENT_HISTORY,
  type MockCareer, type MockAssessmentHistory,
} from "../mocks/skills";

const SKILLS_MOCK = useMock("skills");

/* ───────── Backend response types (snake_case on wire) ───────── */

export interface CareerResponse {
  id: number;
  code: string;
  name: string;
  description: string | null;
  status: string;
  departments: DepartmentResponse[];
}

export interface DepartmentResponse {
  id: number;
  code: string;
  name: string;
  description: string | null;
  career_id: number;
  status: string;
  skillsets: SkillsetResponse[];
}

export interface SkillsetResponse {
  id: number;
  code: string;
  name: string;
  description: string | null;
  department_id: number;
  level_descriptions: string[]; // exactly 5
  status: string;
}

export interface AssessmentResponse {
  id: number;
  user_id: number;
  skillset_id: number;
  skill: string;
  self_score: number | null;
  manager_score: number | null;
  score: number | null;
  score_source: string | null;
  self_note: string | null;
  manager_note: string | null;
  level_description: string | null;
  assessed_by: number | null;
  assessed_at: string | null;
}

export interface AssessmentHistoryEntry {
  id: number;
  field: "SELF" | "MANAGER";
  old_value: number | null;
  new_value: number;
  changed_by: number;
  changed_by_name: string | null;
  changed_at: string | null;
}

/* ───────── UI types (camelCase, what components consume) ───────── */

export type Skillset = { id: number; code: string; name: string; levels: string[] };
export type Department = { id: number; code: string; name: string; skillsets: Skillset[] };
export type Career = { code: string; name: string; departments: Department[] };

export type AssessmentMap = Record<string, { self: number; manager: number }>;

/* ───────── Mock adapters ───────── */

function adaptMockTaxonomy(): Career[] {
  let deptIdCounter = 1;
  return INITIAL_TAXONOMY.map(c => ({
    code: c.id,
    name: c.name,
    departments: c.departments.map(d => ({
      id: deptIdCounter++,
      code: d.id,
      name: d.name,
      skillsets: d.skillsets.map((s, idx) => ({
        id: idx + 1, // stable numeric id for mock
        code: s.id,
        name: s.name,
        levels: s.levels,
      })),
    })),
  }));
}

function adaptMockAssessments(): AssessmentMap {
  return INITIAL_ASSESSMENTS;
}

function adaptMockHistory(): AssessmentHistoryEntry[] {
  return ASSESSMENT_HISTORY.map((h, i) => ({
    id: i + 1,
    field: (h.type === "REVIEW" ? "MANAGER" : "SELF") as "SELF" | "MANAGER",
    old_value: h.old ?? null,
    new_value: h.new,
    changed_by: 1,
    changed_by_name: h.actor,
    changed_at: h.date ? `${h.date}T00:00:00Z` : null,
  }));
}

/* ───────── Seed functions (backward compat) ───────── */

export function seedTaxonomy(): Career[] {
  return SKILLS_MOCK ? adaptMockTaxonomy() : [];
}

export function seedAssessments(): AssessmentMap {
  return SKILLS_MOCK ? adaptMockAssessments() : {};
}

export function seedAssessmentHistory(): AssessmentHistoryEntry[] {
  return SKILLS_MOCK ? adaptMockHistory() : [];
}

/* ───────── API helpers ───────── */

function mapCareer(r: CareerResponse): Career {
  return {
    code: r.code,
    name: r.name,
    departments: r.departments.map(mapDepartment),
  };
}

function mapDepartment(d: DepartmentResponse): Department {
  return {
    id: d.id,
    code: d.code,
    name: d.name,
    skillsets: d.skillsets.map(mapSkillset),
  };
}

function mapSkillset(s: SkillsetResponse): Skillset {
  return {
    id: s.id,
    code: s.code,
    name: s.name,
    levels: s.level_descriptions,
  };
}

/* ───────── API functions ───────── */

export async function getTaxonomy(): Promise<Career[]> {
  if (SKILLS_MOCK) return adaptMockTaxonomy();
  const data = await apiGet<CareerResponse[]>("/skills/taxonomy");
  return data.map(mapCareer);
}

export async function createSkillset(body: {
  name: string;
  departmentId: number;
  levelDescriptions: string[];
  description?: string;
}): Promise<SkillsetResponse> {
  if (SKILLS_MOCK) {
    // Return a synthetic response so the UI can continue in mock mode
    return {
      id: Date.now(),
      code: `S${Date.now()}`,
      name: body.name,
      description: body.description ?? null,
      department_id: body.departmentId,
      level_descriptions: body.levelDescriptions,
      status: "ACTIVE",
    };
  }
  return apiPost<SkillsetResponse>("/skills/skillsets", body);
}

export async function updateSkillset(
  id: number,
  body: Partial<{ name: string; levelDescriptions: string[]; description: string }>,
): Promise<SkillsetResponse> {
  if (SKILLS_MOCK) {
    return {
      id,
      code: `S${id}`,
      name: body.name ?? "",
      description: body.description ?? null,
      department_id: 1,
      level_descriptions: body.levelDescriptions ?? ["", "", "", "", ""],
      status: "ACTIVE",
    };
  }
  return apiPatch<SkillsetResponse>(`/skills/skillsets/${id}`, body);
}

export async function deleteSkillset(id: number): Promise<void> {
  if (SKILLS_MOCK) return;
  await apiDelete(`/skills/skillsets/${id}`);
}

export async function getMyAssessments(): Promise<AssessmentResponse[]> {
  if (SKILLS_MOCK) {
    return Object.entries(INITIAL_ASSESSMENTS).map(([skill, scores], i) => ({
      id: i + 1,
      user_id: 1,
      skillset_id: i + 1,
      skill,
      self_score: scores.self,
      manager_score: scores.manager,
      score: scores.manager ?? scores.self,
      score_source: scores.manager ? "MANAGER" : "SELF",
      self_note: null,
      manager_note: null,
      level_description: null,
      assessed_by: null,
      assessed_at: null,
    }));
  }
  return apiGet<AssessmentResponse[]>("/assessments/me");
}

export async function upsertSelfAssessment(
  skillsetId: number,
  body: { selfScore: number; selfNote?: string },
): Promise<AssessmentResponse> {
  if (SKILLS_MOCK) {
    return {
      id: skillsetId,
      user_id: 1,
      skillset_id: skillsetId,
      skill: "",
      self_score: body.selfScore,
      manager_score: null,
      score: body.selfScore,
      score_source: "SELF",
      self_note: body.selfNote ?? null,
      manager_note: null,
      level_description: null,
      assessed_by: null,
      assessed_at: new Date().toISOString(),
    };
  }
  return apiPut<AssessmentResponse>(`/assessments/me/${skillsetId}`, body);
}

export async function getAssessmentHistory(
  userId: number,
  skillsetId: number,
): Promise<AssessmentHistoryEntry[]> {
  if (SKILLS_MOCK) return adaptMockHistory();
  return apiGet<AssessmentHistoryEntry[]>(`/assessments/${userId}/${skillsetId}/history`);
}

// Legacy helper kept for any external callers until full migration
export async function getAssessmentLogs(assessmentId: number): Promise<MockAssessmentHistory[]> {
  if (SKILLS_MOCK) return ASSESSMENT_HISTORY;
  return apiGet<MockAssessmentHistory[]>(`/assessments/${assessmentId}/logs`);
}
