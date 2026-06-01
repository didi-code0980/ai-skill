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

> Companion to the technical contracts above. Each AI sub-feature is restated as a user story plus the expected user journey and UX behavior. AI features are augmentations — the core system must remain usable when the AI is down. Every AI response is clearly labeled as AI-assisted and lets the human override.

---

### AI-01 · Smart Resource Matching

**As a** Manager or Admin staffing a project
**I want to** see ranked employees who best fit my project's required skills
**So that** I can allocate the right people in minutes, not days.

**User Journey**
1. From a project detail page, I click **🎯 Find best match**.
2. A side panel slides in with options:
   - **Scope** (own team / all teams — Admin only)
   - **Max candidates** (default 10)
3. I click **Run match** → results stream in within 1–2 seconds (no LLM call, pure DB scoring).
4. Each result is a card sorted by **match score**:
   - Avatar · Name · Position · Team
   - **Match score**: a 0–100 bar with color (green ≥ 80, amber 50–79, red < 50)
   - **Matched skills** as green chips (`React L4 ≥ L3`)
   - **Missing skills** as red chips (`TypeScript L2 ← needed L3`)
   - **Current workload** (e.g., *"On 2 active projects"*)
   - **Assign to project** button
5. Clicking **Assign** opens a confirmation modal with project role and join date, then creates a `ProjectMember` with the *AI-matched* badge.

**UX Expectations**
- If the project has no skill requirements, the panel shows: *"Define skill requirements first to find the best match."* with a link to PRJ-02.
- The score formula is **inspectable** — hovering the score chip shows the underlying math: `Σ min(user, required) / Σ required = 87%`.
- **Manager score precedence** is surfaced: each matched skill chip shows a small icon if the level used was self vs manager.
- AI-matched allocations are visually distinguished in the project's Members tab with a small **AI ✨** badge for transparency.

---

### AI-02 · Skill Gap Analysis

**As any** user (self), Manager, or Admin
**I want to** see where someone falls short of their position's required skills
**So that** we can plan upskilling deliberately.

**User Journey**

*Individual gap view*
1. On a profile (own or team member), I open the **Gap Analysis** tab.
2. If the user has no position assigned, I see: *"This user has no position set — gap analysis needs a position to compare against."* with a link to assign one.
3. Otherwise, I see a horizontal bar chart per required skill:
   - Y-axis: skill name
   - X-axis: 1–5 levels
   - Current level (filled bar) vs required level (outlined target)
   - Gap badge: **HIGH** (red, gap≥2), **MEDIUM** (amber, gap=1), **LOW** (green, gap≤0)
4. Each row has a **Recommend learning** button → triggers AI-03 for that skillset.

*Team gap view*
1. On a team dashboard, the **Skill Gaps** section shows a heatmap:
   - Rows = skills required by team members' positions
   - Columns = team members
   - Cell color = priority (HIGH / MEDIUM / LOW / on-target)
2. A summary table beneath: *"5 / 8 members below required on TypeScript — average gap 1.4"*.

**UX Expectations**
- A USER sees only their own gap analysis; the team view is Manager+.
- The chart updates immediately after any self-assessment or manager review (no manual refresh).
- "Add to learning goals" appears alongside each HIGH/MEDIUM gap as a one-click shortcut.

---

### AI-03 · Learning Path Recommendation

**As a** user (or their Manager)
**I want** an AI-curated, sequenced learning path that closes my skill gaps
**So that** I'm not guessing what to study next.

**User Journey**

*Generate*
1. From the gap analysis page or my profile, I click **✨ Generate learning path**.
2. A loading state shows: *"Claude is analyzing your gaps and matching them to our document library…"* (5–15 seconds).
3. The result appears as a vertical roadmap:
   - **Step 1 — React (gap: HIGH)** → 3 document cards (book/video/article) with AI rationale: *"Start here because TypeScript depends on JS fundamentals you already have."*
   - **Step 2 — TypeScript (gap: MEDIUM)** → 2 documents …
