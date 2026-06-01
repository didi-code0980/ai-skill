# Skill Matrix — System Overview & Feature Reference

> A user-focused map of every feature in the system, grouped by feature code.
> For technical contracts (endpoints, payloads, DB fields), see the per-feature files in `ai instruction/features/`.

# Tech Stack Reference

| Layer | Technology |
|---|---|
| Backend | Python · FastAPI (REST API) · SQLAlchemy 2.0 · Alembic |
| Database | MySQL / TiDB Cloud (driver: PyMySQL) |
| Auth | JWT (access token + refresh token) via PyJWT, bcrypt password hash via passlib |
| AI | Anthropic Claude API — model `claude-sonnet-4-20250514` (Anthropic Python SDK) |
| File Storage | Cloudflare R2 (r2.cloudflarestorage, S3-compatible) — static media: avatars, documents/PDFs |
| Frontend | React 18.3 + Vite 6 + TypeScript (SPA), pnpm · React Router v7 · shadcn/ui (Radix) + Tailwind CSS v4 + lucide-react · Recharts · React Hook Form · Motion · Sonner. Native `fetch` + React Context (no TanStack Query / Zustand / Zod). Bootstrapped from the Figma Make export; MUI 7/Emotion present but being phased out. |
| Email | SMTP (configurable via admin panel) |

---


# Design direction
Style: minimal + professional
Design direction: Retro-Futurism × Minimalism

Overall mood: 70s-80s terminal/console aesthetic, modernized — the feel of 
NASA Mission Control instrument panels, engineering blueprints, or a 
Bloomberg Terminal stripped down to its essentials. Every element must 
earn its place. No decoration for decoration's sake.

Color palette (strict — use only these four):
- '#023246 — deep navy: primary text, headers, primary buttons, data ink
- '#287094 — teal blue: the sole accent — links, active states, charts, 
                       highlighted figures, focus rings
- '#D4D4CE — warm gray: borders, dividers, secondary surfaces, muted text, 
                       backgrounds for disabled/input states
- '#F6F6F6 — off-white: page background (never pure #FFF)

Color rules:
- No gradients, no colored shadows, no overlays
- Trend up/down: use symbols (↑ ↓ + −) instead of red/green
- Status (if needed): teal for "active/positive", navy for "default", 
  gray for "muted/inactive" — no other colors

Typography:
- Body & UI: IBM Plex Sans or Space Grotesk (geometric, slightly technical)
- Numbers, labels, metadata, code, IDs, timestamps: IBM Plex Mono 
  (enable tabular figures so data aligns in columns)
- Headings: same family as body, weight 500 — never go heavier
- Sizes: 13-14px body, 11-12px mono labels, 22-32px metric numbers
- Letter-spacing slightly loose (0.02em) on mono labels for terminal vibe
- Avoid long ALL CAPS; only use it for short labels like "REV", "ID", "STATUS"

Structural language:
- Hairline 1px solid #D4D4CE borders — borders are a primary design element, 
  not just "boxing things in"
- Corner radius: 2-4px (near-square), no soft rounding
- No box-shadows; use borders to separate
- Grid is visible — align everything to a 4px or 8px system, elements 
  share vertical/horizontal axes
- Show technical metadata when it fits: version numbers, ISO timestamps, 
  coordinates, indices — e.g. "v.024 / 2026-05-28 / 14:32 UTC" in a corner
- Tabular numbers everywhere in tables and charts

