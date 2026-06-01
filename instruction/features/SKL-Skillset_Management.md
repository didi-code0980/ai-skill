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

---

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

> Companion to the technical contracts above. Each SKL sub-feature is restated as a user story plus the expected user journey and UX behavior.

The Skillset domain has a strict hierarchy: **Career → Department → Skillset → Assessment / Goal**. Admins curate the taxonomy; Users self-assess; Managers review and coach.

---

### SKL-01 · Career CRUD

**As an** Admin
**I want to** define the top-level career tracks (e.g., Engineering, Design, Operations)
**So that** every department and skillset rolls up to a clear discipline.

**User Journey**
1. From the admin sidebar I click **Skills → Careers** → I land on `/admin/skills/careers`.
2. The page shows a simple table: **Name · Description · # Departments · Actions**, plus a top-right **+ New career** button.
3. I click **+ New career** → an inline row (or modal) appears with **Name** and **Description**.
4. I type *"Engineering"* and a short description, then **Save**. A new row appears with `# Departments = 0` and a toast: *"Career created."*
5. Hovering a row reveals **Edit** and **Delete** icons.
6. Trying to delete a career that already has departments shows a blocking dialog:
   *"Can't delete 'Engineering' — it still has 3 departments. Remove or move them first."* with a **View departments** shortcut.

**UX Expectations**
- Name must be unique; duplicates show an inline error.
- Description supports 0–500 chars; long text truncates with an expand-on-click in the table.
- A search box filters by name as I type.
- Soft-deletes go to a *"Show deleted"* toggle so an admin can restore mistakes within 30 days.

---

### SKL-02 · Department CRUD

**As an** Admin
**I want to** create departments under a career
**So that** I can group related skillsets meaningfully (e.g., Engineering → Frontend).

**User Journey**
1. I open `/admin/skills/departments`.
2. The page shows a **Career** filter dropdown at the top (default *"All careers"*).
3. The table lists departments with columns: **Name · Career · Description · # Skillsets · Actions**.
4. I click **+ New department**, fill **Name**, **Description**, choose a **Career** from a searchable dropdown, then **Save**.
5. Deleting a department with skillsets attached fails with the same blocking pattern as SKL-01.

**UX Expectations**
- I can group the list by Career (toggle) so departments collapse under their parent.
- Moving a department to a different Career is allowed via Edit, but a confirmation warns that this affects breadcrumb display for all child skillsets.
- The Career dropdown shows the live list (no stale cache) — newly-created careers appear immediately.

---

### SKL-03 · Skillset CRUD

**As an** Admin
**I want to** define skillsets with clear level descriptions
**So that** employees and managers rate skills against the same yardstick.

**User Journey**
1. I open `/admin/skills/skillsets`.
2. The top of the page shows a **breadcrumb tree**: *"All Careers > All Departments > All Skillsets"* with dropdowns at each level.
3. The table lists skillsets: **Name · Department · Career · Last updated · Actions**.
4. I click **+ New skillset** → a slide-over opens with:
   - **Name** (required, unique within department)
   - **Description**
   - **Department** (searchable dropdown grouped by Career)
   - **Level descriptions** — five labeled text areas:
     - *Level 1 — Novice*: what a Level 1 looks like
     - *Level 2 — Basic*
     - *Level 3 — Competent*
     - *Level 4 — Proficient*
     - *Level 5 — Expert*
5. As I type each level, a side preview shows how it will appear to a user during self-assessment (so I write descriptions the way users will read them).
6. **Save** → toast *"Skillset created."* → the new row appears under the right department.
7. Deleting a skillset that has assessments or document tags shows: *"Can't delete — 14 assessments and 3 documents reference this skillset."*

**UX Expectations**
- Level descriptions are required (all five) — empty fields block save.
- A character counter (0–500) per level keeps copy concise.
- Editing level descriptions later does not retroactively change historical assessments; a banner reminds the admin: *"Changing level definitions affects future assessments only."*
- Bulk operations (move multiple skillsets to a new department) are out of scope for v1 — single-row edit only.