4. Each step shows estimated time, document type icons, and the AI's reasoning collapsed by default (expand on click).

*Assign documents*
1. I click **Assign all** (or per-step **Assign**) → a modal asks for an **optional deadline**.
2. On confirm, `DocumentAssignment` records are created and the user receives a notification.

**UX Expectations**
- If Claude is unreachable, the page falls back gracefully: *"AI is currently unavailable. You can still browse documents tagged for your gap skills manually."* with a link to the document library.
- The learning path is stored as `AILearningPath` and accessible from a sidebar — users can revisit older paths.
- Documents not in the library are never suggested — the AI is constrained to what exists.
- A manager assigning a path to a team member is audit-logged with the path id.

---

### AI-04 · Skill Extraction from Documents

**As an** Admin (or Manager who owns the document)
**I want** the system to suggest which skillsets a document is about
**So that** I don't manually tag every PDF.

**User Journey**
1. On a document's edit page, I click **🔍 Auto-detect skills**.
2. Loading: *"Reading the document and matching against your taxonomy…"*
3. Result panel shows suggestion chips:
   - `React (confidence 92%, 14 mentions)` ✅
   - `TypeScript (confidence 78%, 6 mentions)` ✅
   - `JavaScript (confidence 45%, 3 mentions)` ❓
4. I tap chips to flip them between **accept**, **reject**, or **unsure**.
5. **Confirm selection** → accepted skills are merged into `document.skillset_tags`; rejected ones are remembered so the AI won't re-suggest them.

**UX Expectations**
- The confidence score is shown but not the only signal — mention count is shown too.
- Skills not yet in the taxonomy are shown in an *"Unmatched — add to taxonomy?"* section with a shortcut to create them.
- Re-running auto-detect after edits is idempotent — no duplicate suggestions.

---

### AI-05 · Self-Assessment Assistant

**As any** user rating my own skills
**I want** an AI conversation that helps me pick an honest level
**So that** I don't under- or over-estimate myself.

**User Journey**
1. In the self-assessment slide-over (SKL-05), I toggle **🤖 Use AI to help me rate myself**.
2. A chat panel appears alongside the slider. The AI opens with a context-aware question:
   *"Hi! For React, let's start with: roughly how long have you been writing React code, and what types of projects?"*
3. I reply naturally. The AI follows up with clarifying questions about hooks, state management, performance, testing — calibrated to the skillset's level descriptions.
4. After 3–5 exchanges, the AI returns a **suggested score** with reasoning:
   *"Based on your answers, I'd suggest **Level 3 — Competent**. You're comfortable with hooks and state but haven't owned architecture decisions yet. Adjust if this doesn't match your view."*
5. The slider snaps to L3 (visible cue, not forced); I can override before saving.
6. On save, the full chat log is silently persisted into `SkillAssessment.assessment_ai_log` — visible to my Manager when they review.

**UX Expectations**
- The toggle is opt-in — never on by default.
- The user can close the chat at any time and rate manually; nothing is lost.
- The suggested score is a *suggestion*, never auto-saved.
- Privacy: the chat log is visible to the user themselves, their manager, and admins — clearly noted in the panel's footer: *"This conversation will be visible to your manager when they review your assessment."*
- Down-state: if Claude is unreachable, the toggle is greyed out with *"AI assistant is currently unavailable."*

---

### AI-06 · Auto-Generate Skill Taxonomy

**As an** Admin bootstrapping a new department or industry
**I want** the AI to draft a full Career → Department → Skillset tree from a one-line description
**So that** I don't write hundreds of level descriptions from scratch.

