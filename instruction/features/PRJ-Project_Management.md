# Skill Matrix — Feature List

> **For Claude Code:** Read this file before generating any backend (Python/FastAPI) or frontend code.
> Features are grouped by feature code. Each entry includes: sub-feature, endpoints, HTTP method, roles, request/response contract, DB entities touched, business rules, and frontend component hints.

---

## Tech Stack Reference

| Layer | Technology |
|---|---|
| Backend | Python · FastAPI (REST API) · SQLAlchemy 2.0 · Alembic |
| Database | MySQL / TiDB Cloud (driver: PyMySQL) |
| Auth | JWT (access token + refresh token) via PyJWT, bcrypt password hash via passlib |
| AI | Anthropic Claude API — model `claude-sonnet-4-20250514` (Anthropic Python SDK) |
| File Storage | Cloudflare R2 (r2.cloudflarestorage, S3-compatible) — static media: avatars, documents/PDFs |
| Frontend | React + Vite (SPA) · React Router · TanStack Query · Zustand |
| Email | SMTP (configurable via admin panel) |




## Global Rules (apply to ALL features)

- **Soft delete only** — no hard deletes on `User`, `Team`, `Project`, `Document`. Use `deleted_at` timestamp.
- **Pagination defaults** — all list endpoints: `page=1`, `page_size=20`, max `page_size=100`.
- **Timestamps** — stored in UTC; frontend renders in user's local timezone.
- **Scoring** — `manager_score` always takes precedence over `self_score` in calculations. Fall back to `self_score` when `manager_score` is null.
- **Password policy** — min 8 chars, at least 1 uppercase, 1 number, 1 special char; max 32 chars.
- **AI fallback** — if Claude API is unreachable, all `/api/ai/*` endpoints return `503 Service Unavailable`. Core system must work without AI.
- **Audit logging** — every write on sensitive entities must create an `AuditLog` record with `actor_id`, `action`, `entity_type`, `entity_id`, `old_data`, `new_data`, `ip_address`, `created_at`.
- **File upload limits** — avatars: jpg/png/webp, max 2 MB. Documents: PDF, max 20 MB. Store the object key/URL in DB, file in Cloudflare R2 (S3-compatible).

---

## Roles Reference

| Role | Access Scope |
|---|---|
| `ADMIN` | Full access — all data, all config, all teams |
| `MANAGER` | Own team only (can be granted cross-team read by ADMIN) |
| `USER` | Self only — own profile, assessments, assigned docs, own projects |

---

---

---

---

## User Cases & User Experience

> Companion to the technical contracts above. Each PRJ sub-feature is restated as a user story plus the expected user journey and UX behavior.

Projects move through a lifecycle: **PLANNING → ACTIVE → CLOSED → ARCHIVED**. Managers and admins shape projects; users see their own allocations. Skill requirements + member assignments combine into a real-time skill-gap view.

---

### PRJ-01 · Project CRUD

#### User Story A — Create a Project (Manager or Admin)

**As a** Manager **or** Admin
**I want to** spin up a new project record
**So that** I can start defining skill needs and allocating people.

**User Journey**
1. From the sidebar I click **Projects** → I land on `/projects`.
2. I see a grid of project cards, each showing **Name · Customer · Status badge · Date range · Member count**.
3. I click **+ New project** (top-right).
4. A slide-over opens with:
   - **Name** (required)
   - **Description**
   - **Customer** (optional, free text or searchable from a recent-customers list)
   - **Start date** (optional)
   - **End date** (optional, must be ≥ start date)
5. Status is locked to **PLANNING** at creation — explained inline: *"You'll move this to Active once skills and members are in place."*
6. **Create** → toast *"Project created."* → the new card appears at the top with status chip 🟦 *PLANNING*.

**UX Expectations**
- Name uniqueness is checked live (debounced); a duplicate shows *"A project with this name already exists."* without losing the rest of the form.
- The date pair uses one combined picker with validation: end date can't precede start date.
- A user without permission (regular USER) never sees the **+ New project** button.

---

#### User Story B — Browse & Filter Projects

**As any** authenticated user
**I want to** find the projects I care about quickly
**So that** I don't scroll through irrelevant work.

**User Journey**
1. On `/projects` I see filter chips at the top: **All / Planning / Active / Closed / Archived** and a search box.
2. Default view is scoped:
   - **USER** → only projects they're a member of
   - **MANAGER** → projects they manage **plus** projects they're a member of
   - **ADMIN** → all projects
3. I type in the search box → cards filter live by name and customer.
4. I click a project card → the project detail page opens.

**UX Expectations**
- The search query and active filter are reflected in the URL so I can bookmark/share a filtered view.
- Empty state, scoped per role:
   - USER: *"You're not allocated to any projects yet."*
   - MANAGER: *"No projects yet — **+ Create the first one**."*
- Archived projects are hidden unless the **Archived** chip is selected.

---

#### User Story C — Update Project Fields

**As a** Manager (own project) or Admin
**I want to** edit a project's name, description, customer, or dates
**So that** the record stays accurate as scope evolves.