---

### SKL-04 · Import / Export Skillsets

**As an** Admin onboarding a new client or migrating data
**I want to** bulk-load the entire Career/Department/Skillset taxonomy from a spreadsheet
**So that** I don't have to click through hundreds of forms.

**User Journey**

*Export (always available)*
1. On `/admin/skills/skillsets`, I click **⤓ Export**.
2. The browser downloads `skillsets-YYYYMMDD.xlsx` with columns: `career_name, department_name, skillset_name, description, level_1, level_2, level_3, level_4, level_5`.
3. I open it in Excel/Sheets, edit freely, and save.

*Import*
1. I click **⤒ Import** → a slide-over opens with a drag-and-drop zone.
2. I drop the `.xlsx` file. A live preview shows the first 10 rows and flags problems (missing columns, blank required fields).
3. I click **Run import**. A progress bar runs while the server upserts rows.
4. On completion, a **summary modal** appears:
   ```
   ✓ Created: 18 skillsets
   ↻ Updated: 7 skillsets
   ⚠ Skipped: 3 rows (see details)
   ```
5. The errors list each problematic row with its number and reason (e.g., *"Row 12: department_name is required"*).
6. **Done** closes the modal; the skillsets table refreshes.

**UX Expectations**
- A downloadable **template file** (one click) so admins always start from a valid header row.
- Upserts are by `(career_name, department_name, skillset_name)` triple — case-insensitive trim.
- Missing Career or Department rows are *auto-created*; the summary calls this out: *"Auto-created 2 new careers and 1 new department."*
- File >5 MB or >10,000 rows is rejected up front with a friendly error.
- Audit log records the import as one event with the file name and totals.

---

### SKL-05 · Self-Assessment

**As any** user
**I want to** rate my own skills honestly
**So that** my manager and I have a shared starting point for development.

**User Journey**
1. From the dashboard or profile, I click **My Skills → Assess a skill**.
2. A skillset picker opens, organized as Career → Department → Skillset (collapsed by default; I can also search).
3. I pick *"React"*. A **Self-Assessment slide-over** opens:
   - The skillset name and description at the top.
   - A **1–5 slider** (or 5 large radio chips).
   - As I move/click a level, the corresponding `level_description` text appears below in a highlighted card so I read what that level means before committing.
   - An **optional note** field with placeholder *"Add evidence or context (links, projects)…"*
   - A subtle **🤖 Start AI Assistant** button (calls AI-05 — out of SKL scope) to help me decide.
4. I pick Level 3, write a short note, click **Save**.
5. Toast: *"Self-assessment saved."* The slide-over closes. The skill now shows up in my profile's Skills tab with *"Self: 3"*.
6. If I revisit the same skill, the slider is pre-loaded at my last self-score and my previous note. Saving again logs a change to the history.

**UX Expectations**
- Manager score is **never** editable here — it's shown as read-only with *"Pending review"* if absent.
- The note field is 0–1000 chars with a live counter.
- The slide-over can be opened from many places: skill list, dashboard CTA, profile Skills tab.
- The whole flow is fully keyboard-accessible: arrows move the slider, `Enter` saves.
- If the user has never been assessed in any skill, the skill picker shows an empty state with *"Start with one of the skills your position expects:"* and a list of position-required skillsets.

---

### SKL-06 · Manager Review Assessment

**As a** Manager
**I want to** review and ratify my team members' self-assessments
**So that** the team's skill matrix reflects validated reality, not just self-perception.

**User Journey**
1. I open **My Team → Skill Matrix** — a grid with team members as rows and skillsets as columns.
2. Each cell shows two compact numbers: **self / manager** (e.g., `4 / —` meaning self=4, manager not yet set). Color-coding:
   - Grey: not assessed
   - Blue: self only
   - Green: self & manager agree
   - Amber: 1-point gap
   - Red: 2+ point gap