**User Journey**
1. From `/admin/skills`, I click **✨ Generate with AI**.
2. A textarea asks: *"Describe the area you want to map. E.g., 'Frontend engineering at a fintech startup'."*
3. I submit → loading spinner with progress: *"Drafting careers and departments… drafting skillsets… writing level descriptions…"* (10–20 seconds).
4. A **preview tree** appears, editable:
   - Career: *Engineering* — click to rename or add description
   - Departments expand with their skillsets
   - Each skillset has a collapsible 1–5 level description card that I can edit inline
5. I edit anything I disagree with, then click **Import all** → upsert by name (existing items are skipped, new ones created).
6. Summary modal: *"Created 1 career, 3 departments, 14 skillsets. Skipped 2 that already exist."*

**UX Expectations**
- Nothing is written to the database until I click **Import all**. The preview is fully editable but not yet persisted.
- I can **regenerate** an individual skillset's level descriptions if I don't like them, without re-generating the whole tree.
- All AI-generated content is marked with a subtle **AI ✨** badge until I've reviewed/edited it.

---

### AI-07 · Team Trend & Attrition Risk *(Phase 2)*

**As a** Manager
**I want** an early-warning view of stagnating or at-risk team members
**So that** I can intervene before someone disengages.

**User Journey**

*Skill score trends*
1. On my team dashboard, each member row shows a small trend icon next to each skill:
   - 📈 IMPROVING (last 3 months show upward slope)
   - ➖ STAGNANT (no change)
   - 📉 DECLINING (downward, rare but possible)
2. Hovering the icon shows a sparkline chart; clicking opens a full line chart in a modal.

*Attrition risk*
1. A **Risk** column shows a colored badge per member: 🟢 LOW · 🟡 MEDIUM · 🔴 HIGH.
2. Clicking a badge expands the contributing factors — e.g., *"No skill improvement in 5 months · 1 of 3 assigned documents completed · No active development goals · Skill misalignment with team direction."*
3. A **Take action** menu suggests next steps: schedule a 1:1, suggest a goal, assign a document.

*Weekly alert*
1. Each Monday morning, if a team member's risk crosses to HIGH, the manager receives an in-app + email notification with a deep link.

**UX Expectations**
- Requires ≥3 months of `AssessmentLog` history — until then, the column shows *"Not enough history yet"*.
- The risk score is explicitly labeled *"AI-estimated — for guidance, not for HR decisions."*
- Users themselves **never** see their own risk score — this view is Manager+ only.
- Risk threshold is configurable in admin settings (CFG-01).

---

### AI-08 · Natural Language Matrix Query *(Phase 2)*

**As a** Manager or Admin
**I want to** ask plain-language questions about my team matrix
**So that** I don't have to learn filter UIs.

**User Journey**
1. On the team skill matrix page, the top of the page has an **🤖 Ask AI** search bar (replaces / augments the existing filter chips).
2. I type: *"Who knows React at level 3 or higher and hasn't been on a project this quarter?"*
3. Loading… the AI parses my query into structured filters. The chip *"Interpreted as: skill=React ≥ L3, no project this quarter"* appears above the matrix.
4. The matrix re-filters live to show only matching members.
5. I can **edit the interpreted filter** as plain chips if the parse was slightly off.
6. **Save query** prompts for a name (*"Free React seniors"*); it's then available in a sidebar for one-click re-run.

**UX Expectations**
- The chip is **always visible** — the user knows exactly what the AI executed; nothing is hidden.
- If parsing fails, the chip says *"Couldn't interpret — try rephrasing"* without losing my original query text.
- Saved queries are personal (per user), with an admin option to share with the team.
- If Claude is down, the bar is replaced with *"AI search unavailable — use filters below."*

---

### AI-09 · JD Analyzer & Resource Planner

**As a** Manager or Admin who just got a new contract or RFP
**I want to** upload the JD and instantly see what skills it needs, who can do it, and what's missing
**So that** I can give Sales an honest staffing answer in minutes.

**User Journey**