Spacing & layout:
- Generous whitespace, moderate density — don't cram information
- Section dividers are thin full-width lines, not nested cards
- Inputs/forms: 1px border, white background (#F6F6F6 when disabled)

Iconography:
- Outline only, 1.5px stroke, sharp corners
- Lucide-react or Tabler outline
- No filled icons, no emoji
- Technical symbols are welcome: → ← ↗ ↘ × · ¶ §

Micro-interactions (if interactive):
- Hover: only border color shifts to navy — no glow
- Focus: 1px teal ring, 2px offset
- Transitions: snappy (100-150ms), never bouncy

References for spirit: Are.na, early Linear, Braun catalogs, NASA 
technical manuals, Otl Aicher's Lufthansa identity, terminal emulators 
like Warp or Ghostty in light mode.

Avoid: glassmorphism, neon, drop shadows, gradient meshes, 3D 
illustrations, emoji-as-UI, handwritten fonts, a second accent color.


---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Who Uses It (Roles)](#2-who-uses-it-roles)
3. [Feature Map](#3-feature-map)
4. [AUT · Authentication & Profile](#4-aut--authentication--profile)
5. [USM · User Management](#5-usm--user-management)
6. [SKL · Skillset Management](#6-skl--skillset-management)
7. [DOC · Upskill Document Management](#7-doc--upskill-document-management)
8. [TEM · Team Management](#8-tem--team-management)
9. [PRJ · Project Management](#9-prj--project-management)
10. [DSH · Dashboard & Reporting](#10-dsh--dashboard--reporting)
11. [CFG · App Configuration & Access Control](#11-cfg--app-configuration--access-control)
12. [AI · AI-Powered Features](#12-ai--ai-powered-features)
13. [Cross-Cutting Principles](#13-cross-cutting-principles)

---

## 1. System Overview

**Skill Matrix** is a web application that helps an organization see, develop, and deploy the skills of its people.

It answers four everyday questions:

- *"What can our people do, and how well?"* — captured through self-assessments, manager reviews, and a shared rating scale.
- *"Who's the right person for this project?"* — projects declare the skills they need, and the system surfaces the best-fit people.
- *"Where are our gaps, and how do we close them?"* — gap analysis, learning goals, and an upskill library turn weaknesses into a roadmap.
- *"How are we trending?"* — dashboards, exports, and AI features summarize growth, risk, and team capability over time.

The product blends **three audiences** in one app: employees who own their growth, managers who coach and staff, and admins who maintain the catalogue and the system itself. AI features are layered on top to accelerate the work — but every AI suggestion is a suggestion, never a decision.

---

## 2. Who Uses It (Roles)

| Role | Who they are | What they can do |
|------|--------------|------------------|
| **USER** | Regular employee | Manage own profile, self-assess skills, work through assigned learning, set personal goals, view their own projects and team peers. |
| **MANAGER** | Team lead / department head | Everything a USER can do, plus: review their team's assessments, suggest goals, curate and assign documents, run/manage projects, see the team skill matrix, use AI features scoped to their team. |
| **ADMIN** | System administrator | Full access: manage users, taxonomy (Career/Department/Skillset), positions, system configuration, all teams and projects, audit logs, and every AI feature. |

**Boundary rules in plain words**

- A Manager only sees their own team — never another manager's. (Admin can grant cross-team read for matching/AI features when needed.)
- A User only sees their own data — own profile, own assessments, own assigned documents, own projects, plus a *public* view of teammates (skills only, no contact info).
- Anyone reaching a page they shouldn't see gets a friendly **403** with a path back to their dashboard.
- Destructive actions are always **soft** (recoverable for ~30 days) and always **audit-logged**.

---



---

## 3. Feature Map

| Code | Feature group | Purpose |
|------|---------------|---------|
| **AUT** | Authentication & Profile | Sign in, manage own account, view team |
| **USM** | User Management | Admin onboarding, status, audit of user accounts |
| **SKL** | Skillset Management | Taxonomy, self-assessment, manager review, personal goals |
| **DOC** | Upskill Document Management | Library, assignments, learning progress |
| **TEM** | Team Management | Teams, members, manager notes, change history |
| **PRJ** | Project Management | Projects, skill requirements, allocations, skill-gap view |
| **DSH** | Dashboard & Reporting | Personal dashboard, team matrix, exports, trends |
| **CFG** | App Configuration & Access Control | Positions, rating scale, SMTP, templates, notifications, audit |
| **AI**  | AI-Powered Features | Matching, gap analysis, learning paths, JD scan, chat, and more |

Detailed contracts for each group live in `ai instruction/features/<code>-*.md`.

---

## 4. AUT · Authentication & Profile

> *Audience: every user. Goal: a friendly, secure way in — and a profile that feels personal.*

### Feature summary

A clean email/password sign-in with optional "remember me", silent token refresh so sessions don't expire mid-task, and a self-service forgot-password flow. Once logged in, every user has a profile page they own: avatar, name, phone, language and email preferences, and a history of their own skill assessments. They can also see who's on their team — names and skills only, no private contact info.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| AUT-01 | **Login** | *"I sign in with my email and password and land on a dashboard that matches my role."* |
| AUT-02 | **Logout** | *"One click from my avatar menu signs me out cleanly across tabs."* |
| AUT-03 | **Silent session refresh** | *"My session quietly renews while I work — I'm never bounced to login mid-form."* |
| AUT-04 | **Forgot password** | *"I get a reset link by email and set a new password without bothering the admin."* |
| AUT-05 | **Change password** | *"From Settings I rotate my password. First-login forces this before I can navigate anywhere else."* |
| AUT-06 | **View & update profile** | *"I see and edit my name and phone. Email, role, position, team are read-only."* |
| AUT-07 | **Upload avatar** | *"I drop a JPG/PNG/WebP photo, crop it, and my new avatar appears everywhere instantly."* |
| AUT-08 | **General settings** | *"I toggle email notifications and switch my language between English and Tiếng Việt."* |
| AUT-09 | **My assessment history** | *"I scroll a paginated table of every assessment I've had — self vs manager scores, dates, manager notes."* |
| AUT-10 | **View my team info** | *"I open the My Team tab to see teammates and their top skills — without seeing their phones or emails."* |

### What success looks like

- Login errors never reveal whether an email exists.
- The reset email works on mobile; password policy is shown as a live checklist.
- Saving settings is instant and gives a quiet "Saved" indicator, not a modal.
- Locked or deleted accounts are blocked at login with a clear message.

---

## 5. USM · User Management

> *Audience: Admin only. Goal: onboard, govern, and audit every account in the org.*

### Feature summary

A single admin console for browsing the user roster, creating new accounts (the temporary password is emailed, never shown on screen), locking or unlocking accounts on demand, soft-deleting departed employees with a 30-day restore window, and inspecting an audit trail of everything a user has done.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| USM-01 | **List users** | *"As Admin I search and filter every account by name, email, status, position, or date — and bookmark the URL of a filtered view."* |
| USM-02 | **View activity logs** | *"I open a user's Activity tab to see a timeline of every change they made, with inline diffs and IP details."* |
| USM-03 | **Lock / unlock account** | *"I lock a user when there's a security incident — they're signed out immediately. Unlock is a one-click reversal."* |
| USM-04 | **Soft-delete account** | *"When someone leaves I delete their account with a two-step type-to-confirm dialog. They vanish from rosters but their history is preserved."* |
| USM-05 | **Create new user** | *"I onboard a new hire in under a minute — fill name/email/role, the system emails them a temporary password and forces a password change on first login."* |

### What success looks like

- I can't lock or delete *my own* account by accident.
- Sensitive fields in audit diffs are auto-masked (`password_hash`, reset tokens).
- The list view's filter and search are reflected in the URL so I can share a view.
- Every USM action is in the audit log with my id and the diff.

---

## 6. SKL · Skillset Management

> *Audience: Admins curate; everyone assesses; Managers review and coach.*

### Feature summary

The skill taxonomy follows a strict three-level hierarchy — **Career → Department → Skillset** — with five named levels per skillset, each with its own description so everyone rates against the same yardstick. Employees self-assess; Managers review and ratify; both parties can attach notes. Personal **development goals** turn weaknesses into a tracked target; Managers can suggest goals to their team members. Every change is logged, and the whole catalogue can be bulk-imported or exported via Excel.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| SKL-01 | **Career CRUD** | *"As Admin I define top-level career tracks (Engineering, Design, Operations) — can't delete one that still has departments."* |
| SKL-02 | **Department CRUD** | *"As Admin I group skillsets under a department (e.g., Engineering → Frontend) so the catalogue stays readable."* |
| SKL-03 | **Skillset CRUD** | *"As Admin I create a skillset with five clear level descriptions so users know what '3 — Competent' actually means."* |
| SKL-04 | **Import / Export skillsets** | *"As Admin I download a template, edit a spreadsheet, and bulk-load 100 skillsets in one go — careers and departments auto-created if needed."* |
| SKL-05 | **Self-assessment** | *"As any user I rate a skill from 1 to 5; the matching level description is shown next to the slider so I can pick honestly."* |
| SKL-06 | **Manager review** | *"As Manager I open the team skill matrix, click any cell, and ratify or adjust the score — with my own note and a 'save & next member' shortcut."* |
| SKL-07 | **Assessment change log** | *"I see a read-only timeline of every score change on an assessment — actor, old → new, note diff."* |
| SKL-08 | **Export assessments** | *"I download my own skills (or my team's, if I'm a Manager; or anyone's, if I'm Admin) to Excel with the right scope enforced."* |
| SKL-09 | **Development goals (User)** | *"I set a goal like 'React Level 4' with an optional note; my progress updates automatically as my assessments improve."* |
| SKL-10 | **Manager suggests a goal** | *"As Manager I propose a goal with a 'why this matters' note; the user accepts or rejects from their goals page."* |

### What success looks like

- A user opening a self-assessment always sees the level description before they pick a score.
- `manager_score` always takes precedence over `self_score` in any aggregate display, with a small icon noting the source.
- Deletes are blocked while children exist — with a "go fix the children" link.
- Edits to level descriptions affect future assessments only (banner reminds the admin).

---

## 7. DOC · Upskill Document Management

> *Audience: Admin/Manager curate and assign; every user learns.*

### Feature summary

A shared library of upskill material — PDFs, links, videos — each tagged to one or more skillsets. Admins and Managers add and curate documents; Managers can only edit/delete what *they* created. Documents can be assigned to a single user or to a whole team with an optional deadline. Each user has a **My Upskill** page that surfaces what's pending and what's done. Managers see a team learning dashboard, and can send a polite reminder (capped at one per 48 hours per item, to avoid pestering).

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| DOC-01 | **Document library CRUD** | *"As Admin or Manager I add a PDF/link/video, tag it with one or more skillsets, and the library updates for everyone."* |
| DOC-02 | **Assign to an employee** | *"I assign a document to one person with an optional deadline; they get an in-app and email notification immediately."* |
| DOC-03 | **Assign to a team** | *"I assign one document to a whole team in a single action; members who already have it open are skipped, never double-assigned."* |
| DOC-04 | **My Upskill (learning view)** | *"I see what's pending (overdue first), what's complete, and the deadline color tells me what's urgent."* |
| DOC-05 | **Update assignment status** | *"I mark something In Progress when I start, and Complete when I finish — confirmation only needed for Complete."* |
| DOC-06 | **Team learning progress dashboard** | *"As Manager I see who's keeping up: a team average tile, a per-member completion bar, and a 'send reminder' shortcut."* |
| DOC-07 | **Send learning reminder** | *"I nudge one person or many; a 48-hour cooldown prevents nag-spam; every reminder is audit-logged."* |

### What success looks like

- The same document can't be assigned twice while still open.
- Overdue cards get a red badge — but the user can still mark complete after the deadline; the date is preserved.
- Marking a doc complete does **not** auto-update any skill score (that's a deliberate human action) — but the UI nudges *"Want to rate your skill on this topic?"*.

---

## 8. TEM · Team Management

> *Audience: Admin and Manager — but the read-only "my team" view is for everyone.*

### Feature summary

Teams are the unit of management. Admins create teams and assign managers; Managers run their own team — adding members, updating their positions, recording private notes for 1:1 prep. A member detail slide-over consolidates profile, skills, goals, assigned documents, notes, and a change log into one place. Every member move (join, leave, position change) is captured for audit.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| TEM-01 | **Team CRUD** | *"As Admin I create a team and pick its manager. The Manager can rename and update their own team, but only an Admin can delete it."* |
| TEM-02 | **Manage team members** | *"I add, remove, and reposition members; moving a member from another team is one click with a clear warning that they'll leave their old team."* |
| TEM-03 | **View & note on a member** | *"I open a member's slide-over to see profile, skills, goals, documents, and write private notes that the member never sees."* |
| TEM-04 | **Member change logs** | *"I scroll a timeline of everything that's happened for this member — joined, role change, skill score updates, notes added — with filters by date and action type."* |

### What success looks like

- A user belongs to at most one team at a time — switching is automatic and the old team's roster updates in real time.
- Manager notes are append-only (no edits or deletes) and clearly labelled *"Visible to managers and admins only."*
- A Manager can't remove themselves from their own team.
- Deletes are soft — team records remain restorable for 30 days; members are marked as left, not erased.

---

## 9. PRJ · Project Management

> *Audience: Admin and Manager run projects; Users see their own allocations.*

### Feature summary

Projects move through a lifecycle: **PLANNING → ACTIVE → CLOSED → ARCHIVED**. Each project lists its **required skills** (with minimum levels), and its **allocated members** (with project roles and dates). A real-time **Project Dashboard** shows the gap between required and actual — *"3 of 5 members meet React L3 — bring in Linh or upskill An."* A user has a personal **My Projects** view showing current and past allocations. Closed and Archived projects become read-mostly: existing data stays visible, but new member additions are blocked.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| PRJ-01 | **Project CRUD + lifecycle** | *"As Manager I create a project in Planning, fill in the basics, then walk it through Active and Closed with a confirmation that explains each transition's consequences."* |
| PRJ-02 | **Project skill requirements** | *"I declare what skills the project needs and at what minimum level. The dashboard turns these into a live coverage view."* |
| PRJ-03 | **Allocate members** | *"I add people with a role and dates; the picker shows their skill-match badge so I'm not guessing fit. I can't add to a Closed project."* |
| PRJ-04 | **My Projects (user view)** | *"As any user I see my current and past project allocations — name, customer, role, dates — without seeing other members' contact info."* |
| PRJ-05 | **View project members** | *"As a project member I see who else is on the team — avatar, name, role, join date. Past members appear dimmed in their own section."* |
| PRJ-06 | **Project dashboard (skill-gap view)** | *"I see, per required skill, how many members meet the bar — green/amber/red — and a panel suggesting whom to bring in or whom to upskill."* |

### What success looks like

- Skill match badges use **manager-score precedence** with self-score fallback; the source is surfaced as an icon.
- The dashboard always reflects the latest assessments — no "refresh to recalculate" friction.
- Closed/Archived projects show a banner explaining why edits are blocked, and offer a path to reopen if the user has authority.
- A user is allowed to be on multiple active projects; the picker shows utilization as a soft warning.

---

## 10. DSH · Dashboard & Reporting

> *Audience: USER for personal views, MANAGER/ADMIN for team and exports.*

### Feature summary

After login, every user lands on a **Personal Dashboard** — a radar chart of their skills, top strengths, focus areas (gaps and weak skills), and a to-do list of pending docs and goals. Managers and Admins get a **Team Skill Matrix**: a color-coded grid of members × skillsets they can filter, drill into, and export. Everyone can export a **personal profile PDF**; managers can export the matrix to Excel or CSV. A **Completion Rate Report** tracks how the team is doing on assigned learning, and (Phase 2) a **Trend Analysis** view plots skill scores over time.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| DSH-01 | **Personal dashboard** | *"After login I see a radar of my skills, my top 5, my focus skills (gaps), and a to-do list of due documents and goals — one page, one glance."* |
| DSH-02 | **Team skill matrix** | *"As Manager I scan a color-coded grid of who can do what at what level, filter by team/skillset/minimum level, and click a cell to open the review panel."* |
| DSH-03 | **Export personal profile PDF** | *"I download a branded PDF of my profile — radar chart, skills table, goals — to attach to a performance review or share with HR."* |
| DSH-04 | **Export team matrix Excel/CSV** | *"I export the team matrix to a spreadsheet so I can build pivots offline. The active filters are applied to the export."* |
| DSH-05 | **Completion rate report** | *"I see team average completion, per-member progress bars, and the people who need a nudge floating to the top of the list."* |
| DSH-06 | **Trend analysis** *(Phase 2)* | *"I plot how a skill score has changed over the past 6 months — solid line for manager score, dotted for self — to recognize growth or stagnation."* |

### What success looks like

- Dashboards target a single API call and sub-500 ms render.
- Every chart has an equivalent screen-reader-friendly table; color is never the sole signal.
- PDF/Excel exports are timestamped and footer-labelled so no one mistakes them for live data.
- Filter state lives in the URL — every dashboard view is bookmarkable.

---

## 11. CFG · App Configuration & Access Control

> *Audience: Admin (configuration); everyone (in-app notifications).*

### Feature summary

The admin's settings area holds everything that controls how the system behaves: the **Roles** definition (read-only in v1), a **Permission Matrix** to toggle features per role (e.g., grant cross-team read to a Manager), the **Job Titles (Positions)** that drive gap analysis and AI matching, the **Rating Scale** labels (Beginner/Basic/Intermediate/Advanced/Expert), SMTP credentials, customizable **email templates** for each system event, **notification rules** with per-event enable/disable and reminder intervals, and a full **audit log** browser with JSON diffs. Every user also has a personal **in-app notification** bell with unread badge and one-click "mark all read".

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| CFG-01 | **Roles definition (read-only)** | *"As Admin I see the three fixed roles and their permissions in an informational table."* |
| CFG-02 | **Permission matrix config** | *"I toggle a feature on for Managers — e.g., enable cross-team read for AI matching — without editing code."* |
| CFG-03 | **Job titles (Positions) CRUD** | *"I define a 'Senior FE Dev' position with required skills + minimum levels — these power gap analysis and AI matching."* |
| CFG-04 | **Rating scale config** | *"I rename the 5 levels (Beginner → Expert) and edit each level's description without breaking historical assessments."* |
| CFG-05 | **SMTP configuration** | *"I plug in our mail server, hit Test, and the system sends me a test email."* |
| CFG-06 | **Email templates** | *"I edit the HTML and subject of any system email (welcome, reset, assigned, reminder, etc.) and toggle templates active/inactive."* |
| CFG-07 | **Notification rules** | *"I enable/disable notifications per event, set reminder frequency (e.g., every 3 days for incomplete docs). Critical emails always send regardless."* |
| CFG-08 | **Audit logs** | *"I filter audit logs by actor, action, entity, date — and expand any row to see the before/after JSON diff."* |
| CFG-09 | **In-app notifications** | *"As any user I click my bell to see what's new, click an item to jump to it, or mark all read at once."* |

### What success looks like

- Account-creation, password-reset, and document-assignment emails always send — they're not affected by user preferences.
- Audit log entries are read-only and forensic-grade — timestamps in viewer's TZ with a UTC tooltip.
- Permission toggles take effect immediately for new requests; affected users don't need to log out.

---

## 12. AI · AI-Powered Features

> *Audience: Manager and Admin primarily; Users see AI suggestions on their own data.*

### Feature summary

AI features are **augmentations, never gates**. Every AI suggestion is clearly labelled with an **AI ✨** badge, the underlying reasoning is always shown, and a human must confirm before anything hits persistent state. If Claude is unreachable, the AI features degrade to a friendly *"AI is currently unavailable"* state — the core system keeps working. Outputs are bounded to existing taxonomy and documents so the AI can't invent skills or broken links.

### Sub-features and user cases

| ID | Feature | User case (one line) |
|----|---------|---------------------|
| AI-01 | **Smart Resource Matching** | *"As Manager I click 'Find best match' on a project and see employees ranked by match score — green chips for matched skills, red for missing, plus current workload. I assign in one click."* |
| AI-02 | **Skill Gap Analysis** | *"I see a bar chart per required skill: current level vs target, with HIGH/MEDIUM/LOW gap badges. I can 'Recommend learning' for any gap row."* |
| AI-03 | **Learning Path Recommendation** | *"From a gap view I click 'Generate learning path' — AI sequences documents from our library into a step-by-step roadmap with rationale; I assign all or per-step."* |
| AI-04 | **Skill Extraction from Documents** | *"When I upload a PDF the AI suggests which skillsets it covers (with confidence and mention count); I accept, reject, or mark unsure."* |
| AI-05 | **Self-Assessment Assistant** | *"While rating myself I toggle 'Help me rate' — the AI asks clarifying questions about hooks/state/testing and suggests a level with reasoning. The chat log is saved with my assessment for my manager to see."* |
| AI-06 | **Auto-Generate Skill Taxonomy** | *"As Admin I describe a new area ('Frontend at a fintech startup'); the AI drafts a full Career → Department → Skillset tree with level descriptions, which I edit before importing."* |
| AI-07 | **Team Trend & Attrition Risk** *(Phase 2)* | *"On my team dashboard I see per-skill trend icons (📈➖📉) and a per-member risk badge with contributing factors — for guidance, not HR decisions."* |
| AI-08 | **Natural Language Matrix Query** *(Phase 2)* | *"I type 'Who knows React ≥ L3 and hasn't been on a project this quarter?' — the AI translates this into filters, shows them as chips I can edit, and updates the matrix live."* |
| AI-09 | **JD Analyzer & Resource Planner** | *"I paste or upload a Job Description; in 10–20 seconds I get extracted skills, suggested positions, ranked candidates, and a resource-gap table. I can allocate, save the JD, export the report, or push the skills onto a project."* |
| AI-10 | **Manager Intelligence Chat** | *"I open a chat scoped to my team and ask 'Who has the biggest gap right now?' — the AI streams a table with members, gaps, and links. I follow up with 'Suggest a path for An' and AI-03 results appear inline."* |
| AI-11 | **Certification & Achievement Recognition** | *"I upload my AWS cert PDF; AI extracts name/issuer/dates and suggests skill level updates with rationale. I confirm; my manager can endorse with a manager-score."* |
| AI-12 | **Team Formation Optimizer** | *"I ask for 3 balanced team configurations for a project, with constraints (size, max workload, must-include). I get side-by-side cards with coverage scores and rationale paragraphs — pick one to bulk-allocate."* |
| AI-13 | **Skill Benchmark & Market Comparison** | *"I compare my skills against industry expectations for my target role; a verdict paragraph plus a per-skill table tells me where I stand and what to focus on next."* |
| AI-14 | **Assessment Quality Reviewer** | *"Before saving a manager review I click 'Quality check'; AI flags issues like 'Spring Boot L4 but Java L1 — prerequisite gap' as cards. I fix or dismiss with a reason."* |

### What success looks like

- Every AI output carries a rationale or commentary — no opaque numbers.
- Human-final: accept toggles, override sliders, confirm buttons before persistence.
- Scope discipline: a Manager never gets data outside their team, even by asking the chat.
- Expensive AI calls (chat, JD analysis, benchmark, team formation) are persisted so a refresh doesn't re-bill.
- Feedback loop: like/report on chat messages, dismiss-with-reason on quality flags — logged for monitoring.

---

## 13. Cross-Cutting Principles

These apply everywhere — they're how the system feels, not just what it does.

| Principle | What it looks like |
|-----------|-------------------|
| **Soft over hard** | Deletes are reversible for 30 days. Locks unlock with one click. History is preserved across status changes. |
| **Manager-score precedence** | In every aggregate (radar, matrix, matching, gap analysis), `manager_score` wins; `self_score` is the fallback. The source is always shown. |
| **Scope discipline** | Users see their own data; Managers see their team(s); Admins see all. URL guessing returns 403. |
| **Append-only history** | Assessments, goals, member moves, project changes — every write is logged with actor + old → new diff. Nothing is silently overwritten. |
| **Empty states with a path forward** | Every list, chart, and table has a contextual empty state that points to the right next action. |
| **AI is augmentation, not gating** | Every AI feature has a manual fallback; the core system works when Claude is down. AI content carries a subtle **AI ✨** badge until reviewed. |
| **Forgiving forms** | Inline validation as the user types; only block submit on real errors. Submit on Enter. Optimistic feedback. |
| **Confirmation matches risk** | Save a score: inline. Lock a user: simple confirm. Delete an account or a project: two-step type-to-confirm. |
| **Critical emails always send** | Account-created, password-reset, and document-assigned emails fire regardless of user preferences (they're work, not marketing). |
| **Localized & TZ-aware** | UI in Vietnamese or English; all timestamps stored in UTC, rendered in the viewer's local timezone with a UTC tooltip. |
| **Accessible by default** | All form fields have labels, focus rings are visible, color is never the sole signal, charts ship with equivalent tables for screen readers. |
| **Predictable URLs** | Filter and search state is reflected in the URL — every list view is bookmarkable and shareable. |

---

*Detailed technical contracts (endpoints, payloads, DB fields, business rules per call) live in `ai instruction/features/<code>-*.md`. This file is the user-facing map; those files are the engineering reference.*