3. I click any cell → a **Review panel** slides in from the right showing:
   - Member name + position
   - **Self score** (read-only) + their note + last update
   - **Manager score** input (1–5 slider) + level-description preview
   - **Manager note** field
   - History snippet ("Last reviewed 2025-04-12 by you")
4. I pick a manager score, optionally write a note, click **Save review**.
5. The cell color updates instantly. The user receives an in-app + email notification: *"{Manager Name} reviewed your React assessment."*
6. If the user later updates their self-score, the cell highlights with a small indicator until I re-review.

**UX Expectations**
- I can navigate cells with arrow keys; `Enter` opens the review panel for the focused cell.
- The panel supports **"Save & next member"** to speed up batch reviews of the same skillset across the team.
- Managers can only open cells for *their own* team — backend enforces this, and the UI hides other teams entirely.
- Manager score precedence is reflected in any aggregate score view: where the manager score is set, it wins; otherwise self-score is used (per the global rule).

---

### SKL-07 · Assessment Change Log

**As the** owner of an assessment, **their Manager**, or **an Admin**
**I want to** see exactly how a skill score evolved over time
**So that** I can spot calibration issues, prepare for performance reviews, or settle disputes.

**User Journey**
1. From the assessment slide-over (self or manager view), I click **Change History** (collapsible section, default collapsed).
2. A timeline appears, newest first:

   ```
   2025-05-10 · Tran Linh (Manager) · manager_score 3 → 4
   2025-04-22 · An Nguyen (Self)    · self_score 3 → 4 · note updated
   2025-03-02 · An Nguyen (Self)    · created (self=3, no manager)
   ```

3. Clicking an entry expands it to show old/new note diffs if relevant.

**UX Expectations**
- Read-only — no edits, no deletes, ever.
- Pagination defaults to 20 entries / page; older history loads on demand.
- Empty state: *"No changes yet — this assessment was just created."*
- Timestamps render in viewer's local timezone with a UTC tooltip.
- Privacy: a User never sees another User's assessment history; a Manager sees only their direct team; Admin sees all.

---

### SKL-08 · Export Assessments

**As a** User, Manager, or Admin
**I want to** export assessment data to Excel
**So that** I can do offline analysis, share with HR, or build custom reports.

**User Journey**

*User flow (own data)*
1. On my profile's Skills tab, I click **⤓ Export my skills**.
2. The file downloads instantly — one row per skillset I've been assessed in.

*Manager flow (team data)*
1. On my team's Skill Matrix page, I click **⤓ Export**.
2. A small popover lets me pick the **team** (if I manage more than one) and confirm.
3. File downloads with one row per (member × skillset).

*Admin flow*
1. From `/admin/skills/skillsets` or a dashboard report, I click **⤓ Export assessments**.
2. A filter dialog appears: **Team**, **User**, **Career**, **Department**, **Date range**.
3. I confirm filters → file downloads.

**UX Expectations**
- File name encodes the scope and date, e.g., `assessments-team-frontend-20250525.xlsx`.
- Columns: `employee_name`, `skillset`, `department`, `career`, `self_score`, `manager_score`, `assessed_at`.
- Scope enforcement is strict server-side: a USER cannot crank up `?team_id=` to grab a colleague's data — the API ignores any param they shouldn't have.
- Large exports (>5,000 rows) stream in the background and offer an email-when-done option.

---

### SKL-09 · Development Goals (User)

**As any** user
**I want to** set personal growth goals on specific skills
**So that** I track and complete deliberate practice instead of vague intentions.

**User Journey**

*Creating a goal*
1. From `/goals`, I click **+ New goal**.
2. A modal asks for **Skillset** (searchable, hierarchical) and **Target level** (1–5 chip selector). I optionally add a note.
3. The modal previews my **current level** based on existing assessment (or *"not yet assessed"*) so target-setting feels grounded.
4. Save → a goal card appears in **In Progress** with a progress bar: `current_level / target_level`.

