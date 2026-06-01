// JD Analyzer service — API_CONTRACT.md §12. Picker lists are mock today;
// when wired they map to /api/projects, /api/teams, /api/users.
import { USE_MOCK } from "../lib/env";
import { PROJECTS, TEAMS, EMPLOYEES, TAXONOMY_SKILLS, SAMPLE_JD } from "../mocks/jd";

export function seedProjectsPicker() { return USE_MOCK ? PROJECTS : []; }
export function seedTeamsPicker() { return USE_MOCK ? TEAMS : []; }
export function seedEmployees() { return USE_MOCK ? EMPLOYEES : []; }
export function seedTaxonomySkills() { return TAXONOMY_SKILLS; }
export function seedSampleJd() { return SAMPLE_JD; }