*Submit*
1. I go to `/ai/jd-analyzer` and either drop a PDF or paste the JD text.
2. Optionally link to a project and scope to a team.
3. Click **Analyse** → progress streams in 4 stages: extracting skills · matching positions · ranking employees · computing gaps (about 10–20 seconds).

*Review*
The results page has four collapsible sections (all open by default), and an AI summary at the top:

1. **🏷 Extracted skills** — chip cloud with category, required level, criticality star. Unmatched skills are amber with an **+ Add to taxonomy** action (Admin only).
2. **🧰 Suggested positions** — cards: position name · headcount · key skills · rationale paragraph.
3. **👥 Employee matching** — sortable table: avatar, name, position, team, **match score** (progress bar), matched/missing skills, current workload, **Assign to project** button.
4. **📊 Resource gap** — table: skill, required count, current qualified, gap (positive=shortage red, negative=surplus green).

*Act*
1. From the matching table, I can multi-select rows and **Allocate selected** → bulk-add to the linked project.
2. Or for each unmatched skill chip, click **Add to system** to seed the taxonomy (auto-fills level descriptions via AI-06).

**UX Expectations**
- The PDF text extraction is shown alongside results so I can verify the AI read it correctly.
- All AI assertions are *labeled* — *"AI-estimated levels"* on suggested positions; the user is told to validate.
- The full analysis is persisted (`ai_jd_analyses`); I can reload it later without re-running Claude.
- File size and length limits are enforced up-front with helpful messages.

---

### AI-10 · Manager Intelligence Chat

**As a** Manager or Admin
**I want** a chat where I can ask anything about my people, skills, projects, and documents
**So that** I get answers without clicking through dashboards.

**User Journey**
1. From the sidebar I open `/ai/chat`. The left side lists my past sessions with first-message previews.
2. I click **+ New chat**. A context chip shows *"Scoped to: Frontend Guild"* (defaults to my managed team).
3. I type: *"Who on my team has the biggest skill gap right now?"* and press Enter.
4. The response **streams** token-by-token. The AI returns a markdown table with members, their position, biggest-gap skill, current vs required level, and links to each profile.
5. I follow up: *"Suggest a learning path for An."* — the AI calls AI-03 in the background and embeds the results inline.
6. Each AI message has 👍 / ⚑ hover buttons:
   - 👍 silently logs positive feedback.
   - ⚑ opens a dropdown (Incorrect / Irrelevant / Other) with optional text.
7. I can **attach a file** (PDF, image) to a message for analysis — handled like AI-09 / AI-11 inline.

**UX Expectations**
- The session list is searchable; selecting one re-opens its full history.
- **Soft delete** sessions from the sidebar (with confirmation); feedback records survive for quality monitoring.
- The AI is grounded — the backend injects relevant DB context into each call so the AI can't hallucinate headcount.
- Streaming: a "stop generating" button is always available during a response.
- Markdown render handles tables, lists, code blocks. Long tables get a scrolling container, not a layout break.
- Hard scope: a Manager never gets data outside their team, even if they explicitly ask. The chat politely refuses: *"I can't access teams outside the one you manage."*

---

### AI-11 · Certification & Achievement Recognition

**As an** employee who just earned a cert
**I want to** upload it and have the system credit me with the right skill levels
**So that** my skill profile reflects verified achievements without manual data entry.

**User Journey**

*Upload*
1. On my profile's **Certifications** tab, I click **+ Upload certificate** → drop a JPG/PNG/PDF.
2. Loading: *"Reading certificate…"* (5–10 seconds).
3. The system extracts name, issuer, issue date, expiry date and displays them in an editable form.

*Review suggested skills*
1. Below the cert details, I see suggestion cards per implied skill:
   - **Cloud Architecture (AWS)** — current self-score: 2 → suggested: **4** — rationale paragraph.
   - **Infrastructure as Code** — not yet assessed → suggested: **3** — rationale.
   - Each card has an **Accept** toggle and a **score override slider** (1–5).
