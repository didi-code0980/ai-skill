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

> Companion to the technical contracts above. Each DOC sub-feature is restated as a user story plus the expected user journey and UX behavior.

The DOC domain has two clear audiences: **curators** (Admin/Manager) who maintain the document library and assign learning, and **learners** (every user) who consume what's been assigned to them.

---

### DOC-01 · Document Library CRUD

#### User Story A — Browse the Library

**As any** authenticated user
**I want to** browse the upskill library and find relevant material
**So that** I can study on my own initiative, not just what I'm assigned.

**User Journey**
1. From the sidebar I click **Library** → I land on `/documents`.
2. The page shows a grid of document cards: **type icon** (📄 PDF · 🔗 Link · 🎬 Video) · **title** · **skillset chips** · **created by** · **last updated**.
3. The top toolbar has a search box (title + description), a **Type** filter (All / PDF / Link / Video), and a **Skillset** multi-select.
4. Clicking a card opens a detail view: full description, creator, related skills, and **View / Download** action.
5. Pagination at the bottom (20 / page; max 100).

**UX Expectations**
- Search is debounced (~300 ms) and updates the URL query string so a filtered view is shareable.
- Empty state: *"No documents match your filters. Try clearing them."*
- Soft-deleted documents are hidden by default; an admin sees a **Show deleted** toggle.

---

#### User Story B — Curate a Document (Admin, or Manager for their own)

**As an** Admin or Manager
**I want to** add and maintain learning material
**So that** my team has a curated, trusted library.

**User Journey**

*Create*
1. From `/documents`, I click **+ New document** (top-right).
2. A slide-over opens with:
   - **Type toggle**: 📄 PDF / 🔗 Link / 🎬 Video — the form below adapts based on type.
   - **Title** (required, 3–200 chars)
   - **Description** (optional)
   - **PDF** type: drag-and-drop zone (max 20 MB). After upload, a thumbnail and file size appear.
   - **Link / Video** type: a **URL** field with live preview (favicon, title) when valid.
   - **Skillset tags**: multi-select tree (Career > Department > Skillset) — *required, at least one.* A **✨ Auto-detect** action calls AI-04 if Claude is up.
3. **Save** → toast *"Document added."* → the new card appears at the top of the library.

*Edit / Delete*
- Each card has a **⋯** menu: **Edit · Assign · Delete**.
- A Manager only sees Edit/Delete on documents they created.
- Delete is soft (`deleted_at`) and reversible by admin within 30 days.

**UX Expectations**
- Switching the type after upload warns: *"Switching to Link will remove the uploaded file."*
- PDF upload shows a progress bar; failure leaves the previous file intact.
- Editing is in-place — no full-page reload.
- URL validation: blocks obvious junk (`javascript:`, missing scheme) with a friendly error.

---

### DOC-02 · Assign Document to Employee

**As an** Admin or Manager
**I want to** assign a single document to a specific employee with an optional deadline
**So that** I can target individual learning needs (e.g., gap closure).