**User Journey**
1. On the project detail page, I click **⋯ → Edit project**.
2. The same slide-over from create reopens, pre-filled.
3. I make changes → **Save** → toast *"Project updated."*

**UX Expectations**
- Status is **not** changed from this form — it has its own transition flow (Story D) because each transition has consequences.
- If two managers edit the same project simultaneously, the second save returns *"Project was updated by someone else — refresh to see the latest."*

---

#### User Story D — Change Project Status

**As a** Manager (own project) or Admin
**I want to** move a project through its lifecycle
**So that** the team can see what's planning, active, done, or shelved.

**User Journey**
1. On the project detail header I click the **Status** chip → a small popover shows the next allowed transitions:
   - From **PLANNING** → Active
   - From **ACTIVE** → Closed
   - From **CLOSED** → Archived (or back to Active with a warning)
   - From **ARCHIVED** → no forward; admin can restore to Closed
2. I pick **→ Closed**. A confirmation dialog explains:
   *"Closing 'Onboarding Refresh' will block new member additions. Existing members stay assigned. You can still view and edit other fields. Continue?"*
3. I confirm → status chip turns 🟧 *CLOSED* → toast *"Project closed."*
4. The **+ Add member** button on the Members tab becomes disabled with a tooltip *"This project is closed. Reopen to add members."*

**UX Expectations**
- Each transition is audit-logged (`project_status_change` with old → new).
- **CLOSED** and **ARCHIVED** projects are read-mostly: skill requirements can be viewed but not edited (or with an admin override).
- The status chip is color-coded everywhere consistently: 🟦 Planning, 🟩 Active, 🟧 Closed, ⚫ Archived.

---

#### User Story E — Soft-delete a Project (Admin only)

**As an** Admin
**I want to** remove an obsolete project from active lists
**So that** the catalog stays clean while data is preserved for audit.

