# Skill Matrix — API Contract (v1)

> **Single source of truth** reconciling three inputs: (1) the frontend mock shapes (`frontend/src/app/components/*`), (2) the HLD response schemas (`instruction/HLD.md` §8), and (3) plan.md conventions (`instruction/plan.md`).
> Both backend Pydantic `*Response` schemas and frontend TS types MUST conform to this file.
>
> **Status:** **Auth (§1) + profile/me (§2) are BUILT and live** on the FastAPI backend (`:8080`) and integrated in the SPA (`VITE_USE_MOCK_AUTH=false`). All other features still run on **mock data** (`VITE_USE_MOCK=true`); each endpoint below is the *target* their backend will conform to. The frontend service layer (`src/services/*`) flips mock → real per-feature via `VITE_USE_MOCK_<FEATURE>`.
>
> `v1.2 / 2026-06-01 / auth + PRJ implemented; derived from HLD v.002 + plan.md`

---

## 0. Global Conventions

### 0.1 Wrappers (plan.md)
Every response is wrapped. Two generics:

```jsonc
// ApiResponse<T> — single object / scalar
{ "success": true, "message": "OK", "data": { /* T */ } }

// PageResponse<T> — paginated list (returned INSIDE ApiResponse.data, or directly — see note)
{ "items": [ /* T[] */ ], "page": 1, "size": 20, "totalElements": 6, "totalPages": 1 }
```

- Errors: `{ "success": false, "message": "...", "errorCode": "..." }` (no `data`).
- List endpoints return `ApiResponse<PageResponse<T>>` unless noted (`data` holds the page).
- Composite endpoints (e.g. dashboard) return `ApiResponse<T>` where `T` is a bespoke object.

### 0.2 Wire format
- **camelCase** keys on the wire (Pydantic `to_camel` alias + `populate_by_name`). Python stays snake_case.
- **IDs:** `number` (int / bigint). Where the UI currently shows a human string (`"PRJ-001"`, `"USR-001"`), the contract keeps it as a **separate `code` field**; the numeric `id` is the real key. The mock adapter maps today's string ids → `{ id, code }` so on-screen text is unchanged.
- **Dates:** ISO-8601 on the wire (`date` = `YYYY-MM-DD`, `dateTime` = UTC `...Z`). The FE formats for display (`"Jun 15"`, `"Apr 12"`) — formatting lives in the FE, never the wire.
- **Booleans** are real booleans, not `0/1`.

