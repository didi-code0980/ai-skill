// Teams service — API_CONTRACT.md §6.
import { USE_MOCK } from "../lib/env";
import { apiGet, apiPost, apiPatch, apiDelete } from "../lib/api/client";
import type { PageResponse } from "../lib/api/types";
import {
  CHANGE_LOGS, ALL_USERS, INITIAL_TEAMS, INITIAL_NOTES,
  type TeamRole as MockTeamRole,
  type TeamMember as MockTeamMember,
  type Team as MockTeam,
  type Note as MockNote,
  type ActionType,
  type ChangeLogEntry as MockChangeLogEntry,
} from "../mocks/teams";

// ── Backend response types (camelCase on wire) ───────────────────────────────

export interface TeamResponse {
  id: number;
  code: string;
  name: string;
  description: string | null;
  managerId: number;
  managerName: string | null;
  memberCount: number;
}

export interface TeamMemberResponse {
  id: number;
  code: string;
  name: string;
  initials: string;
  jobTitle: string | null;
  positionId: number | null;
  joinDate: string | null;
  leftAt: string | null;
  teamRole: TeamRole;
}

export interface TeamMembersResponse {
  active: TeamMemberResponse[];
  past: TeamMemberResponse[];
}

export interface AddMemberResult {
  member: TeamMemberResponse;
  moved: boolean;
  movedFromTeamId: number | null;
}

export interface MemberSkillBrief {
  skillsetId: number;
  selfScore: number;
  managerScore: number;
  score: number;
  scoreSource: string;
}

export interface MemberGoalBrief {
  id: number;
  title: string;
  status: string;
}

export interface MemberDocumentBrief {
  id: number;
  title: string;
  type: string;
}

export interface MemberNoteResponse {
  id: number;
  author: string | null;
  authorId: number;
  text: string;
  createdAt: string | null;
}

export interface MemberNotesResponse {
  items: MemberNoteResponse[];
}

export interface MemberDetailResponse {
  profile: object;
  skills: MemberSkillBrief[];
  goals: MemberGoalBrief[];
  documents: MemberDocumentBrief[];
  notes: MemberNoteResponse[];
}

export interface ChangeLogResponse {
  id: string;
  action: ActionType;
  detail: string;
  actor: string | null;
  actorRole: string | null;
  occurredAt: string | null;
  diff: { from: string; to: string } | null;
}

// ── UI types (number ids) ────────────────────────────────────────────────────

export type TeamRole = MockTeamRole;

export interface TeamMember {
  id: number;
  name: string;
  initials: string;
  jobTitle: string;
  joined: string;
  skills: string[];
  teamRole: TeamRole;
}

export interface Team {
  id: number;
  name: string;
  members: TeamMember[];
  managerName?: string;
  memberCount?: number;
}

export interface Note {
  date: string;
  author: string;
  text: string;
}

export interface ChangeLogEntry {
  id: string;
  timestamp: string;
  action: ActionType;
  detail: string;
  actor: string;
  actorRole: string;
  diff?: { from: string; to: string };
  bulkCount?: number;
}

// ── Mock adapters ────────────────────────────────────────────────────────────