**User Journey**
1. From `/projects` card menu or detail page, **⋯ → Delete project** (Admin only — Managers don't see this option).
2. Type-to-confirm dialog: *"Type 'Onboarding Refresh' to confirm."*
3. On confirm → toast *"Project deleted."* → card disappears from default view.
4. Deleted projects are restorable from `/projects?status=deleted` for 30 days.

**UX Expectations**
- Soft delete only: data and history preserved.
- Members allocated to the project see *"Project was deleted."* badge on their My Projects card (or it disappears, depending on policy).
- Audit logs `project_deleted` with the actor's id.

---

### PRJ-02 · Project Skill Requirements

**As a** Manager (assigned) or Admin
**I want to** declare the skills (and minimum levels) the project needs
**So that** member allocation can be evaluated against real demand.

**User Journey**

*Adding requirements*
1. On the project detail, I open the **Required Skills** tab.
2. An empty state invites me: *"Define the skills this project needs. The dashboard will then show gaps automatically."*
3. I click **+ Add skill** → a row appears:
   - **Skillset** (searchable dropdown grouped by Career > Department)
   - **Minimum level** (chip 1–5; hovering shows the level description)
4. I pick *React · Level 3*, then **Save row**. The row settles into the list with a small *"Saved"* fade-in.
5. I repeat for more skills. I can also add several at once via a **+ Add many** modal that lets me check multiple skillsets with a default level.

*Editing requirements*
1. Each row has a level chip — I click it to change the minimum level inline; saves immediately.
2. The trash icon removes a requirement (with confirmation only if at least one member already meets that requirement).

**UX Expectations**
- Duplicates (same skillset twice) are blocked — the dropdown removes already-added skillsets.
- The list shows, per requirement: **Skillset · Min level · # members meeting · gap indicator** (computed from PRJ-06 dashboard).
- For CLOSED / ARCHIVED projects, the entire tab is read-only with a banner: *"This project is {status}. Edit requires reopening."*
- All changes write to audit log: `project_skill_requirement_add / update / remove`.

---

### PRJ-03 · Allocate Members to Project

**As a** Manager (own project) or Admin
**I want to** assign people to a project with a role and dates
**So that** I have a clear picture of who's working on what.

**User Journey**

*Adding a member*
1. On the project detail, I open the **Members** tab.
2. I click **+ Allocate member**.
3. A modal opens:
   - **User** — searchable dropdown showing avatar, name, current project allocations, and a *skill-match badge* (e.g., *"Meets 3/4 required skills"*) so I see fit at a glance.
   - **Project role** — free text (e.g., *"Frontend Lead"*); recent roles auto-suggest.
   - **Join date** (defaults to today)
   - **Out date** (optional, must be ≥ join date and ≤ project end date if set)
4. **Allocate** → toast *"{Name} allocated to project."*

*Editing or removing a member*
1. Each member row has **⋯ → Edit role/dates** and **⋯ → Remove from project**.
2. *Edit* lets me change project_role or out_date inline.
3. *Remove* sets out_date = today, with a confirmation: *"Remove {Name}? Their history on this project is preserved."*

**UX Expectations**
- Adding to a **CLOSED** or **ARCHIVED** project is blocked everywhere: the button is disabled with a tooltip, and any API attempt returns a friendly 422.
- The user-search dropdown excludes users already allocated to *this* project.
- If a user is allocated to multiple active projects, that's allowed — but the dropdown shows it as a soft warning: *"Currently on 2 projects (50% utilization)."*
- The "skill-match badge" comes from comparing user's verified skill levels (manager-score precedence) against the project's required skills.
- Removing a member is **soft** (out_date set) — their work history stays attached for audit and reporting.

---

### PRJ-04 · User View — My Projects

**As any** authenticated user
**I want to** see the projects I'm working on
**So that** I know my current and recent allocations without asking my manager.

**User Journey**
1. From my dashboard or profile, the **My Projects** section shows a list of cards.
2. Each card shows: **Project name · Customer · Status · My role · Join date · (Out date if set)**.
3. Sections: **Current** (no out_date or out_date in future), **Past** (out_date in the past), separated visually.
4. Clicking a card opens the project detail with my access scope (I can see members and skill requirements but not edit).

**UX Expectations**
- Empty state: *"You're not allocated to any projects yet. Your manager will add you when it's time."*
- The status chip color matches the global convention (Planning/Active/Closed/Archived).
- Sensitive fields like other members' salaries or private notes are never exposed here.
- Past projects collapse by default if the list is long; expandable on click.

---

### PRJ-05 · View Project Members

**As a** member of a project (or Manager/Admin)
**I want to** see who else is on the team
**So that** I know who to collaborate with.

**User Journey**
1. On the project detail, I open the **Team** tab.
2. I see avatars + names + project roles + join dates in a grid.
3. A small header banner: *"You're seeing this team because you're allocated to this project."* (for users only — managers/admins don't need this).
4. Clicking a member card opens a read-only profile peek (name, avatar, position, role on this project).

**UX Expectations**
- Personal contact info (email, phone) is **not** shown to peer users — only Manager/Admin see those columns.
- Out-dated members appear at the bottom under a *"Past members"* expandable section, dimmed with their out_date displayed.
- USER who isn't a member of the project cannot reach this tab — the route returns 403 and falls back to the project list.

---

### PRJ-06 · Project Dashboard (Skill-Gap View)

**As a** Manager (assigned) or Admin
**I want to** see a real-time read of skill coverage on a project
**So that** I can identify gaps and re-allocate quickly.

**User Journey**
1. On the project detail, the **Overview** (default) tab shows:
   - **Status banner** (current status + a small action menu)
   - **Stat tiles**: Member count · Active member count (no out_date) · Skill requirements · Open gaps
   - A **Required Skills table** with columns:
     - **Skillset**
     - **Min level required**
     - **Members meeting level** (e.g., *3 / 5*) with a colored progress chip:
       - Green: ≥100% of members meet the level
       - Amber: 50–99%
       - Red: <50% or zero
     - **Quick action**: a 🔍 icon → expand a panel listing each member with their current verified score for that skillset (color-coded).
2. From the expanded panel, I see suggestions: *"Bring in Linh (React · 4) or assign learning material to An (React · 2)."*

**UX Expectations**
- Manager score precedence applies: the dashboard uses `manager_score` when present, falling back to `self_score`. A small badge shows which source was used.
- The dashboard recomputes on every load (not just project events) so a fresh self-assessment by a member updates the picture immediately.
- For CLOSED/ARCHIVED projects, the dashboard becomes a historical snapshot at the moment of closure, with a banner: *"This view reflects the team at closure."*
- Empty states:
  - No requirements yet: *"Add skill requirements to see coverage and gaps."* with a CTA to PRJ-02.
  - No members yet: *"Allocate members to see who's meeting the bar."*

---

### Cross-Cutting UX Principles for PRJ

| Principle | What it looks like |
|---|---|
| **Lifecycle clarity** | Status chips share one color language across the app. Transitions explain consequences before they happen. |
| **Status-gated actions** | CLOSED / ARCHIVED projects disable destructive or additive actions with clear tooltips, not silent failures. |
| **Skill-aware allocation** | Member-pick dropdowns show a live skill-match badge against project requirements so allocation isn't a guess. |
| **Manager score precedence** | Any skill-meets-level computation uses manager score with self as fallback; the source is surfaced as a badge. |
| **Soft over hard** | Removing a member sets `out_date`; deleting a project is admin-only soft delete with restore window. History is sacred. |
| **Scope discipline** | Users see only their own allocations and only project teams they're in. Managers see their projects; admins see all. URL guessing returns 403. |
| **Live, computed dashboards** | The skill-gap view always reflects the latest assessments — no staleness, no "refresh to recalculate" friction. |
| **Audit everywhere** | All writes (CRUD, status change, member add/remove, requirement edits) hit the audit log with old → new diffs. |
| **Empty states with paths forward** | Every list and tab has a contextual empty state plus a CTA pointing to the right next step. |
| **Localized & TZ-aware** | Dates render in the viewer's TZ with a UTC tooltip; status labels respect the user's language (vi/en). |

---