**User Journey**
1. From the document detail page (or library card's **⋯** menu), I click **Assign**.
2. A modal opens:
   - **Assignee** — searchable user picker. For Manager, scope is auto-restricted to own team; for Admin, all users.
   - **Deadline** (optional, date picker; defaults to *"No deadline"*).
3. The picker shows each candidate's avatar, name, position, and *"x docs already assigned"* so I avoid over-loading.
4. **Assign** → toast *"{Document title} assigned to {Name}."* → modal closes.
5. The assignee receives an in-app **and** email notification (this notification always fires, regardless of their email-preferences toggle).

**UX Expectations**
- A user cannot be assigned the same document twice while it's still `NOT_STARTED` or `IN_PROGRESS`; the picker shows a *"Already assigned"* badge and disables the row.
- Deadline must be ≥ today.
- Assigning to a `LOCKED` or `DELETED` user is blocked with an inline message.
- All assignments are audit-logged (`document_assigned`, `actor`, `recipient`, `deadline`).

---

### DOC-03 · Assign Document to Team

**As a** Manager (own team) or Admin
**I want to** assign a document to an entire team in one action
**So that** I can roll out shared learning (e.g., onboarding, security training).

**User Journey**
1. From the document page, I click **Assign → To team**.
2. A modal opens:
   - **Team** — searchable dropdown (Manager sees own teams; Admin sees all).
   - **Deadline** (optional).
   - A preview line: *"This will create assignments for 12 active members."*
3. If any member already has this document as an open assignment, a soft warning explains: *"3 members already have this open — they will be skipped."* (no duplicates created).
4. **Assign** → toast *"Document assigned to 9 members ({count} skipped)."* → all recipients get notifications.

**UX Expectations**
- The team list is filtered to **active** members only (excluding LOCKED/DELETED).
- Re-assigning the same document to a team a few months later (after most have completed) is allowed; only those without an open assignment receive a new record.
- The bulk operation is **idempotent** — re-running it doesn't double-assign.
- Audit log records one event with `assignments_created` count.

---

### DOC-04 · My Upskill List (Learning View)

**As any** authenticated user
**I want to** see what I've been asked to learn and what I've already done
**So that** I can focus on what's due next.

**User Journey**
1. From the sidebar I click **My Upskill** → I land on `/my-upskill`.
2. Two tabs at the top: **Pending** (default) and **Completed**.
3. Pending tab shows cards, sorted by deadline (overdue first, then upcoming, then no-deadline):
   - **Type icon · Title** (clickable, opens the document)
   - **Skillset chips**
   - **Deadline badge**: 🟢 future · 🟡 due in ≤3 days · 🔴 overdue · ⚪ no deadline
   - **Status chip**: NOT_STARTED · IN_PROGRESS
   - **Assigned by** (manager name) and **Assigned on** date
   - Actions: **View / Download · Mark as In Progress · Mark as Complete**
4. Completed tab shows the same card layout, dimmed, with a **Completed on** date.
5. A summary header bar above the cards: *"4 pending (1 overdue) · 12 completed"*.

**UX Expectations**
- Cards are responsive: 3 columns desktop, 2 tablet, 1 mobile.
- Overdue cards have a subtle red left border to draw the eye.
- Clicking **View** for a PDF opens it in a new tab; for a link/video, it opens externally.
- Empty states:
  - No pending: *"You're all caught up! 🎉"*
  - No completed: *"Once you finish something it'll show up here."*
- The view is strictly own-only — a user can never see another user's assignments here.

---

### DOC-05 · Update Assignment Status

**As an** assigned user
**I want to** mark a document as in-progress or complete
**So that** my manager can see my progress without me messaging them.

**User Journey**
1. On a pending card, I click **Mark as In Progress** → the status chip flips to **IN_PROGRESS** with a brief highlight; toast *"Marked as in progress."*
2. When I finish, I click **Mark as Complete** → a confirmation modal *"Confirm you've completed '{Title}'?"* (light-touch friction to avoid mis-clicks).
3. On confirm, the card animates from the Pending tab to the Completed tab. `completed_at` is set to now.
4. A subtle toast: *"Nice work — completed."*

**UX Expectations**
- Status transitions are restricted to: NOT_STARTED → IN_PROGRESS → COMPLETED. Going back is not allowed in v1 — a typo can be fixed only via the manager.
- The status change is audit-logged (`assignment_status_change`).
- Marking complete does **not** automatically update any skill assessment — that's a deliberate human action (see SKL-05). A small hint after completion: *"Want to rate your skill on this topic?"* with a link to the assessment flow.

---

### DOC-06 · Team Learning Progress Dashboard

**As a** Manager or Admin
**I want to** see who on my team is keeping up with assigned learning
**So that** I can spot blockers and recognize good progress.

**User Journey**
1. From the team dashboard or `/dashboard/completion-rate`, I see a widget titled **Learning Progress**.
2. A top stat tile shows the **team average completion** (e.g., **74%**) with a trend arrow vs. last month.
3. Below, a table rows per member:
   - Avatar · Name · **Assigned** count · **Completed** count · **Progress bar** (% completed) · **Overdue** count (red badge if >0) · Actions (**Send reminder · View details**)
4. The table sorts by progress ascending by default (the people who need help float to the top).
5. Clicking a row expands an inline list of the member's pending and overdue assignments.

**UX Expectations**
- Filtering by team (for Admin) and by date range (e.g., *"Assignments in last 30 days"*) is available.
- The widget is read-only — actions live in the row menu, not on hover-everywhere.
- Empty state: *"No assignments yet — start by assigning a document to a team member."*
- Scope discipline: Manager sees only their team(s); Admin sees all teams via the filter.

---

### DOC-07 · Send Learning Reminder

**As a** Manager or Admin
**I want to** nudge an employee who's behind on learning
**So that** they know it's noticed and can prioritize accordingly.

**User Journey**

*Single reminder*
1. From the progress table, I click **Send reminder** on a member's row.
2. A small confirmation popover appears:
   - *"Send a reminder to {Name}?"*
   - Default scope: *"All incomplete assignments"* (3 items shown as preview).
   - Optional: pick a single document from a dropdown to remind only about that one.
3. **Send** → toast *"Reminder sent."* → the member receives an in-app + email notification.

*Bulk reminder*
1. From the dashboard, I select multiple member rows (checkboxes) → **Send reminder to selected** appears in a sticky action bar.
2. Same confirmation pattern, with a summary: *"Send reminders to 6 members about all incomplete assignments?"*

**UX Expectations**
- A cooldown prevents nag-spamming: the same user can't be reminded about the same document more than once every **48 hours**. The button is disabled with a tooltip: *"Reminded 6 hours ago — try again later."* This rule is enforced server-side.
- Reminders are always logged as audit events (`assignment_reminded`) so a paper trail exists.
- The email uses the `LEARNING_REMINDER` template configured in CFG and respects the user's UI language.
- If the user has zero pending assignments, the reminder button is hidden (no false nudges).

---

### Cross-Cutting UX Principles for DOC

| Principle | What it looks like |
|---|---|
| **Library is shared, ownership matters** | Everyone can read the library; only the creator (or Admin) can edit/delete a document. Manager-created docs stay editable by that manager. |
| **One assignment per (doc, user) while open** | Re-assigning a doc that's still pending is a no-op with a clear message — no duplicates, no surprises. |
| **Deadlines are visual, not gates** | Overdue badges draw attention but never block; the user can still mark complete after the deadline (with the date preserved). |
| **Notifications respect intent** | Assignment notifications always fire (it's work assignment, not optional). Reminders respect a 48 h cooldown to avoid pestering. |
| **Soft delete everywhere** | Documents soft-delete; assignments stay in history; an admin can restore within 30 days. Nothing destructive without recovery. |
| **Scope discipline** | A Manager only assigns/reminds within their team. A user only sees their own assignments. URL guessing returns 403. |
| **Audit by default** | Create, edit, delete, assign, status change, reminder — all hit the audit log with actor + diff. |
| **Empty states with paths forward** | Every list (library, my-upskill, dashboard) has a contextual empty state plus a CTA. |
| **Skill-aware** | Skillset tags connect documents to gap analysis (AI-02) and learning paths (AI-03) — making the library more than a file dump. |
| **Localized & TZ-aware** | Deadlines render in viewer's TZ; type/status chips and notifications respect user language (vi/en). |

---