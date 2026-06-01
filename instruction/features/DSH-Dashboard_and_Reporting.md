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

# DSH · Dashboard & Reporting
---

## User Cases & User Experience

> Companion to the technical contracts above. Each DSH sub-feature is restated as a user story plus the expected user journey and UX behavior.

The Dashboard & Reporting domain has three audiences: **individuals** who want a quick read on their own growth, **managers/admins** who need team-level visibility and exports, and **everyone** who occasionally wants a portable snapshot (PDF/Excel).

---

### DSH-01 · Personal Dashboard

**As any** authenticated user
**I want** a single landing page that summarizes my skills, gaps, and to-dos
**So that** I know what to focus on without clicking through five different pages.

**User Journey**
1. After login I land on `/dashboard` (USER role; ADMIN/MANAGER have their own dashboard pages, but this view is also reachable for them).
2. The page is laid out in four zones:
   - **Header strip** — *"Hi {First name}, here's where you stand."* with my position and team chips.
   - **Skills Radar** (center-left, ~½ width) — a radar/spider chart with one axis per skill I've been assessed in. Two overlaid polygons:
     - 🟦 light blue = self score
     - 🟩 green = manager score (only drawn where set)
     - 🔘 dotted ring = my position's required level for each axis
   - **Top Skills** (top-right) — up to 5 chips, sorted by manager-score-with-self-fallback, showing `Skill · L4`.
   - **Focus Skills** (bottom-right) — up to 5 chips of skills with score ≤ 2 **or** below my position's required level. Each chip shows the gap badge (HIGH/MEDIUM/LOW) and links straight to the assessment slide-over (SKL-05).
   - **To-do widget** (bottom-left) — a stacked list of incomplete document assignments and pending development goals, sorted by closest deadline first. Each row has a quick action (📂 *Open document* / 🎯 *Open goal*).
3. Hovering an axis on the radar shows: *"React — Self: 4 · Manager: 3 · Required: 4"*. Clicking opens the per-skill detail.

**UX Expectations**
- All numbers obey **manager-score precedence**; a small icon under each value indicates the source (self vs manager).
- Empty states for first-time users:
  - Radar: *"You haven't been assessed yet. Start with one of your position's required skills →"*
  - Focus skills: *"Nothing screams 'focus here'. Nice work!"*
  - To-do: *"You're all caught up. 🎉"*
- The page is read-only — every interactive element navigates to the canonical edit screen (assessment, goal, document) rather than editing inline.
- Charts are responsive and re-render on window resize.
- Loads in <500 ms (single API call to `/api/dashboard/personal`).
- Accessibility: the radar chart has an accompanying screen-reader table with the same data.

---

### DSH-02 · Team Skill Matrix

**As a** Manager or Admin
**I want** a grid view of who on my team can do what, at what level
**So that** I can plan staffing, identify gaps, and make calibration decisions in one place.

**User Journey**
1. From the sidebar I open **Team → Skill Matrix** (`/team/matrix`).
2. The page renders a grid:
   - **Rows** = team members (with avatar, name, position)
   - **Columns** = skillsets, grouped under their department headers (e.g., *Frontend → React, TypeScript, CSS*)
   - **Cells** = `manager_score / self_score` (e.g., `4 / 3`), color-coded by manager_score:
     - 1 ⚪️ light grey · 2 🔵 blue · 3 🟢 green · 4 🟡 yellow-green · 5 🟣 purple
     - **No assessment** = white cell with a faint dash
     - **Self only (no manager review yet)** = striped pattern
3. A sticky **filter bar** at the top lets me:
   - Pick a team (Admin sees all; Manager sees their own only)
   - Filter to a specific skillset (column shrink)
   - Set a **minimum level** — cells below threshold dim out
   - Search a member by name
4. At the bottom of each skill column, a **coverage row** shows the % of team members who meet the column's required level (color-coded green/amber/red).
5. Clicking any cell opens the SKL-06 review panel for that member × skill.

**UX Expectations**
- The grid uses sticky headers (top + first column) so the user can scan without losing context.
- For large teams (>30 members) the rows virtualize for smooth scroll.
- Keyboard navigation: arrow keys move the cell focus; **Enter** opens the review panel.
- Empty state (team has no members): *"This team has no members yet — add some to start building the matrix."*
- Empty state (members have no assessments): full-grid white with overlay *"No assessments captured yet. Start with the team's first self-assessment."*
- Scope discipline: Managers never see members of teams they don't manage. URL guessing returns 403.

---

### DSH-03 · Export Personal Profile PDF

**As any** user (or their Manager/Admin)
**I want to** download a printable PDF snapshot of a profile
**So that** I can attach it to a performance review, send it to HR, or read it offline.

**User Journey**
1. From `/profile` (own) or a team-member detail page (Manager/Admin), I click **⬇ Export PDF**.
2. A small popover offers options:
   - **Include sections**: ☑ Skills · ☑ Radar chart · ☑ Goals · ☐ Assessment history (default off to keep it short)
   - **Cover page**: ☑ Yes (default) — shows logo, name, position, team, date generated.
3. **Generate** → a loading toast: *"Building your PDF…"* (≤5 seconds).
4. The browser downloads `profile-{username}-{YYYYMMDD}.pdf`.
5. The PDF opens to a clean, branded layout: cover page, then radar chart rendered as an image, then a clean tabular skills list, then goals, then optional history.

**UX Expectations**
- The PDF is **always read-only and frozen at the moment of export** — a footer reads *"Generated on {date} by {actor name}. Skill levels may have changed since."*
- File size budget: ≤2 MB for a typical profile.
- Manager/Admin exports of someone else's profile are audit-logged (`profile_pdf_exported`, `subject_user_id`).
- The chart image embedded must be a vector / high-DPI render so it stays crisp when printed.
- The PDF respects the user's UI language: Vietnamese labels for `vi`, English for `en`.