2. Unmatched skills (in the cert but not in our taxonomy) are listed separately with a *"Suggest adding"* action.
3. **Confirm** → accepted skills update my `self_score`, with `evidence_ref = certification_id` stored for proof.

*Manager endorsement*
1. My Manager sees an entry in their **Team Certifications** view.
2. They can endorse with a `manager_score` (equivalent to a regular manager review, with the cert as evidence) and an optional note.
3. I get notified: *"Your AWS SAA-C03 was endorsed by {Manager}."*

**UX Expectations**
- The user always controls the final accepted score — the slider lets them override the AI suggestion in either direction.
- **Expiry awareness:** certs within 60 days of expiry get an amber badge; expired ones go red.
- Image and PDF size limits are enforced up-front.
- Certifications are linked to assessments so the audit trail always shows "score raised because of cert XYZ."
- A user can only upload certs for themselves; managers can upload on behalf of a member (with audit).

---

### AI-12 · Team Formation Optimizer

**As a** Manager staffing a complex project
**I want** the AI to propose multiple balanced team compositions
**So that** I can compare options instead of guessing.

**User Journey**
1. On a project page, I click **🧩 Optimise team**.
2. A form asks for:
   - **Team size** (e.g., 4)
   - **Number of options** (default 3)
   - **Constraints**: max current projects per person, exclude users, must-include users, scope to specific teams.
   - (Skill requirements are auto-loaded from PRJ-02.)
3. **Generate** → loading: *"Considering 124 eligible employees…"* (10–20 seconds).
4. The results screen shows **side-by-side configuration cards**:
   - Each card has a label: *"Balanced — high coverage, mixed seniority"* / *"Availability-first — lower workload"* / etc.
   - A large **circular coverage score** (95%, 88%, …)
   - Member list with avatar, position, contributed skills, current workload chip
   - Skill gaps remaining (red chips, empty if fully covered)
   - **Rationale** paragraph in italics explaining the trade-offs
5. I click **Select this team** on my preferred card → modal asks for `join_date` and per-member `project_role` → bulk-allocates.

**UX Expectations**
- The **rationale text is the headline feature** — it's what separates this from a sort. Always present, never hidden.
- Configurations are visually parallel: same row order for stats so the user can scan top-to-bottom for comparison.
- Each suggested team member shows their current workload so the manager doesn't over-allocate.
- All selected allocations are flagged `ai_matched = true` in audit logs (`source: "team_formation"`).
- Must-include users are visually pinned at the top of every configuration.

---

### AI-13 · Skill Benchmark & Market Comparison

**As any** user (self) or Manager
**I want to** see how my skill levels compare to industry expectations
**So that** I know where I stand and what to upskill for the next role.

**User Journey**
1. From my profile, I click **📊 Market benchmark**.
2. A short form asks for:
   - **Target position** (defaults to my current position)
   - **Market context** (e.g., *"Vietnam tech industry, 2024–2025"*; defaults sensibly)
3. **Run** → loading… (5–15 seconds).
4. The report appears:
   - **Overall verdict** paragraph at the top — *"Competitive for Senior FE in Vietnam, but TypeScript is a critical gap."*
   - **Hiring recommendation** — *"Upskill TypeScript to L3; consider AWS basics as differentiator."*
   - Per-skill table: skill · your level (bar) · market level (bar) · **verdict badge** · commentary tooltip.
     - 🟢 ABOVE_MARKET · ⚪ AT_MARKET · 🟡 BELOW_MARKET · 🔴 CRITICAL_GAP
   - **Add to learning goals** button on each gap row → creates a `DevelopmentGoal` with target = market level.
5. I can **Re-run** the report after I update assessments; both versions are stored side-by-side for comparison.