*Working on a goal*
1. The cards show: skillset, target level, current level, suggested-by (if any), and the note.
2. As my self-assessment improves, the progress bar updates automatically.
3. If a goal was **suggested by my manager**, the card has an amber **"Suggested by Tran Linh"** ribbon and two buttons: **Accept** / **Reject** (see SKL-10).

*Completing a goal*
1. I click **Mark complete** → confirmation modal: *"Confirm you've reached Level 4 in React?"*
2. On confirm, the goal moves to **Completed** and a self-assessment for that skillset is auto-created/updated at the target level (logged in change history).

**UX Expectations**
- A goal targets a level **higher** than the current self-score; the form blocks lower targets with the message *"Goals should aim higher than your current level."*
- Filters at the top: **All / In Progress / Completed / Cancelled**.
- Empty state: *"You have no development goals yet — set your first to start growing!"*
- A user can edit `note` and `target_level` only while status is `IN_PROGRESS`; completed/cancelled goals are read-only.

---

### SKL-10 · Manager Suggest Goals

**As a** Manager
**I want to** propose growth goals to my team members
**So that** I can guide their development without dictating it.

**User Journey**
1. On the team Skill Matrix or member detail, I open a member's action menu and pick **Suggest goal**.
2. A modal opens pre-filled with the member's name, with fields for **Skillset**, **Target level**, **Note (why this matters)**.
3. The modal shows the member's current self/manager scores for the chosen skillset, so I propose something realistic.
4. **Send suggestion** → the member receives an in-app + email notification *"Tran Linh suggested a new goal: React Level 4."*
5. On their `/goals` page, the new card appears in **In Progress** with the manager-suggested ribbon and Accept/Reject buttons.

**UX Expectations**
- The Note field is **strongly encouraged** (soft-required) — the modal nudges *"A short reason helps the member buy in."* but doesn't block submit if empty.
- A manager cannot suggest a goal **at or below** the member's current verified level; the form catches that with a helpful message.
- Repeated suggestions for the same `(user, skillset)` while one is still pending are blocked: *"You already have an open suggestion for this skillset."*
- If the member **rejects**, the manager is notified and can see the rejection reason (if provided) — but cannot re-suggest the same skillset for 7 days (anti-nag rule).

---

### Cross-Cutting UX Principles for SKL

| Principle | What it looks like |
|---|---|
| **Taxonomy clarity** | Every skillset is shown in its breadcrumb: *Engineering > Frontend > React*. Users always know where a skill lives. |
| **Level descriptions front and center** | When rating a skill, the relevant `level_description` is always visible — never hidden behind a tooltip — so the rating is grounded. |
| **Manager score precedence** | Any aggregate display uses `manager_score` when present, `self_score` as fallback, with a small icon explaining the source. |
| **Append-only history** | Both assessments and goals keep a complete change log. Nothing is ever destructively edited. |
| **Scope discipline** | Users see only their own data; managers see only their team; admins see all. Enforced server-side; UI never surfaces forbidden links. |
| **Block delete, not edit** | Careers/Departments/Skillsets can be edited freely, but deletion is blocked while children exist — with a path to *go fix the children*. |
| **Confirmation matches risk** | Trivial actions (save score) save inline. Destructive actions (delete career, mark goal complete) require explicit confirmation. |
| **Bulk where it counts** | Import/Export support spreadsheet-driven setup. Single-item flows otherwise — no half-baked bulk operations. |
| **Empty states with CTAs** | Every list shows a next step when empty: "Start with a position-required skill," "Set your first goal," "Import skillsets." |
| **Localized & TZ-aware** | All level labels, status chips, and timestamps respect viewer's language (vi/en) and local timezone. |

---