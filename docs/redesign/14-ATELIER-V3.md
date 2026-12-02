# 14 — Atelier v3: streaming generation, three distinct idea layouts, per-document file generation

Baseline: `bae207f`. NVIDIA-only engine + saved key vault + visible logic already shipped (Atelier v2).
This pass implements the user's latest requirements. Backend changes are authorised.

## 1. User requirements, formalised

R1. The user **describes the project** (free text) and **selects the languages / full-stack layers** they
    want to build with (e.g. Python, TypeScript, React, Node, Postgres…). Those selections are real request
    inputs, not decoration.
R2. A **placemark icon** marks the selected project (the "placed" idea) throughout the app.
R3. Pressing **Generate** must show the **loading process of three ideas with the thinking** — the three
    idea slots are visible and labelled while the model is composing, and the model's live thinking
    (`reasoning_content`) streams into a thinking panel. No dead spinner.
R4. The three generated ideas must use **three distinct layouts** (not three identical sheets), each
    equally usable; the user picks one.
R5. The picked project page explains **what the project is** and **what stack / architecture** it uses in
    detail (real payload + research, nothing fabricated).
R6. Planning quality: the planning prompt must be **materially better** (structured, constraints,
    milestones, testing, risks, acceptance criteria, day-by-day) — used for PLAN.md and PLAN-DAY.md, and
    the generation/research prompts upgraded too. (Web search for reference prompts is unavailable on this
    provider — HTTP 402 — so prompts are authored from established practice; note this honestly.)
R7. **File generator sends one AI request per file.** PRD, BRAIN, ARCHITECTURE (system design / TDR),
    PLAN, PLAN-DAY are generated separately, each with its own loading/success/error state. Each request
    must carry the complete selected-project context plus the already-generated sibling documents (context
    without loss), in a deterministic order.
R8. **Temporary context is kept**: the selected project, its research, the engine snapshot and the
    generated files survive navigation and reload (sessionStorage), so "exit and come back" loses nothing.
    Clearing the session clears it.

## 2. Backend contract additions (authorised, additive)

### 2.1 Streaming generation — `POST /api/generate/stream` (SSE)

Content-type `text/event-stream`. Request body = the same shape as `POST /api/generate` (interests,
skills, notes, difficulty, duration_weeks, count, session_id, engine fields). Events (`data: <json>\n\n`):

| event | payload | meaning |
|---|---|---|
| `phase` | `{ stage: "profile"\|"engine"\|"stream"\|"guard"\|"rank"\|"fallback", label }` | pipeline progress |
| `reasoning` | `{ text }` | incremental model reasoning (`reasoning_content`) |
| `content` | `{ text }` | incremental answer content (usually JSON) |
| `slot` | `{ index: 0\|1\|2, state: "waiting"\|"composing"\|"ready" }` | the three labelled idea slots |
| `done` | `{ ok, source, provider, engine, returned_count, discarded_count, ideas }` | final payload, identical to `/api/generate` |
| `error` | `{ message, code }` | terminal failure (fallback still emits `done`) |

- Server tries the visitor's key then the managed key (NVIDIA only), streaming `stream:true`; it
  assembles content+reasoning, parses/sanitises/ranks exactly like `/api/generate`, and always ends with
  `done` (falling back to deterministic ideas if the provider fails).
- Client disconnect aborts the upstream request (`res.on("close")`).
- Non-streaming `/api/generate` remains for compatibility.

### 2.2 Per-document generation — `POST /api/project-files/:doc`

`doc` ∈ `prd | brain | architecture | plan | plan-day` (also accepts `PRD.md` style). Body:

```json
{
  "idea": { ...Idea }, "interests": [], "skills": [], "difficulty": "...", "duration_weeks": 12,
  "count": 3, "notes": "...", "research": { ...dossier },
  "context": { "docs": { "PRD.md": "...markdown..." } },
  "nvidia_api_key": "...", "nvidia_model": "...", "temperature": 1, "top_p": 0.95,
  "max_tokens": 16384, "enable_thinking": true
}
```

→ `{ ok, doc: "PRD.md", content: "<full markdown>", source, provider, engine }`.
- Each doc has its **own prompt builder** with role, audience, required sections, quality bar, and the full
  project context; already-generated sibling docs are included (truncated to a documented budget, e.g.
  6k chars per doc) so later docs stay consistent with earlier ones.