**UX Expectations**
- A persistent disclaimer footer: *"AI-estimated benchmarks — validate with current job postings for high-stakes decisions."*
- Team benchmark version: aggregates team averages plus a row per skill showing *"members above market / below market"*.
- Reports are stored in `ai_benchmark_reports` and reachable from a "Past benchmarks" list.
- Reasoning is always shown alongside numbers — no opaque verdicts.

---

### AI-14 · Assessment Quality Reviewer

**As a** Manager finalizing a review (or Admin doing oversight)
**I want** the AI to flag suspicious assessment patterns
**So that** the skill matrix stays trustworthy.

**User Journey**

*On-demand quality check*
1. On a manager-review panel (SKL-06), I click **🔍 Quality check** before saving.
2. Loading: *"Checking for inconsistencies…"* (3–8 seconds).
3. **Issue cards** appear inline, color-coded by severity:
   - 🔴 HIGH — *"Spring Boot L4 but Java L1 — prerequisite gap"*
   - 🟡 MEDIUM — *"Manager score jumped L2→L4 with no note"*
   - ⚪ LOW — *"Skill stagnant 6 months, no learning activity"*
4. Each card shows a **suggested action** ("Review Java assessment before saving") and a **Dismiss** button (requires a one-line reason for audit).
5. I either fix the issue and re-check, or dismiss with reason and proceed to save.

*Auto-trigger*
1. When I save a manager review with a ≥2-level jump or a 4/5 score with no note, the system runs the quality check **after** my save, asynchronously.
2. If flagged, I get a bell notification: *"Quality issue flagged on Tran's React assessment."* with a deep link.

*Team-wide quality report*
1. On the team dashboard, **View team quality report** runs AI-14-F02 across recent assessments.
2. I see a heatmap: members × skillsets, colored by quality status (GOOD / WARNING / FLAGGED).
3. Clicking a cell opens the per-assessment issue list.

**UX Expectations**
- The check is a **second opinion**, not a gate — managers can always save anyway. Dismissals are audit-logged.
- Issues retain their `dismissed` status across reviews; the AI won't repeatedly flag the same item once dismissed (unless conditions change).
- The AI never edits scores — only flags. Humans are always in control.
- Notifications respect quiet hours and notification rules set in CFG.

---

### Cross-Cutting UX Principles for AI

| Principle | What it looks like |
|---|---|
| **AI is augmentation, not gating** | Every AI feature has a manual fallback path. Core flows work when Claude is down (graceful 503 with the right message). |
| **Always labeled** | AI-generated content carries a subtle **AI ✨** badge until reviewed/edited by a human. Suggested scores, suggested skills, suggested teams — all marked. |
| **Transparent reasoning** | Every recommendation comes with a rationale or commentary line. No opaque numbers. |
| **Human-final** | The user always confirms before AI suggestions hit persistent state — accept toggles, override sliders, confirm buttons. |
| **Scope discipline** | The chat and benchmark features respect the same role scopes as the rest of the app — Manager never sees other teams; users never see others' risk scores. |
| **Feedback loop** | Like / Report on chat messages; dismiss-with-reason on quality flags. Reports are logged for model and prompt improvement. |
| **Sensible defaults** | Forms (benchmark, team formation, JD analysis) pre-fill from the user's context so the happy path is one click. |
| **Cost-aware** | Expensive AI calls (chat, JD, benchmark, team formation) are persisted (`ai_*` tables) and reloadable — no accidental re-billing on refresh. |
| **Audit-friendly** | AI actions (matched allocations, certification updates, taxonomy imports) carry `ai_matched` flags or `evidence_ref` so historical decisions are explainable. |
| **Bounded outputs** | AI is constrained to existing taxonomies and documents — it never suggests skills or documents that don't exist in the system, avoiding broken links. |
| **Streaming UX where it helps** | Chat and JD analysis stream incremental output; quick scoring (AI-01, AI-02) returns instantly. |
| **Localized & TZ-aware** | All AI prompts can be tuned per language; all timestamps render in viewer's TZ; commentary respects user's UI language (vi/en). |

---