function parseId(code: string): number {
  const m = code.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function adaptMockMember(m: MockTeamMember): TeamMember {
  return {
    id: parseId(m.id),
    name: m.name,
    initials: m.initials,
    jobTitle: m.jobTitle,
    joined: m.joined,
    skills: m.skills,
    teamRole: m.teamRole,
  };
}

function adaptMockTeam(t: MockTeam): Team {
  return {
    id: parseId(t.id),
    name: t.name,
    members: t.members.map(adaptMockMember),
  };
}

function adaptMockNotes(notes: MockNote[]): Note[] {
  return notes.map((n) => ({ ...n }));
}

function adaptMockChangeLog(entries: MockChangeLogEntry[]): ChangeLogEntry[] {
  return entries.map((e) => ({
    id: e.id,
    timestamp: e.timestamp,
    action: e.action,
    detail: e.detail,
    actor: e.actor,
    actorRole: e.actorRole,
    diff: e.diff,
    bulkCount: e.bulkCount,
  }));
}

const MOCK_TEAMS: Team[] = INITIAL_TEAMS.map(adaptMockTeam);
const MOCK_NOTES: Record<number, Note[]> = Object.fromEntries(
  Object.entries(INITIAL_NOTES).map(([k, v]) => [parseId(k), adaptMockNotes(v)])
);
const MOCK_CHANGE_LOGS: Record<number, ChangeLogEntry[]> = Object.fromEntries(
  Object.entries(CHANGE_LOGS).map(([k, v]) => [parseId(k), adaptMockChangeLog(v)])
);

// ── Seed functions (kept for tests + legacy mock consumers) ──────────────────

export function seedAllUsers() {
  return USE_MOCK ? ALL_USERS : [];
}

export function seedTeams(): Team[] {
  return USE_MOCK ? [...MOCK_TEAMS] : [];
}

export function seedNotes(): Record<string, Note[]> {
  return USE_MOCK ? INITIAL_NOTES : {};
}

export function seedChangeLogs(): Record<string, ChangeLogEntry[]> {
  return USE_MOCK ? CHANGE_LOGS : {};
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export function mapTeamMemberResponse(m: TeamMemberResponse): TeamMember {
  return {
    id: m.id,
    name: m.name,
    initials: m.initials,
    jobTitle: m.jobTitle ?? "",
    joined: m.joinDate ?? "",
    skills: [],
    teamRole: m.teamRole,
  };
}

export function mapTeamResponse(t: TeamResponse): Team {
  return {
    id: t.id,
    name: t.name,
    members: [],
    managerName: t.managerName ?? undefined,
    memberCount: t.memberCount,
  };
}

// ── API wrappers ─────────────────────────────────────────────────────────────

export async function listTeams(): Promise<Team[]> {
  if (USE_MOCK) return [...MOCK_TEAMS];
  const res = await apiGet<PageResponse<TeamResponse>>("/teams");
  return res.items.map(mapTeamResponse);
}

export async function createTeam(body: {
  name: string;
  description?: string;
  managerId: number;
}): Promise<TeamResponse> {
  if (USE_MOCK) {
    const nextId = MOCK_TEAMS.length > 0 ? Math.max(...MOCK_TEAMS.map((t) => t.id)) + 1 : 1;
    const code = `TEM-${String(nextId).padStart(3, "0")}`;
    const newTeam: Team = { id: nextId, name: body.name, members: [] };
    MOCK_TEAMS.push(newTeam);
    return {
      id: nextId,
      code,
      name: body.name,
      description: body.description ?? null,
      managerId: body.managerId,
      managerName: null,
      memberCount: 0,
    };
  }
  return apiPost<TeamResponse>("/teams", body);
}

export async function updateTeam(
  id: number,
  body: { name?: string; description?: string; managerId?: number }
): Promise<TeamResponse> {
  if (USE_MOCK) {
    const team = MOCK_TEAMS.find((t) => t.id === id);
    if (team && body.name) team.name = body.name;
    return {
      id,
      code: `TEM-${String(id).padStart(3, "0")}`,
      name: team?.name ?? "Unknown",
      description: null,
      managerId: body.managerId ?? 0,
      managerName: null,
      memberCount: team?.members.length ?? 0,
    };
  }
  return apiPatch<TeamResponse>(`/teams/${id}`, body);
}

export async function deleteTeam(id: number): Promise<void> {
  if (USE_MOCK) {
    const idx = MOCK_TEAMS.findIndex((t) => t.id === id);
    if (idx !== -1) MOCK_TEAMS.splice(idx, 1);
    return;
  }
  return apiDelete<void>(`/teams/${id}`);
}

export async function getTeamMembers(teamId: number): Promise<TeamMembersResponse> {
  if (USE_MOCK) {
    const team = MOCK_TEAMS.find((t) => t.id === teamId);
    const members = team?.members ?? [];
    return {
      active: members.map((m) => ({
        id: m.id,
        code: `USR-${String(m.id).padStart(3, "0")}`,
        name: m.name,
        initials: m.initials,
        jobTitle: m.jobTitle,
        positionId: null,
        joinDate: m.joined,
        leftAt: null,
        teamRole: m.teamRole,
      })),
      past: [],
    };
  }
  return apiGet<TeamMembersResponse>(`/teams/${teamId}/members`);
}

export async function addTeamMember(
  teamId: number,
  body: { userId: number; positionId?: number; joinDate?: string }
): Promise<AddMemberResult> {
  if (USE_MOCK) {
    const user = ALL_USERS.find((u) => parseId(u.id) === body.userId);
    if (!user) throw new Error("User not found");
    const team = MOCK_TEAMS.find((t) => t.id === teamId);
    if (team) {
      team.members.push({
        id: body.userId,
        name: user.name,
        initials: user.initials,
        jobTitle: user.jobTitle,
        joined: body.joinDate ?? new Date().toISOString().slice(0, 10),
        skills: user.skills,
        teamRole: "Member",
      });
    }
    return {
      member: {
        id: body.userId,
        code: user.id,
        name: user.name,
        initials: user.initials,
        jobTitle: user.jobTitle,
        positionId: body.positionId ?? null,
        joinDate: body.joinDate ?? new Date().toISOString().slice(0, 10),
        leftAt: null,
        teamRole: "Member",
      },
      moved: false,
      movedFromTeamId: null,
    };
  }
  return apiPost<AddMemberResult>(`/teams/${teamId}/members`, body);
}

export async function removeTeamMember(teamId: number, userId: number): Promise<void> {
  if (USE_MOCK) {
    const team = MOCK_TEAMS.find((t) => t.id === teamId);
    if (team) {
      team.members = team.members.filter((m) => m.id !== userId);
    }
    return;
  }
  return apiDelete<void>(`/teams/${teamId}/members/${userId}`);
}

export async function repositionMember(
  teamId: number,
  userId: number,
  body: { positionId?: number }
): Promise<TeamMemberResponse> {
  if (USE_MOCK) {
    const team = MOCK_TEAMS.find((t) => t.id === teamId);
    const member = team?.members.find((m) => m.id === userId);
    if (!member) throw new Error("Member not found");
    return {
      id: userId,
      code: `USR-${String(userId).padStart(3, "0")}`,
      name: member.name,
      initials: member.initials,
      jobTitle: member.jobTitle,
      positionId: body.positionId ?? null,
      joinDate: member.joined,
      leftAt: null,
      teamRole: member.teamRole,
    };
  }
  return apiPatch<TeamMemberResponse>(`/teams/${teamId}/members/${userId}`, body);
}

export async function getMemberDetail(
  teamId: number,
  userId: number
): Promise<MemberDetailResponse> {
  if (USE_MOCK) {
    const member = MOCK_TEAMS.flatMap((t) => t.members).find((m) => m.id === userId);
    return {
      profile: {},
      skills:
        member?.skills.map((s, i) => ({
          skillsetId: i + 1,
          selfScore: 3,
          managerScore: 3,
          score: 3,
          scoreSource: "combined",
        })) ?? [],
      goals: [],
      documents: [],
      notes: (MOCK_NOTES[userId] ?? []).map((n, i) => ({
        id: i + 1,
        author: n.author,
        authorId: 0,
        text: n.text,
        createdAt: n.date,
      })),
    };
  }
  return apiGet<MemberDetailResponse>(`/teams/${teamId}/members/${userId}`);
}

export async function getMemberNotes(teamId: number, userId: number): Promise<Note[]> {
  if (USE_MOCK) {
    return MOCK_NOTES[userId] ?? [];
  }
  const res = await apiGet<MemberNotesResponse>(`/teams/${teamId}/members/${userId}/notes`);
  return res.items.map((n) => ({
    date: n.createdAt?.slice(0, 10) ?? "",
    author: n.author ?? "",
    text: n.text,
  }));
}

export async function addMemberNote(
  teamId: number,
  userId: number,
  text: string
): Promise<MemberNoteResponse> {
  if (USE_MOCK) {
    const note: MemberNoteResponse = {
      id: Date.now(),
      author: "Hương Nguyễn",
      authorId: 0,
      text,
      createdAt: new Date().toISOString(),
    };
    if (!MOCK_NOTES[userId]) MOCK_NOTES[userId] = [];
    MOCK_NOTES[userId].unshift({
      date: note.createdAt!.slice(0, 10),
      author: note.author!,
      text,
    });
    return note;
  }
  return apiPost<MemberNoteResponse>(`/teams/${teamId}/members/${userId}/notes`, { text });
}

export async function getChangeLog(teamId: number, userId: number): Promise<ChangeLogEntry[]> {
  if (USE_MOCK) return MOCK_CHANGE_LOGS[userId] ?? [];
  const res = await apiGet<PageResponse<ChangeLogResponse>>(
    `/teams/${teamId}/members/${userId}/change-log`
  );
  return res.items.map((e) => ({
    id: e.id,
    timestamp: e.occurredAt ?? "",
    action: e.action,
    detail: e.detail,
    actor: e.actor ?? "",
    actorRole: e.actorRole ?? "",
    diff: e.diff ?? undefined,
  }));
}

export async function getSkillNames(): Promise<Map<number, string>> {
  if (USE_MOCK) {
    const map = new Map<number, string>();
    const names = [
      "React", "TypeScript", "PostgreSQL", "Node.js", "CSS / Design Systems",
      "REST API", "Git", "Agile", "Leadership", "Product",
    ];
    names.forEach((name, i) => map.set(i + 1, name));
    return map;
  }
  // Backend tree: CareerResponse[] → departments → skillsets
  const tree = await apiGet<
    Array<{
      id: number;
      name: string;
      departments?: Array<{
        id: number;
        name: string;
        skillsets?: Array<{ id: number; name: string }>;
      }>;
    }>
  >("/skills/tree");
  const map = new Map<number, string>();
  for (const career of tree) {
    map.set(career.id, career.name);
    for (const dept of career.departments ?? []) {
      map.set(dept.id, dept.name);
      for (const skill of dept.skillsets ?? []) {
        map.set(skill.id, skill.name);
      }
    }
  }
  return map;
}