- Deterministic fallback serves the matching doc from the existing fallback pack on provider failure.
- `GET /api/project-files/plan` returns the ordered plan the UI should follow:
  `[prd, architecture, brain, plan, plan-day]` + per-doc titles/request counts (UI truth, not hardcoded).
- Legacy `POST /api/project-files` (all five in one request) stays for compatibility.

### 2.3 Prompts (lib/prompt.ts) — upgraded

Rewrite `buildGeneratePrompt`, `buildResearchPrompt`, add `buildDocPrompt(doc, idea, input, research,
context)` covering the five docs, and a dedicated **planning prompt** for PLAN/PLAN-DAY. Every prompt
must: state the role and audience, include the complete project context, enumerate required sections,
impose explicit constraints (solo student, duration, chosen stack only, no placeholders, no invented
facts beyond the brief), demand concrete measurable milestones/acceptance criteria, and return **only**
the requested JSON/markdown. Include a "quality bar" block ("what an examiner would reject").

## 3. Frontend requirements

### 3.1 Atelier
- **Project description** field (prominent textarea, 0/1000 counter, sent as `notes`).
- **Languages** multi-select (Python, JavaScript, TypeScript, Java, C++, C#, Go, Rust, PHP, Kotlin, Swift,
  SQL) and **Full-stack layers** multi-select (Frontend, Backend, Database, AI/ML, Mobile, Cloud, DevOps,
  Testing & Design) — replacing/augmenting the single palette. Selection summary in the margin; keyboard
  operable; clear selected state; placemark-free (that icon is for the chosen project).
- Generate CTA triggers the streaming flow.

### 3.2 Streaming loading experience
- Three labelled slots ("01 · Composing", "02 · Waiting", "03 · Waiting") rendered immediately with
  skeletons shaped like the real sheets; `slot` events drive their state.
- A **thinking panel** (mono, capped height, auto-follow) shows streamed `reasoning` text with a phase
  rail (Brief → Engine → Stream → Guard → Rank) driven by `phase` events; elapsed timer; cancel action.
- On `done`, slots fill with the three ideas; fallback still labelled honestly.

### 3.3 Ideas view — three distinct layouts
- Idea 01: **narrative dossier** (large title, lede summary, why-fits aside, fit meter).
- Idea 02: **feature ledger** (two-column feature list, stack rail, compact heads).
- Idea 03: **build sheet** (roadmap spine, feasibility block, stack + skills).
- All three keep: rank, title, domain, difficulty, duration, why-it-fits, fit band, stack, a single
  "Placemark this project" action; equal visual weight; no "top pick".
- Placemarking selects the idea (`MapPin` icon) and navigates to Project.

### 3.4 Project view
- Placemark marker in the header (`MapPin`, "Placemarked"), project description/brief, stack composition
  ("what we are building with", grouped languages/layers), features, roadmap, feasibility, research
  dossier, mentor station (unchanged gating).

### 3.5 Documents workspace
- "Generate starter pack" = **five separate sequential requests** (PRD → ARCHITECTURE → BRAIN → PLAN →
  PLAN-DAY); the UI shows a request queue with per-file status (`queued / generating / done / failed`),
  per-file retry, and never fakes completion.
- Context sent per request: complete idea, profile, notes, research, engine settings + already-generated
  docs; a "context rail" makes this visible ("5 requests · full project context + N sibling docs").
- Preview/copy/download/ZIP/AGENTS.md handoff/regenerate retained; a failed file is retried individually.

### 3.6 Persistence + placemark
- sessionStorage holds the workspace snapshot (selected idea, research, generated docs, engine snapshot,
  generation) so reload/navigation keeps everything; Settings "Clear session" wipes it.
- Placemark icon (`MapPin`, accessible label) appears on the chosen idea, in Project header, in the
  Documents context rail; it is the visible marker of the placed project.

## 4. Acceptance
- Streaming: three labelled slots + live thinking visible during a real request; cancel works; fallback
  completes with honest labelling; no console errors; no layout shift of the generate bar.
- Per-file: network shows exactly five `/api/project-files/<doc>` requests, each returning its own doc;
  each doc's request body contains the selected idea + notes + engine; later docs include earlier docs in
  `context.docs`; per-file failure shows retry and does not block others.
- Persistence: navigate Ideas → Project → Documents → Atelier and reload → selection/research/docs remain.
- Placemark visible/accessible in all three places.
- Three distinct layouts verified at 1440/1024/390; six widths no horizontal overflow.
- Quality: tsc, `npm run check` 29/29, build, Playwright suite green (QA updates it), design review ≥9.0.