---

### DSH-04 · Export Team Matrix Excel / CSV

**As a** Manager or Admin
**I want to** dump the team matrix to a spreadsheet
**So that** I can do offline analysis, share with HR, or build custom pivots.

**User Journey**
1. On `/team/matrix`, I click **⬇ Export**. A small popover appears with format options: **XLSX** (default) or **CSV**.
2. The active filters and team selection are applied to the export — what I see is what I get.
3. **Download** → the file downloads as `team-{team-name}-skill-matrix-{YYYYMMDD}.xlsx`.
4. The file opens with:
   - Sheet 1: **Matrix** — rows = members, columns = skillsets (grouped by department); cells = `manager_score / self_score` (or just the effective score, depending on options).
   - Sheet 2: **Legend** — color codes, score scale, generated metadata (date, actor, scope).
   - For CSV, only Sheet 1 content is exported as one flat file.

**UX Expectations**
- Exports >5,000 rows stream in the background, with an *"Email me when ready"* option for very large pulls.
- The header rows are bold and the first column is frozen for usability when opened in Excel.
- Scope discipline mirrors DSH-02: Manager exports only their own team(s).
- Audit-logged with team_id, format, row count.

---

### DSH-05 · Completion Rate Report

**As a** Manager or Admin
**I want to** see how my team is doing on assigned upskill documents
**So that** I can spot stalled learners and recognize good progress.

**User Journey**
1. From the dashboard, the **Learning Progress** widget shows a stat tile (team average) plus a small bar chart preview.
2. Clicking **View full report** opens `/reports/completion-rate?team_id=…`.
3. The page renders:
   - **Top stats**: Team Average · Total Assignments · Completed · Overdue
   - **Member table**: avatar · name · total assigned · completed · in-progress · not-started · overdue · **% completed** (progress bar) · Quick actions (**Remind · View details**)
4. Default sort: by % completed ascending — the people who need attention float to the top.
5. Date-range filter at the top (default: last 30 days). Changing it recomputes the stats in place.
6. Expanding a row shows the member's individual assignments and statuses (read-only here; edits happen in DOC features).

**UX Expectations**
- A **Send reminder** button uses the DOC-07 endpoint and is governed by the 48-hour cooldown rule.
- Overdue counts have a small red badge; rows with overdue items get a subtle left red border.
- The same widget powers the DOC-06 dashboard — they share data and view code.
- Empty state: *"No assignments yet. Start by assigning a document to a team member."* with a link to the library.
- For Admins, an additional **Team** filter at the top lets them flip between teams without leaving the page.

---

### DSH-06 · Trend Analysis *(Phase 2)*

**As any** user (own) or Manager/Admin (team/member)
**I want to** see how a skill score has changed over time
**So that** I can recognize growth or detect stagnation.

**User Journey**
1. From a profile page (own or team member) I open the **Trends** tab.
2. The view shows a **line chart**:
   - X-axis: date
   - Y-axis: score (1–5)
   - One series per skillset (limited to 5 visible at once to keep it readable; a chip toggle lets me show/hide series)
   - Solid line = manager_score · dotted line = self_score
3. A **date-range picker** at the top defaults to *"Last 6 months"*. Presets: 3M / 6M / 1Y / All.
4. If the chosen range contains <3 months of history, the chart shows an empty overlay: *"Not enough history yet — trends need at least 3 months of data."* (matches the API's 400 message).
5. A **skillset filter** lets me narrow to a single skill for a clean chart.
6. Hovering a point shows: *"2025-03-12 · React · Self: 3 · Manager: 4"* and the actor who made the change.

**UX Expectations**
- The trend view is **opt-in per page** — the chart only loads when the tab is opened, not on every dashboard load.
- Data points connect with smoothed lines but mark each actual assessment as a dot so users can see the granularity.
- Comparison overlay: a Manager can toggle *"Compare with team average"* to plot the team's average alongside an individual's line.
- Scope discipline: a User never sees another user's trend; a Manager sees only their team; URL guessing returns 403.
- Phase 2 only — visible in the UI as a *"Coming soon"* card on dashboards if disabled, or fully active when the feature flag is on.

---

### Cross-Cutting UX Principles for DSH

| Principle | What it looks like |
|---|---|
| **One source of truth** | Manager score precedence applies everywhere — radar, matrix, exports, reports. The source (self vs manager) is always indicated. |
| **Read-only by design** | Dashboards and reports never let you edit data inline — they link to the canonical edit surface (assessments, goals, documents). |
| **Frozen exports** | PDF/Excel snapshots are timestamped and footer-labeled so no one mistakes them for live data. |
| **Scope discipline** | Users see only their own data; Managers see their team(s); Admins see all. URL guessing always returns 403. |
| **Empty states with paths forward** | Every chart/table has a contextual empty state that points to the right next action. |
| **Performance budget** | Dashboards target a single API call and <500 ms render; large exports degrade gracefully (background job + email). |
| **Accessible visuals** | Every chart has an equivalent screen-reader-friendly table; color is never the sole signal (level numbers always visible). |
| **Localized & TZ-aware** | All labels respect the user's UI language; all timestamps render in viewer's local timezone with a UTC tooltip. |
| **Audit trail** | Profile and matrix exports are audit-logged with actor + scope, so sensitive snapshots are traceable. |
| **Predictable filters** | Filter state is reflected in the URL so dashboard and report views can be bookmarked or shared. |

---