### 0.3 Enums (final)
| Enum | Values | Source |
|---|---|---|
| User `role` | `ADMIN` `MANAGER` `USER` | all agree |
| User `status` | `ACTIVE` `LOCKED` `DELETED` | **mock + HLD win** (plan.md's `DEACTIVE` is outdated — do not use) |
| Skill/taxonomy `status` | `ACTIVE` `INACTIVE` `DELETED` | plan.md |
| Project `status` | `PLANNING` `ACTIVE` `CLOSED` `ARCHIVED` | all agree |
| Assignment `status` | `NOT_STARTED` `IN_PROGRESS` `COMPLETED` `CANCELLED` | HLD (mock's `PENDING`/`"IN PROGRESS"`/`COMPLETE` map to these; FE shows a friendly label) |
| Goal `status` | `IN_PROGRESS` `COMPLETED` `CANCELLED` | HLD |
| Document `type` | `PDF` `LINK` `VIDEO` | all agree |
| `scoreSource` | `MANAGER` `SELF` | plan.md/HLD precedence flag |

### 0.4 Manager-score precedence (everywhere a single skill score is shown)
The wire carries `score = COALESCE(managerScore, selfScore)` **and** `scoreSource`. Raw `selfScore`/`managerScore` are also included so the FE review panels can show both. Applied to: radar, team matrix, resource matching, gap analysis, project allocation, profile skills.

### 0.5 Auth
- `Authorization: Bearer <accessToken>` on every protected call. 401 → FE calls `/api/auth/refresh` once, retries; on failure → logout.
- Scope (HLD §9): USER → self; MANAGER → own team (+cross-team read if `permission_config` allows); ADMIN → all. Out-of-scope `?teamId=` is ignored; URL guessing → `403`.

### 0.6 Error cases (standard)
| Code | When |
|---|---|
| 401 | missing/invalid/expired token |
| 403 | authenticated but out of scope / role |
| 404 | entity not found (or soft-deleted and not in "show deleted") |
| 422 | request body validation failed (`errorCode: VALIDATION_ERROR`) |
| 423 | account locked (login lockout after 5 failed attempts) |
| 503 | any `/api/ai/*` upstream failure — UI degrades to manual flow |

---

## 1. Auth — `/api/auth`
HLD tables: `users`, `refresh_tokens`, `password_reset_tokens` · Mock: [auth.ts](frontend/src/app/auth.ts), [Login.tsx](frontend/src/app/components/Login.tsx)

### POST `/api/auth/login` — public
**Request**
| field | type | req | notes |
|---|---|---|---|
| email | string | ✓ | login id |
| password | string | ✓ | |

**Response** `ApiResponse<LoginResponse>`
| field | type | notes |
|---|---|---|
| accessToken | string | JWT (role in claims) |
| refreshToken | string | persisted hash server-side |
| tokenType | string | `"bearer"` |
| requiresPasswordChange | boolean | force first-login reset |
| user | UserResponse | see §2 (lets FE skip a second call) |

```json
{ "success": true, "message": "OK", "data": {
  "accessToken": "eyJhbGci...", "refreshToken": "f3a9...", "tokenType": "bearer",
  "requiresPasswordChange": false,
  "user": { "id": 1, "code": "USR-001", "fullName": "Minh Tuấn Lê", "email": "tuan.le@company.vn", "role": "ADMIN", "status": "ACTIVE" }
} }
```
**Notes:** never reveal whether email exists (always 401 on bad creds). `423` after 5 failures. Mock today: `auth.ts` only stores `{loggedIn, role}` in localStorage + a demo role picker → the adapter fabricates a fake token.

### POST `/api/auth/refresh` — public
Req `{ refreshToken }` → `ApiResponse<{ accessToken }>`. 401 if revoked/expired.

### POST `/api/auth/logout` — auth
Body `{ refreshToken }`. Revokes the refresh token. → `ApiResponse<null>`.

### POST `/api/auth/forgot-password` — public
Req `{ email }`. **Always** 200 `{ success:true, message:"If this email exists, a reset link will be sent." }`.

### POST `/api/auth/reset-password` — public
Req `{ token, newPassword }`. 422 on weak password; 400 on bad/expired token.

### POST `/api/auth/change-password` — auth
Req `{ currentPassword, newPassword }`. 400 if current wrong or new == current.

### GET `/api/auth/sessions` / DELETE `/api/auth/sessions/{id}` — auth
Active sessions from `refresh_tokens`. Mock: Profile → Security `sessions`.
`SessionResponse { id, device, ipAddress, lastActiveAt, current }`.

---

## 2. Users & Profile — `/api/users`
HLD: `users` (+`positions`,`teams`) · Mock: [Users.tsx](frontend/src/app/components/Users.tsx), [Profile.tsx](frontend/src/app/components/Profile.tsx)

### Schemas
**UserResponse**
| field | type | notes |
|---|---|---|
| id | number | |
| code | string | `"USR-001"` (display) |
| fullName | string | |
| email | string | |
| role | enum | ADMIN/MANAGER/USER |
| status | enum | ACTIVE/LOCKED/DELETED |
| avatarUrl | string\|null | R2 url |
| position | string\|null | job title (resolved from `positions.name`) |
| team | string\|null | team name (resolved) |
| joinedAt | date | |
| lastLoginAt | dateTime\|null | |

**UserDetailResponse** = UserResponse + `{ phone, bio, positionId, teamId, careerId, mustChangePassword, emailNotifications, language }`

### GET `/api/users` — ADMIN
Query: `keyword`, `status`, `teamId`, `page=1`, `size=20`.
→ `ApiResponse<PageResponse<UserResponse>>`
```json
{ "success": true, "message": "OK", "data": { "items": [
  { "id": 1, "code": "USR-001", "fullName": "Minh Tuấn Lê", "email": "tuan.le@company.vn", "role": "ADMIN", "status": "ACTIVE", "avatarUrl": null, "position": "Senior FE Dev", "team": "Platform Eng", "joinedAt": "2024-03-01", "lastLoginAt": "2026-05-28T00:00:00Z" },
  { "id": 5, "code": "USR-005", "fullName": "Đức Khải Vũ", "email": "khai.vu@company.vn", "role": "USER", "status": "LOCKED", "position": "Junior Dev", "team": "Platform Eng", "joinedAt": "2025-06-01", "lastLoginAt": "2026-05-01T00:00:00Z" }
], "page": 1, "size": 20, "totalElements": 6, "totalPages": 1 } }
```

### POST `/api/users` — ADMIN
Req `CreateUserRequest { email, role, fullName?, careerId?, departmentId?, teamId?, positionIds? }`. Auto-generates password + welcome email; `mustChangePassword=true`. → 201 `ApiResponse<UserDetailResponse>`.

### PATCH `/api/admin/users/{id}/status` — ADMIN
Req `{ action: "LOCK"|"UNLOCK"|"DELETE" }` → `ApiResponse<UserResponse>`. (mock: Lock/Unlock/Delete row icons. `LOCK`→status `LOCKED`.)

### GET `/api/users/me` · PUT `/api/users/me` — auth (self)
`PUT` req `{ fullName?, phone?, bio? }` (email read-only). → `ApiResponse<UserDetailResponse>`.

> **As-built (auth feature, live):** `GET /api/users/me` returns `UserProfileResponse`
> = `{ id, code, email, fullName, role, status, avatarUrl, phone, positionId,
> mustChangePassword, language, emailNotifications, joinedAt }`. Not yet populated:
> `position`/`team` names, `teamId`, `careerId`, `bio`, `lastLoginAt` (the latter has no
> `users` column — needs a migration). Also served at the **deprecated alias**
> `GET /api/profile/me`. `PUT /api/users/me` is not built yet (Profile feature).

### GET `/api/users/me/skills` — auth (self) · or `/api/users/{id}/skills` (MANAGER own team / ADMIN)
Mock: Profile `SKILL_LEVELS`. → `ApiResponse<{ items: UserSkillResponse[], avgScore }>`
**UserSkillResponse** `{ skillsetId, skill, category, score, scoreSource, max:5, lastAssessedAt }`
```json
{ "success": true, "message": "OK", "data": { "avgScore": 3.7, "items": [
  { "skillsetId": 1, "skill": "React / Next.js", "category": "Frontend", "score": 4, "scoreSource": "MANAGER", "max": 5, "lastAssessedAt": "2026-04-12" }
] } }
```

### GET `/api/users/me/activity` — auth (self)
Mock: Profile `RECENT_ACTIVITY`. From `audit_logs` filtered to actor=self. → `PageResponse<ActivityResponse>`
`ActivityResponse { id, type, text, occurredAt }` (`type`: login/assessment/note/doc/project).

### GET/PUT `/api/users/me/notification-prefs` — auth (self)
Mock: Profile → Notifications toggles. `{ emailNotifications, prefs: [{ event, enabled }] }`. (Critical events always send — read-only.)

---

## 3. Skills & Taxonomy — `/api/skills`
HLD: `careers`,`departments`,`skillsets` · Mock: [Skills.tsx](frontend/src/app/components/Skills.tsx)

### GET `/api/skills/taxonomy` — auth
Nested tree. → `ApiResponse<CareerResponse[]>`
**CareerResponse** `{ id, code, name, status, departments: DepartmentResponse[] }`
**DepartmentResponse** `{ id, code, name, status, skillsets: SkillsetResponse[] }`
**SkillsetResponse** `{ id, code, name, description?, levelDescriptions: string[5], status }`
```json
{ "success": true, "message": "OK", "data": [
  { "id": 1, "code": "C1", "name": "Engineering", "status": "ACTIVE", "departments": [
    { "id": 1, "code": "D1", "name": "Frontend", "status": "ACTIVE", "skillsets": [
      { "id": 1, "code": "S1", "name": "React / Next.js",
        "levelDescriptions": ["Can read and understand basic components","Can build simple pages with guidance","Can build features independently","Can architect complex apps and mentor others","Deep OSS-contribution level expertise"],
        "status": "ACTIVE" }
    ] }
  ] }
] }
```
**Notes:** mock used string ids `C1/D1/S1` → become `code`; numeric `id` is the key. `levels: string[]` → `levelDescriptions`.

### POST `/api/skills` — ADMIN (taxonomy edit)
Req `{ name, departmentId, levelDescriptions: string[5], description? }` → 201 `ApiResponse<SkillsetResponse>`.
(Also: `POST /api/skills/careers`, `/api/skills/departments` for the tree; bulk `POST /api/skills/import` for CSV.)

---

## 4. Assessments — `/api/assessments`
HLD: `skill_assessments`, `assessment_logs` · Mock: [Skills.tsx](frontend/src/app/components/Skills.tsx), [TeamMatrix.tsx](frontend/src/app/components/TeamMatrix.tsx)

**AssessmentResponse**
| field | type | notes |
|---|---|---|
| id | number | |
| userId | number | |
| skillsetId | number | |
| skill | string | resolved name (UI convenience) |
| selfScore | number\|null | 1–5 |
| managerScore | number\|null | 1–5 |
| score | number\|null | COALESCE(manager, self) |
| scoreSource | enum\|null | MANAGER/SELF |
| selfNote | string\|null | |
| managerNote | string\|null | manager/admin scope only |
| assessedBy | number\|null | reviewer id |
| assessedAt | dateTime\|null | |

### GET `/api/assessments?userId=` — auth (self / MANAGER own team / ADMIN)
→ `ApiResponse<AssessmentResponse[]>`. Omitting `userId` = self.

### POST `/api/assessments` — auth (self-assess)
Req `{ skillsetId, selfScore, selfNote? }`. Upserts the self side. → `ApiResponse<AssessmentResponse>`.

### PUT `/api/assessments/{id}/review` — MANAGER/ADMIN
Req `{ managerScore, managerNote? }`. Writes `assessment_logs`. → `ApiResponse<AssessmentResponse>`. (mock: TeamMatrix review panel "Save & next".)

### GET `/api/assessments/{id}/logs` — auth (scope)
Mock: Skills → History tab. From `assessment_logs`. → `PageResponse<AssessmentLogResponse>`
`AssessmentLogResponse { id, field: "SELF"|"MANAGER", oldValue:number|null, newValue:number|null, changedBy, changedByName, note?, changedAt }`
```json
{ "items": [
  { "id": 91, "field": "MANAGER", "oldValue": 3, "newValue": 4, "changedBy": 2, "changedByName": "Hương Nguyễn", "note": "Consistent delivery on complex features.", "changedAt": "2026-04-12T00:00:00Z" }
], "page": 1, "size": 20, "totalElements": 3, "totalPages": 1 }
```
**Notes:** mock's `{old,new,type}` → split into `field`+`oldValue`/`newValue` (HLD stores old/new self & manager separately).

---

## 5. Dashboard — `/api/dashboard`
HLD: aggregates over `skill_assessments`,`assessment_logs`,`development_goals`,`document_assignments`,`team_members` · Mock: [Dashboard.tsx](frontend/src/app/components/Dashboard.tsx), [TeamMatrix.tsx](frontend/src/app/components/TeamMatrix.tsx)

### GET `/api/dashboard/personal` — auth (self)
Composite. → `ApiResponse<PersonalDashboardResponse>`
| field | type | notes |
|---|---|---|
| greetingName | string | `fullName` |
| asOf | date | snapshot date |
| stats | `{ avgScore, activeGoals, pendingDocs, activeProjects }` | scalar cards |
| radar | `{ skill, self, manager }[]` | by category |
| trend | `{ month, score }[]` | 6-month avg |
| strengths | `{ skill, level, label }[]` | top skills |
| focusAreas | `{ skillsetId, skill, currentLevel, targetLevel, gap }[]` | from goals |
| pendingDocs | `{ assignmentId, title, type, deadline, status, urgent }[]` | |
| recentAssessments | `{ skill, self, manager, scoreSource, date, reviewer }[]` | |

```json
{ "success": true, "message": "OK", "data": {
  "greetingName": "Minh Tuấn", "asOf": "2026-05-28",
  "stats": { "avgScore": 3.7, "activeGoals": 3, "pendingDocs": 2, "activeProjects": 2 },
  "radar": [ { "skill": "Frontend", "self": 4, "manager": 4 }, { "skill": "DevOps", "self": 2, "manager": 2 } ],
  "trend": [ { "month": "Nov", "score": 2.8 }, { "month": "May", "score": 3.7 } ],
  "strengths": [ { "skill": "React / Next.js", "level": 4, "label": "Advanced" } ],
  "focusAreas": [ { "skillsetId": 7, "skill": "Kubernetes / K8s", "currentLevel": 1, "targetLevel": 3, "gap": 2 } ],
  "pendingDocs": [ { "assignmentId": 2, "title": "K8s for Engineers", "type": "VIDEO", "deadline": "2026-06-01", "status": "NOT_STARTED", "urgent": true } ],
  "recentAssessments": [ { "skill": "React / Next.js", "self": 4, "manager": 4, "scoreSource": "MANAGER", "date": "2026-04-12", "reviewer": "Hương N." } ]
} }
```
**Notes:** `gap`, `urgent`, `label`, radar/trend are **server-computed aggregates** (no single backing column). FE renders verbatim.

### GET `/api/dashboard/team-matrix?teamId=` — MANAGER (own team) / ADMIN
Mock: TeamMatrix `MEMBERS/SKILLS/SCORES`. → `ApiResponse<TeamMatrixResponse>`
| field | type |
|---|---|
| team | `{ id, name, memberCount, updatedAt }` |
| skills | `string[]` (column order) |
| members | `MatrixMember[]` |

**MatrixMember** `{ id, code, name, role, initials, scores: { [skill]: { self, manager, score, scoreSource } } }`
```json
{ "data": {
  "team": { "id": 1, "name": "Platform Engineering", "memberCount": 5, "updatedAt": "2026-05-28" },
  "skills": ["React / Next.js","TypeScript","Node.js","PostgreSQL","REST API","DevOps / K8s","System Design"],
  "members": [
    { "id": 1, "code": "USR-001", "name": "Minh Tuấn Lê", "role": "Senior FE Dev", "initials": "MT",
      "scores": { "React / Next.js": { "self": 4, "manager": 4, "score": 4, "scoreSource": "MANAGER" },
                  "DevOps / K8s": { "self": 1, "manager": 2, "score": 2, "scoreSource": "MANAGER" } } }
  ]
} }
```
**Notes:** `initials` is derivable client-side but returned for convenience. A skill with no assessment → key omitted (FE renders "—").

---

## 6. Teams — `/api/teams`
HLD: `teams`,`team_members`,`member_notes`,`audit_logs` · Mock: [Teams.tsx](frontend/src/app/components/Teams.tsx)

**TeamResponse** `{ id, code, name, description?, managerId, managerName, memberCount }`
**TeamMemberResponse** `{ id, code, name, initials, jobTitle, joinedAt, skills: string[], teamRole }`
(`teamRole` = `"Manager"` if `managerId===userId` else `"Member"` — **derived**, not stored.)

### GET `/api/teams` — MANAGER (own) / ADMIN → `ApiResponse<PageResponse<TeamResponse>>`
### GET `/api/teams/{id}` — scope → `ApiResponse<{ team: TeamResponse, members: TeamMemberResponse[] }>`
```json
{ "data": { "team": { "id": 1, "code": "TEM-001", "name": "Platform Engineering", "managerId": 2, "managerName": "Hương Nguyễn", "memberCount": 5 },
  "members": [ { "id": 1, "code": "USR-001", "name": "Minh Tuấn Lê", "initials": "MT", "jobTitle": "Senior FE Dev", "joinedAt": "2024-03-01", "skills": ["React","TypeScript","PostgreSQL"], "teamRole": "Member" } ] } }
```
### POST `/api/teams` — ADMIN/MANAGER · `{ name, description? }`
### POST `/api/teams/{id}/members` — `{ userId, teamRole, positionId? }`
### PATCH `/api/teams/{id}/members/{userId}` — `{ teamRole }` · DELETE removes (soft `left_at`)

### GET/POST `/api/teams/{teamId}/members/{userId}/notes` — **MANAGER/ADMIN only**
HLD: `member_notes` (append-only, **member can't read** → 403 for the subject).
`MemberNoteResponse { id, author, authorId, text, createdAt }`. POST `{ text }`.

### GET `/api/teams/{teamId}/members/{userId}/change-log` — MANAGER/ADMIN
Mock: Teams `CHANGE_LOGS`. From `audit_logs` (+`assessment_logs`). Query: `action?`, `actor?`, `dateRange?`, `page`, `size`.
`ChangeLogResponse { id, action, detail, actor, actorRole, occurredAt, diff?: { from, to }, bulkCount? }`
```json
{ "items": [
  { "id": 2, "action": "SKILL_SCORE", "detail": "React / Next.js — Manager score updated", "actor": "Hương Nguyễn", "actorRole": "Manager", "occurredAt": "2026-04-12T09:30:00Z", "diff": { "from": "3 (Intermediate)", "to": "4 (Advanced)" } }
], "page": 1, "size": 8, "totalElements": 11, "totalPages": 2 }
```

---

## 7. Projects — `/api/projects`
HLD: `projects`,`project_skill_requirements`,`project_members` · Mock: [Projects.tsx](frontend/src/app/components/Projects.tsx)

> **Status: BUILT (Phase 4 / PRJ-01..06)** — all endpoints live on the FastAPI backend.
> Mock flag: `VITE_USE_MOCK_PROJECTS` (not yet flipped).
> `v1.2 / 2026-06-01`

### Scope rules
| Role | Read | Write |
|---|---|---|
| ADMIN | all projects | all projects |
| MANAGER | `created_by == self` **or** is a project member | `created_by == self` only |
| USER | is a project member (current or past) | — (403) |

Out-of-scope project → **403** (never a 404 leak).

### Status lifecycle
```
PLANNING → ACTIVE → CLOSED → ARCHIVED
                 ↑      ↓           ↓ (ADMIN only restore)
              ACTIVE ← CLOSED    CLOSED
```
Any other transition → **422 `INVALID_STATUS_TRANSITION`**.
Status is **locked to PLANNING** at creation regardless of request body.
CLOSED/ARCHIVED projects: requirements read-only (ADMIN override); members cannot be added.

---

### Schemas

**ProjectResponse**
| field | type | notes |
|---|---|---|
| id | number | |
| code | string | `"PRJ-001"` derived from id |
| name | string | |
| customer | string\|null | |
| status | enum | `PLANNING` `ACTIVE` `CLOSED` `ARCHIVED` |
| startDate | date\|null | `YYYY-MM-DD` |
| endDate | date\|null | |
| description | string\|null | |
| memberCount | number | current members (outDate IS NULL) |
| requirementCount | number | total skill requirements |

**ProjectDetailResponse** = ProjectResponse + `{ requirements: RequirementResponse[], allocations: MemberResponse[] }`
(`allocations` = current members only; full split incl. past → `GET /{id}/members`)

**RequirementResponse**
| field | type | notes |
|---|---|---|
| id | number | |
| skillsetId | number | |
| skill | string | resolved skillset name |
| minLevel | number | 1–5 |

**MemberResponse** — no email/phone; safe for all roles
| field | type | notes |
|---|---|---|
| userId | number | |
| name | string | |
| initials | string | |
| avatarUrl | string\|null | |
| projectRole | string\|null | free text |
| joinDate | date | |
| outDate | date\|null | null = current member |
| aiMatched | boolean | false for manual allocations |

**ProjectMembersResponse** `{ current: MemberResponse[], past: MemberResponse[] }`

**CandidateResponse** — for the allocation picker
| field | type | notes |
|---|---|---|
| userId | number | |
| name | string | |
| initials | string | |
| avatarUrl | string\|null | |
| matchedCount | number | skills where effective score ≥ minLevel |
| totalRequired | number | total requirements on this project |
| currentAllocations | `AllocationBrief[]` | workload: other active projects |

**AllocationBrief** `{ projectId, projectName, projectRole }`

**MyProjectItem** — caller's own allocation (no other member data)
`{ id, code, name, customer, status, projectRole, joinDate, outDate }`

**MyProjectsResponse** `{ current: MyProjectItem[], past: MyProjectItem[] }`

**CoverageResponse** — PRJ-06 rule-based gap dashboard
```
{
  projectId: number,
  requirements: RequirementCoverage[],
  summary: { total, green, amber, red }
}
```
**RequirementCoverage**
| field | type | notes |
|---|---|---|
| id | number | |
| skillsetId | number | |
| skill | string | |
| minLevel | number | |
| metCount | number | current members whose effective score ≥ minLevel |
| totalMembers | number | total current members |
| status | `GREEN`\|`AMBER`\|`RED` | GREEN ≥100% · AMBER 50–99% · RED <50% |
| upskillCandidates | `UpskillCandidate[]` | current members below minLevel |
| bringInCandidates | `BringInCandidate[]` | non-members who meet the gap |

**UpskillCandidate / BringInCandidate** `{ userId, name, currentScore, scoreSource }`

> `scoreSource`: `MANAGER` \| `SELF` — manager-score precedence via `resolve_score` (same helper as assessments/teams). Coverage is **deterministic rule-based** — no AI call.

---

### Endpoints

#### PRJ-01 — Project CRUD + lifecycle

### GET `/api/projects` — auth (scope)
Query: `status?` (PLANNING\|ACTIVE\|CLOSED\|ARCHIVED — ARCHIVED hidden unless explicitly set), `search?` (name/customer), `page=1`, `size=20`.
→ `ApiResponse<PageResponse<ProjectResponse>>`
```json
{ "success": true, "message": "OK", "data": { "items": [
  { "id": 1, "code": "PRJ-001", "name": "E-Commerce Platform Rewrite",
    "customer": "VietShop Corp", "status": "ACTIVE",
    "startDate": "2026-02-01", "endDate": "2026-08-31",
    "description": null, "memberCount": 4, "requirementCount": 5 }
], "page": 1, "size": 20, "totalElements": 3, "totalPages": 1 } }
```

### POST `/api/projects` — MANAGER/ADMIN · 201
Request `{ name, customer?, description?, startDate?, endDate? }` — `status` field **ignored** (always PLANNING).
→ `ApiResponse<ProjectDetailResponse>`

### GET `/api/projects/me` — auth (self) · PRJ-04
Caller's own allocations only. **No other member's email/phone/name exposed.**
→ `ApiResponse<MyProjectsResponse>`
```json
{ "data": { "current": [
  { "id": 1, "code": "PRJ-001", "name": "E-Commerce Platform Rewrite",
    "customer": "VietShop Corp", "status": "ACTIVE",
    "projectRole": "Tech Lead", "joinDate": "2026-02-01", "outDate": null }
], "past": [] } }
```

### GET `/api/projects/{id}` — scope
→ `ApiResponse<ProjectDetailResponse>`
```json
{ "data": { "id": 1, "code": "PRJ-001", "name": "E-Commerce Platform Rewrite",
  "customer": "VietShop Corp", "status": "ACTIVE",
  "startDate": "2026-02-01", "endDate": "2026-08-31",
  "description": "Full rewrite of the checkout flow.",
  "memberCount": 4, "requirementCount": 2,
  "requirements": [
    { "id": 1, "skillsetId": 1, "skill": "React / Next.js", "minLevel": 3 }
  ],
  "allocations": [
    { "userId": 1, "name": "Minh Tuấn Lê", "initials": "MT",
      "avatarUrl": null, "projectRole": "Tech Lead",
      "joinDate": "2026-02-01", "outDate": null, "aiMatched": false }
  ] } }
```

### PATCH `/api/projects/{id}` — MANAGER(own)/ADMIN
Request `{ name?, customer?, description?, startDate?, endDate? }` — status NOT changed here.
→ `ApiResponse<ProjectDetailResponse>`

### POST `/api/projects/{id}/status` — MANAGER(own)/ADMIN
Request `{ status }` — validated lifecycle transition.
→ `ApiResponse<ProjectDetailResponse>` · 422 on invalid transition.
```json
{ "data": { "id": 1, "status": "ACTIVE", ... } }
```

### DELETE `/api/projects/{id}` — **ADMIN only**
Soft-delete (`deletedAt`). History + allocations preserved.
→ `ApiResponse<null>`

---

#### PRJ-02 — Skill Requirements

### GET `/api/projects/{id}/requirements` — scope
→ `ApiResponse<RequirementResponse[]>`

### POST `/api/projects/{id}/requirements` — MANAGER(own)/ADMIN · 201
Request `{ skillsetId, minLevel }` (minLevel 1–5).
Duplicate skillset → **422**. CLOSED/ARCHIVED → **422** (ADMIN override allowed).
→ `ApiResponse<RequirementResponse>`
```json
{ "data": { "id": 3, "skillsetId": 1, "skill": "React / Next.js", "minLevel": 3 } }
```

### PATCH `/api/projects/{id}/requirements/{reqId}` — MANAGER(own)/ADMIN
Request `{ minLevel }`.
→ `ApiResponse<RequirementResponse>`

### DELETE `/api/projects/{id}/requirements/{reqId}` — MANAGER(own)/ADMIN
→ `ApiResponse<null>`

---

#### PRJ-03 — Member Allocation

### GET `/api/projects/{id}/members` — scope · PRJ-03/05
Returns current (outDate null) + past (outDate set) members.
No email/phone exposed — safe for all roles.
→ `ApiResponse<ProjectMembersResponse>`
```json
{ "data": {
  "current": [
    { "userId": 1, "name": "Minh Tuấn Lê", "initials": "MT",
      "avatarUrl": null, "projectRole": "Tech Lead",
      "joinDate": "2026-02-01", "outDate": null, "aiMatched": false }
  ],
  "past": [
    { "userId": 5, "name": "Hương Nguyễn", "initials": "HN",
      "avatarUrl": null, "projectRole": "QA Lead",
      "joinDate": "2026-01-15", "outDate": "2026-04-30", "aiMatched": false }
  ]
} }
```

### GET `/api/projects/{id}/candidates` — MANAGER(own)/ADMIN
Query: `search?` (name/email). Excludes current project members.
Returns rule-based `matchedCount/totalRequired` badge (manager-score precedence via `resolve_score`).
→ `ApiResponse<CandidateResponse[]>`
```json
{ "data": [
  { "userId": 6, "name": "Thu Hiền Đặng", "initials": "TH",
    "avatarUrl": null, "matchedCount": 3, "totalRequired": 4,
    "currentAllocations": [
      { "projectId": 2, "projectName": "Mobile App v2", "projectRole": "Developer" }
    ] }
] }
```
> `matchedCount` / `totalRequired` replace the old `matchScore` field — **rule-based, not AI**. Users can be on multiple active projects (no single-project limit).

### POST `/api/projects/{id}/members` — MANAGER(own)/ADMIN · 201
Request `{ userId, projectRole?, joinDate }`. `aiMatched` always `false` here (manual allocation).
CLOSED/ARCHIVED → **422** `"This project is closed. Reopen to add members."` (no ADMIN override).
→ `ApiResponse<MemberResponse>`

### PATCH `/api/projects/{id}/members/{userId}` — MANAGER(own)/ADMIN
Request `{ projectRole?, outDate? }`.
→ `ApiResponse<MemberResponse>`

### DELETE `/api/projects/{id}/members/{userId}` — MANAGER(own)/ADMIN
Soft-remove: sets `outDate = today`. History preserved; member appears in `past[]`.
→ `ApiResponse<null>`

---

#### PRJ-06 — Skill-Gap Coverage Dashboard

### GET `/api/projects/{id}/coverage` — scope
**Deterministic rule-based — no AI call.**
Effective score = `COALESCE(managerScore, selfScore)` (same `resolve_score` helper).
Buckets: **GREEN** ≥100% · **AMBER** 50–99% · **RED** <50% (or no members).
→ `ApiResponse<CoverageResponse>`
```json
{ "data": {
  "projectId": 1,
  "requirements": [
    { "id": 1, "skillsetId": 1, "skill": "React / Next.js", "minLevel": 3,
      "metCount": 3, "totalMembers": 4, "status": "AMBER",
      "upskillCandidates": [
        { "userId": 5, "name": "An Lê", "currentScore": 2, "scoreSource": "MANAGER" }
      ],
      "bringInCandidates": [
        { "userId": 9, "name": "Linh Trần", "currentScore": 4, "scoreSource": "SELF" }
      ]
    }
  ],
  "summary": { "total": 2, "green": 1, "amber": 1, "red": 0 }
} }
```

---

## 8. Documents & Assignments — `/api/documents`, `/api/assignments`
HLD: `documents`,`document_assignments` · Mock: [Documents.tsx](frontend/src/app/components/Documents.tsx)

**DocumentResponse** `{ id, code, title, type, url?, skillsetTags: { id, name }[], createdBy, author, createdAt, assignedCount }`
**AssignmentResponse** `{ id, code, documentId, title, type, skillsetTags: {id,name}[], deadline?, status, urgent, assignedAt, completedAt? }`

### GET `/api/documents` — auth · query `keyword?`,`type?`,`skillsetId?`,`page`,`size` → `ApiResponse<PageResponse<DocumentResponse>>`
```json
{ "data": { "items": [
  { "id": 1, "code": "DOC-001", "title": "Advanced TypeScript Patterns", "type": "PDF", "skillsetTags": [{"id":2,"name":"TypeScript"},{"id":1,"name":"React"}], "createdBy": 2, "author": "Hương Nguyễn", "createdAt": "2026-04-10", "assignedCount": 3 }
], "page": 1, "size": 20, "totalElements": 4, "totalPages": 1 } }
```
### POST `/api/documents` — MANAGER/ADMIN · multipart (PDF) or `{ title, type, url, skillsetTags }`
### GET `/api/assignments?me=true` — auth (self) → `PageResponse<AssignmentResponse>` (mock: My Upskill)
```json
{ "items": [ { "id": 1, "code": "ASN-001", "documentId": 1, "title": "Advanced TypeScript Patterns", "type": "PDF", "skillsetTags": [{"id":2,"name":"TypeScript"}], "deadline": "2026-06-15", "status": "IN_PROGRESS", "urgent": false, "assignedAt": "2026-05-01T00:00:00Z" } ], "page": 1, "size": 20, "totalElements": 3, "totalPages": 1 }
```
### POST `/api/assignments` — MANAGER/ADMIN · `{ documentId, userIds?|teamId, deadline? }`
### PATCH `/api/assignments/{id}` — self · `{ status }` (Start / Mark Complete)
### GET `/api/documents/team-progress?teamId=` — MANAGER/ADMIN
Mock: Documents → Team Progress. → `ApiResponse<{ stats: { teamAvgPct, completed, total, overdue }, members: { userId, name, initials, done, total }[] }>`
### POST `/api/assignments/{id}/remind` — MANAGER/ADMIN (48h cooldown, `learning_reminders`).
**Notes:** mock status `PENDING→NOT_STARTED`, `"IN PROGRESS"→IN_PROGRESS`, `COMPLETE→COMPLETED`; FE shows friendly label via a map. `urgent` = derived from `deadline`.

---

## 9. Goals — `/api/goals`
HLD: `development_goals` · Mock: focus areas in [Dashboard.tsx](frontend/src/app/components/Dashboard.tsx)
**GoalResponse** `{ id, userId, skillsetId, skill, currentLevel, targetLevel, gap, note?, suggestedBy?, status, completedAt? }`
- GET `/api/goals?userId=` — auth (scope) → `PageResponse<GoalResponse>`
- POST `/api/goals` — `{ skillsetId, targetLevel, note? }` (targetLevel > current)
- PATCH `/api/goals/{id}` — `{ status }` or `{ targetLevel, note }`

---

## 10. Notifications — `/api/notifications`
HLD: `notifications` · Mock: [Layout.tsx](frontend/src/app/components/Layout.tsx) (`notifCount=3` only)
**NotificationResponse** `{ id, type, title, body?, relatedEntityType?, relatedEntityId?, isRead, createdAt }`
- GET `/api/notifications?unread=` — auth → `PageResponse<NotificationResponse>`
- GET `/api/notifications/unread-count` — auth → `ApiResponse<{ count }>` (drives the bell badge)
- PATCH `/api/notifications/{id}/read` · POST `/api/notifications/read-all`

---

## 11. Admin Config — `/api/admin`
HLD: `permission_config`,`positions`,`rating_scale`,`smtp_config`,`notification_rules`,`audit_logs`,`email_templates` · Mock: [Settings.tsx](frontend/src/app/components/Settings.tsx). All **ADMIN**.

### GET `/api/admin/config/roles` → `ApiResponse<{ role, who, description }[]>` (static descriptors)
### GET/PUT `/api/admin/config/permissions`
Mock: Permission matrix. `PermissionResponse { feature, user, manager, admin }` (ADMIN always true). PUT bulk `[{ feature, role, enabled }]`.
### GET/POST/PUT `/api/admin/config/positions`
`PositionResponse { id, code, title, requiredSkills: { skillsetId, minLevel }[], skillCount }`. (mock `skills:4` → `skillCount`.)
### GET/PUT `/api/admin/config/rating-scale`
`RatingScaleResponse { level, label, description }` (5 rows). PUT replaces all 5.
### GET/PUT `/api/admin/config/smtp`
`SmtpConfigResponse { host, port, username, fromEmail?, fromName?, useTls }` — **password masked/omitted on read; write-only on PUT**.
> ⚠️ **Mock today shows the password in plaintext with a reveal toggle** ([Settings.tsx:279](frontend/src/app/components/Settings.tsx#L279)) — kept as-is for the demo. The **real contract masks it**; flip this when the SMTP route is wired.
POST `/api/admin/config/smtp/test` → sends a test email.
### GET/PUT `/api/admin/config/notification-rules`
`NotificationRuleResponse { event, email, inApp, critical, reminderIntervalDays? }`. Critical rows are read-only ("ALWAYS").
### GET `/api/admin/audit-logs` — query `actor?`,`action?`,`entityType?`,`page`,`size`
`AuditLogResponse { id, code, actor, actorId, action, entityType, entityId, entity, oldData?, newData?, ipAddress, occurredAt }`
```json
{ "items": [
  { "id": 8821, "code": "EVT-8821", "actor": "Hương Nguyễn", "actorId": 2, "action": "ASSESSMENT_REVIEWED", "entityType": "assessment", "entityId": 91, "entity": "Skill: React / Next.js / User: Minh Tuấn Lê", "oldData": { "score": 3 }, "newData": { "score": 4 }, "ipAddress": "192.168.1.4", "occurredAt": "2026-05-28T09:14:00Z" }
], "page": 1, "size": 20, "totalElements": 5, "totalPages": 1 }
```
**Notes:** `oldData/newData` JSON with **sensitive fields masked** (HLD). The mock's expand panel already fakes a diff.
### GET/POST/PUT `/api/admin/email-templates` — (CFG tab exists; mock has no data yet) `{ id, name, subject, bodyHtml, triggerEvent, isActive }`.

---

## 12. AI — `/api/ai/*`
HLD: `ai_*` tables · Mock: [AIFeatures.tsx](frontend/src/app/components/AIFeatures.tsx), [JDAnalyzer.tsx](frontend/src/app/components/JDAnalyzer.tsx). **MANAGER/ADMIN.** Any failure → **503** (UI degrades).

### POST `/api/ai/resource-match` — `{ projectId }` (AI-01, DB scoring, no LLM)
Mock: `MATCH_RESULTS`. → `ApiResponse<{ requirements: string[], results: MatchResult[] }>`
`MatchResult { userId, name, initials, matchScore, matched: string[], missing: string[] }`
```json
{ "data": { "results": [ { "userId": 6, "name": "Thu Hiền Đặng", "initials": "TH", "matchScore": 91, "matched": ["React","TypeScript","REST API"], "missing": [] } ] } }
```
### POST `/api/ai/gap-analysis` — `{ teamId }`
Mock: `GAP_BARS`. → `ApiResponse<{ bars: { skill, current, target, gap, severity }[], summary }>` (`severity`: LOW/MED/HIGH).
### POST `/api/ai/chat` — `{ message, sessionId? }` (AI-05, scoped to team)
Mock: `CHAT`. → `ApiResponse<ChatMessage>` where `ChatMessage { role, text?, table?, path?, note? }` (`table { headers, rows }`, `path: { step, title, doc, type, why }[]`). Persisted to `ai_chat_sessions`.
### POST `/api/ai/jd-analyze` — `{ jdText, projectId?, teamId? }` (AI-06, persisted to avoid re-billing)
Mock: JDAnalyzer `AnalysisResult`. → `ApiResponse<JdAnalysisResponse>`
`JdAnalysisResponse { id, timestamp, summary, extractedSkills: { skill, category, level, criticality, inTaxonomy }[], suggestedPositions: { id, title, headcount, keySkills, rationale }[], employeeMatches: { userId, name, score, matchedSkills, missingSkills, gapSkills:{skill,have,need}[] }[], gapRows: { skill, required, qualified, gap }[] }`
> Picker lists (`PROJECTS`,`TEAMS`,`EMPLOYEES`) reuse `/api/projects`,`/api/teams`,`/api/users`. **`workload` is mock/AI-only — no HLD column.**

---

# PART 6 — Mock → Real Migration Order

Per-feature checklist in dependency order. `FE service` = the typed function in `src/services/<feature>.ts`; `BE route` must exist before flipping `VITE_USE_MOCK` for that call. Flip is per-function (service reads the flag), so features migrate independently.

### Phase A — Foundation (everything needs a token)  ✅ DONE (VITE_USE_MOCK_AUTH=false)
- [x] **Auth/login** · `services/auth.login()` · `POST /api/auth/login` · ✅ verified (live + 17 BE tests)
- [x] **Auth/refresh** · `client.ts` 401 handler + silent refresh · `POST /api/auth/refresh` · ✅
- [x] **Auth/logout** · `services/auth.logout()` · `POST /api/auth/logout` · ✅
- [x] **Current user** · `services/auth.getProfile()` · `GET /api/users/me` (alias `/api/profile/me`) · ✅
- [x] **Forgot/reset/change password** · `services/auth.{forgotPassword,resetPassword,changePassword}()` · `POST /api/auth/{forgot,reset,change}-password` · ✅ (change-password screen added)

### Phase B — Read-heavy core (dashboard + matrix + taxonomy)
- [ ] **Skill taxonomy** · `services/skills.getTaxonomy()` · `GET /api/skills/taxonomy` · ⬜
- [ ] **Personal dashboard** · `services/dashboard.getPersonal()` · `GET /api/dashboard/personal` · ⬜
- [ ] **Team matrix** · `services/dashboard.getTeamMatrix(teamId)` · `GET /api/dashboard/team-matrix` · ⬜
- [ ] **My skills (profile)** · `services/users.getMySkills()` · `GET /api/users/me/skills` · ⬜
- [ ] **My activity** · `services/users.getMyActivity()` · `GET /api/users/me/activity` · ⬜
- [ ] **Assessments list** · `services/assessments.list(userId)` · `GET /api/assessments` · ⬜
- [ ] **Assessment history** · `services/assessments.logs(id)` · `GET /api/assessments/{id}/logs` · ⬜

### Phase C — Lists & detail (teams, projects, documents, users)
- [ ] **Users list** · `services/users.list()` · `GET /api/users` · ⬜
- [ ] **Teams list/detail** · `services/teams.list()/get(id)` · `GET /api/teams`, `/{id}` · ⬜
- [ ] **Member notes** · `services/teams.notes(teamId,userId)` · `GET .../notes` · ⬜
- [ ] **Team change-log** · `services/teams.changeLog(...)` · `GET .../change-log` · ⬜
- [ ] **Projects list/detail** · `services/projects.list()/get(id)` · `GET /api/projects`, `/{id}` · ⬜ *(BE built — flip `VITE_USE_MOCK_PROJECTS`)*
- [ ] **Documents library** · `services/documents.list()` · `GET /api/documents` · ⬜
- [ ] **My assignments** · `services/assignments.listMine()` · `GET /api/assignments?me=true` · ⬜
- [ ] **Team progress** · `services/documents.teamProgress(teamId)` · `GET /api/documents/team-progress` · ⬜
- [ ] **Goals** · `services/goals.list()` · `GET /api/goals` · ⬜
- [ ] **Notifications + bell** · `services/notifications.list()/unreadCount()` · `GET /api/notifications`, `/unread-count` · ⬜

### Phase D — Writes
- [ ] **Self-assess** · `services/assessments.submitSelf()` · `POST /api/assessments` · ⬜
- [ ] **Manager review** · `services/assessments.review(id)` · `PUT /api/assessments/{id}/review` · ⬜
- [ ] **Create user / lock / unlock / delete** · `services/users.create()/setStatus()` · `POST /api/users`, `PATCH /api/admin/users/{id}/status` · ⬜
- [ ] **Create project / lifecycle / requirements / members / coverage** · `services/projects.*` · `POST /api/projects`, `/{id}/status`, `/{id}/requirements`, `/{id}/members`, `/{id}/coverage`, `GET /api/projects/me`, `/{id}/candidates` · ⬜ *(BE built — flip `VITE_USE_MOCK_PROJECTS`)*
- [ ] **Create team / add member / role** · `services/teams.create()/addMember()/setRole()` · `POST /api/teams`, `/members` · ⬜
- [ ] **Append member note** · `services/teams.addNote()` · `POST .../notes` · ⬜
- [ ] **Add document / assign** · `services/documents.create()/assign()` · `POST /api/documents`, `/api/assignments` · ⬜
- [ ] **Update assignment status** · `services/assignments.setStatus(id)` · `PATCH /api/assignments/{id}` · ⬜
- [ ] **Profile update / change password** · `services/users.updateMe()`, `services/auth.changePassword()` · `PUT /api/users/me`, `POST /api/auth/change-password` · ⬜

### Phase E — Admin config
- [ ] **Roles / permissions** · `services/admin.roles()/permissions()` · `GET/PUT /api/admin/config/...` · ⬜
- [ ] **Positions** · `services/admin.positions()` · `GET/POST/PUT /api/admin/config/positions` · ⬜
- [ ] **Rating scale** · `services/admin.ratingScale()` · `GET/PUT /api/admin/config/rating-scale` · ⬜
- [ ] **SMTP** (mask password on flip) · `services/admin.smtp()` · `GET/PUT /api/admin/config/smtp` · ⬜
- [ ] **Notification rules** · `services/admin.notificationRules()` · `GET/PUT /api/admin/config/notification-rules` · ⬜
- [ ] **Audit logs** · `services/admin.auditLogs()` · `GET /api/admin/audit-logs` · ⬜

### Phase F — AI (degrade to 503)
- [ ] **Resource matching** · `services/ai.resourceMatch(projectId)` · `POST /api/ai/resource-match` · ⬜
- [ ] **Gap analysis** · `services/ai.gapAnalysis(teamId)` · `POST /api/ai/gap-analysis` · ⬜
- [ ] **Manager chat** · `services/ai.chat()` · `POST /api/ai/chat` · ⬜
- [ ] **JD analyzer** · `services/ai.analyzeJd()` · `POST /api/ai/jd-analyze` · ⬜

---

### Cross-reference index
Every endpoint above cites its **HLD table** (under each `§` heading) and the **mock file** it was derived from. Drift decisions and rationale: see the chat PART 3 drift table (summary: int IDs + `code` field; `LOCKED` kept; assignment/goal enums from HLD; secrets masked; manager-score precedence via `score`+`scoreSource`).
