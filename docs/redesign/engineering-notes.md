# Engineering Notes — Botanical Intelligence implementation (Agent 3)

Status: implementation pass complete; engineer window closed for `src/**`, `index.html`, `src/index.css`.
Authority: `00-BRIEF.md` > `02-DESIGN-SYSTEM.md` > `03-LAYOUT-SPEC.md` > `05-OWNERSHIP.md`.
Date: 2026-12-01 · Baseline: `8bb659b` + pre-existing root changes (lucide, vite watcher ignore).

This is an implementation record, not a design document. Where a spec detail was
ambiguous, the choice is recorded under "Deviations" with its reason.

---

## 1. File map

### 1.1 Modified (tracked)

| File | Change |
|---|---|
| `index.html` | Inter → DM Sans 400/500/600/700 (Google Fonts), added `theme-color`, kept title/description. |
| `src/main.tsx` | Unchanged (still StrictMode + `./index.css`); listed here only to confirm it was not rewritten. |
| `src/App.tsx` | Rewritten: hash-route switch, workspace state root (`useReducer`), async action handlers, gate rendering, route focus/scroll. |
| `src/index.css` | Rewritten: closed token set from `02` §4/§5/§6/§9 + layout tokens, then `@import` manifest for `styles/*.css`. |
| `src/lib/session.ts` | Kept `getSessionId()`; removed dead `"use client"`; added `clearSessionId()`. |
| `vite.config.ts` | **Not mine** — root added `server.watch.ignored` for the tool staging dirs; kept as instructed. |
| `package.json` / `.gitignore` / `api/` / `docs/redesign/` | Pre-existing baseline/root changes; not touched. |

### 1.2 Created — frontend libs (`src/lib/`, 10)

`tech.ts` (9 groups covering exactly the 54 `SKILL_POOL` names), `routes.ts`
(`ROUTES`, `parseHash`, `gateFor`, `useHashRoute`), `workspace.ts` (types, reducer,
gates, selectors), `api.ts` (typed fetch layer + `ApiError`), `format.ts`
(difficulty/weeks/band/document labels, safe filenames), `clipboard.ts`
(Clipboard API → textarea `execCommand` fallback), `download.ts` (single-gesture
blob/text downloads), `markdown.ts` (safe React-node Markdown),
`zip.ts` (STORE-method ZIP + CRC32 + UTF-8 + DOS timestamps), `handoff.ts`
(in-browser AGENTS.md assembly).

### 1.3 Created — components (55 TSX)

- `components/shell/` (9): `AppShell`, `NavRail`, `MobileNav`, `BrandMark`,
  `ViewHeader`, `StatusPill`, `GatedView`, `SkipLink`, `Toast`.
- `components/shared/` (11): `Button`, `IconButton`, `Field`, `SegmentedControl`,
  `Notice`, `EmptyState`, `Skeleton`, `Sheet`, `SectionRule`, `Tooltip`, `Dialog`.
- `components/atelier/` (10): `AtelierView`, `AtelierHero`, `ModeSwitch`,
  `SessionLedger`, `InterestComposer`, `TechPalette`, `TechChip`, `SkillSummary`,
  `PreferenceControls`, `GenerateBar`.
- `components/ideas/` (7): `IdeasView`, `IdeaBoard`, `IdeaSheet`, `FitMeter`,
  `SignalChips`, `FallbackNotice`, `SkeletonCard`.
- `components/project/` (9): `ProjectView`, `ProjectHeader`, `ProjectNarrative`,
  `FeatureLedger`, `StackPanel`, `FeasibilitySpec`, `RoadmapSpine`,
  `ResearchStation`, `MentorStation`.
- `components/documents/` (7): `DocumentsView`, `DocumentWorkspace`, `DocumentNav`,
  `MarkdownView`, `DocumentToolbar`, `AgentHandoff`, `DocSkeleton`.
- `components/guide/GuideView.tsx`, `components/settings/SettingsView.tsx`.

### 1.4 Created — styles (4)

`src/styles/base.css` (reset, type defaults, focus, browser surfaces, layout
primitives, shell geometry, responsive grid, reduced-motion baseline),
`src/styles/components.css` (primitives + composition grammar),
`src/styles/views.css` (six view compositions + reading/workspace layouts),
`src/styles/motion.css` (**empty placeholder** imported last — Motion Engineer's
phase-2 scope).

### 1.5 Deleted (12, after grep proof)

`src/components/{ApiKeyField,ModelPicker,SkillPicker,InterestField,IdeaCard,FitGauge,ResultsList,ResearchPanel,IdeaForm,MentorChat}.tsx`,
`src/lib/apikey.ts`, `src/lib/model.ts`. No retained file referenced any of them;
all provider/key plumbing is gone. `ModelChoice` remains only as the unchanged
export in the backend-shared `src/lib/types.ts` (see Deviations #7).

`src/lib/types.ts` was **not modified**; `VALID_DIFFICULTY`, `Idea`,
`ResearchDossier`, `ProjectFiles`, `MentorIntent`, etc. keep their semantics.
`npm run check` still passes on the untouched script.

---

## 2. What shipped (behaviour)

- **Shell/router**: 84px forest `NavRail` ≥1024, fixed 64px + safe-area `MobileNav`
  <1024, skip link first in DOM, `<nav aria-label="Views">`, one `<main>`.
  Hand-written `#/atelier|ideas|project|documents|guide|settings` routing with
  back/forward, unknown-hash normalisation (`replaceState` to `#/atelier`),
  instant scroll reset + focus to the view `<h1 tabindex={-1}>`. Gated
  destinations stay visible with `aria-disabled` + reason; direct deep links render
  `GatedView` in the real frame — never a redirect.
- **Atelier**: hero "Think beyond the obvious.", Automatic/Customized switch
  (Automatic = interests only → medium/12 weeks/empty skills by contract),
  interest composer (comma/Enter tokens, dedupe, suggestions from `INTEREST_POOL`),
  9-group keyboard-roving `TechPalette` over all 54 skills with `aria-pressed` and
  sticky `SkillSummary` removal, difficulty segmented control (roving) + weeks
  1–52, sticky `GenerateBar` with live summary, in-bar validation (button never
  pre-disabled), elapsed-time loading status, stale-profile-safe retry.
- **Ideas**: honest real count (`ideas.length`), source pill + `FallbackNotice`
  ("Template mode"), info notice when 1–2 ideas return, skeletons while loading,
  three equal editorial sheets (rank 01–03 in the margin; title/summary/why-fits
  in the narrative column; fit meter + signal chips + bounded stack in the
  evidence ledger), no "top pick" anywhere, title link + "Open sheet" both select.
- **Project**: title-block header (rank, h1, difficulty/duration/fit/status table,
  Save as the one primary), §01–§08 mapping only to real payload fields, numbered
  feature ledger, stack/skills tables, feasibility spec, roadmap spine (strings
  verbatim), on-demand research station (idle/loading/7-section dossier/error,
  fallback notice), mentor station (locked until real save; save 500 shown
  verbatim with retry; transcript ledger; input preserved on chat error).
- **Documents**: generated on demand from the view (intro → skeleton → workspace),
  three-pane ≥1200 / two-pane 1024–1199 / single column + sticky tab strip <1024,
  sticky toolbar (copy with fallback error, per-doc download, ZIP of 6 entries,
  confirmed regenerate), safe Markdown preview (escape-first React nodes; no
  `dangerouslySetInnerHTML`; `javascript:` links shown as text), and the forest
  **AGENTS.md handoff** assembled in-browser, labelled, downloadable and included
  in the ZIP as the sixth entry (never counted among the five).
- **Guide**: preserved three explainers as a measured essay; removed the Gemini-key
  bullet, states the single managed NVIDIA provider, template fallback and honest
  storage/mentor limitations; no fabricated metrics or training-data claim.
- **Settings**: provider policy rows (managed NVIDIA, no key field), session id
  with copy/clear (`Dialog` confirm → reset + fresh session), live `/api/health`
  status (loading/error/ready, `Configured` ≠ reachable note, DB-off warning),
  About (demo build, version from health), sticky compact system ledger.
- **Shared primitives**: every state of `Button`/`IconButton`/fields/notices/
  segmented control/chips defined; icons are Lucide named imports at 14/16/18/20
  `strokeWidth={1.75}`; the only non-Lucide SVG is `BrandMark`; no emoji/Unicode
  icons; no inline `style={{}}`; no hex outside `src/index.css :root`; radii
  2/4/10 (999 dots only).

---

## 3. API behaviour preserved (probed against the running server)

Requests are built only in `src/lib/api.ts`: `/api/generate` always sends
`count: 3`, `user_model: "nvidia"`, `session_id` from `sessionStorage`, and **no
`user_api_key`**; `/api/research` and `/api/project-files` carry the same profile
fields + `idea` (+ optional `research`); `/api/ideas` sends `{session_id, idea}`;
`/api/mentor` sends `{idea_id, session_id, message, history}`; `/api/health` is a
plain GET. No query/body invention, no extra endpoints.

Observed in this environment (2026-11-30/12-01 IST):

| Probe | Result |
|---|---|
| `POST /api/generate` (3 requested) | HTTP 200, `source:"fallback"`, `provider:null`, `returned_count:3` in ~0.6 s |
| `POST /api/research` | HTTP 200, `source:"fallback"`, 7-key dossier |
| `POST /api/project-files` | HTTP 200, `source:"fallback"`, exactly 5 keys |
| `POST /api/ideas` | HTTP 500 `{error:"internal_error", message:"Could not save the idea."}` (DB off) — shown verbatim; mentor stays locked |
| `POST /api/mentor` | HTTP 500 `"Could not reach the idea store."` (DB off) — expected; UI keeps the save gate (mentor is not reachable here) |
| `GET /api/health` | `llm_configured:true`, `db_configured:false` — shown as-is (with the "configured ≠ reachable" note) |

Failure/fallback states are first-class UI: template-mode notices on Ideas and
research, save error inside the title block with retry, mentor locked with reason.
Nothing is fabricated: no target-user/innovation/market fields, no fake saved
state, no padded third idea, no provider shown on fallback.

---

## 4. Deviations from spec (with reasons)

1. **Documents nav gate = "idea selected", not "files generated".** The spec's
   own flow needs a place to start document generation; Project §01–§08 has no
   document action, so gating the route until files exist would deadlock. The
   route is enabled once a sheet is selected, and `DocumentsView` renders an
   honest intro + primary "Generate starter pack" until files exist; the
   three-pane workspace (the "documents require files" part) only appears when
   `files.status === "ready"` for the selected idea. Deep links without a
   selection still render `GatedView`.
2. **Skip link is first in DOM/focus order but not the first Tab stop after a
   route transition.** The brief requires focus to move to the view `<h1>` on
   route change; browsers continue sequential focus from that h1, so Tab goes to
   the next control. The skip link is still the first focusable element and works
   when focused (Shift+Tab / screen-reader navigation); activation moves focus to
   `<main id="main">`. Verified in the browser script.
3. **The programmatically focused `<h1>` has no visible outline.** It is not an
   interactive control (WCAG 2.4.7 does not apply) and the box read as a rendering
   defect on load/screenshots. All interactive controls keep the 2px forest ring
   (verified computed `outline-width: 2px` on a keyboard-focused chip).
4. **Automatic mode hides sections §02/§03 entirely** (technology palette and
   preferences). `05-OWNERSHIP.md` requires progressive disclosure and
   "Automatic = interests only"; hidden values are preserved when switching back
   to Customized, and generation in Automatic sends the mode's contract values
   (skills `[]`, medium, 12 weeks) — the profile stored for handoff is that same
   effective profile, so the handoff is truthful.
5. **Strip label shortening applies below 768, not only 390/360.** The sticky
   document tab strip uses short labels (PRD/BRAIN/ARCH/PLAN/DAY) below 768 so all
   five remain reachable without truncation; full names stay the accessible
   `aria-label`. This is the same intent as `03` §4.4 at a wider internal
   breakpoint (1200/1024/768/480 family).
6. **No separate shell `StatusLine` component.** Inline `role="status"` regions
   (GenerateBar, research/mentor stations, toolbar) plus the `Toast` cover every
   confirmation and error; a third global live region would double-announce. The
   `Toast` is used for copy/download/save confirmations, as `02` §10.5 permits.
7. **`ModelChoice` type retained in `src/lib/types.ts`.** The file is imported by
   the Node server at runtime; `05` §7 says prefer leaving a harmless unused
   export over risky removal. No frontend code references it.
8. **Settings fetches `/api/health` itself** (per `05` §3.8) with an
   `AbortController` instead of App owning health. It is a read-only status read;
   StrictMode-safe (abort on cleanup, aborted rejections ignored).
9. **Paper-stack signature used on Project title block, Documents preview and
   Settings ledger; not on Atelier/Guide/Ideas.** `02` §8.3 allows at most once
   per view; Ideas must stay a bare ledger spread (equal hierarchy). Atelier
   sections sit directly on the desk, so no second sheet was added.
10. **Guide dataset line omitted.** The baseline claim about an "anonymous
    training dataset" depends on server/storage configuration this frontend cannot
    verify; the design rule says omit rather than over-claim. Capability #6 instead
    documents the honest failure modes.
11. **Research/mentor panels use 10px radius**, while ledger sheets use 4px and
    controls 2px, matching the token roles in `02` §6.
12. **`DocumentWorkspace` preview is the paper-stack sheet** (`if-sheet
    if-sheet--stack`); the toolbar is inside it and sticky on desktop only. Below
    1024 the document tab strip becomes the single sticky bar and the toolbar is
    static (verified computed `position` in the browser script).

---

## 5. Verification actually run (2026-12-01)

| Command | Outcome |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit` | **exit 0, clean** |
| `npm run build` | **success** — 2,262 modules; `dist/assets/index-*.css` 57.45 kB (gzip 9.52), `index-*.js` 284.49 kB (gzip 86.83) |
| `npm run check` | **29 passed, 0 failed** (script untouched) |
| Browser script: `node .design-review/engineer/verify.mjs` (Playwright/Chromium against `http://localhost:5173`) | **53/53 checks passed**; screenshots in `.design-review/engineer/` |
| Console/page errors in that run | **none unexpected**; 1 expected browser "Failed to load resource: 500" from the intentional DB-off save probe (no JS errors) |
| ZIP extraction (`Expand-Archive` on Playwright download) | **6 entries**, CRCs valid: `PRD.md` 1681 B, `BRAIN.md` 1272 B, `ARCHITECTURE.md` 1510 B, `PLAN.md` 860 B, `PLAN-DAY.md` 4147 B, `AGENTS.md` 1999 B |
| Tech grouping invariant (browser module import) | 9 groups, 54 names, all ∈ `SKILL_POOL`, 0 missing, 0 invented, 0 duplicates |
| Markdown safety probe (browser module import) | headings/lists/table/code render; raw `<img onerror>` stays literal text; `javascript:` link rendered as text, no unsafe `href` |
| Grep matrix (`git grep --untracked`) | no `user_api_key`, no provider/key UI, no `Top pick`/`featured`, no inline `style={{`, no hex outside `:root`, no `dangerouslySetInnerHTML`; `user_model:"nvidia"` only in `src/lib/api.ts` |
| `git diff --stat -- server lib api vercel.json .env.example scripts/check-logic.mjs` | **empty** |
| `git diff --stat -- src/lib/types.ts src/main.tsx` | **empty** |
| `git status --short` | only allowed frontend paths (4 modified tracked, 12 deleted, 69 new src files) + pre-existing baseline/root entries |

Browser checks covered: Atelier h1/one-h1/no horizontal scroll, gated deep link,
keyboard skip-link activation, gated nav `aria-disabled`, mode radiogroup arrow
keys, palette roving + `aria-pressed` + 2px ring, difficulty arrows, generate →
3 sheets, fallback disclosure, no top pick, open sheet → Project, honest save 500 +
mentor locked, research on-demand + payload-order dossier, documents
intro → 5-doc nav + Markdown headings + handoff labels + copy toast + ZIP
download, no horizontal scroll at 1440/1280/1024/768/390/360, mobile nav vs rail,
mobile single sticky bar, mobile idea action after content, Guide/Settings render,
storage-not-configured disclosed. Screenshots: `atelier-1440/390`, `ideas-1440/390`,
`project-1440/390`, `documents-1440/1024/768/390/360`, `settings-390`,
`gated-project-1440`.

---

## 6. Handoff notes

### To the Motion Engineer

- `src/styles/motion.css` exists, is empty and is imported **last** by
  `src/index.css`. Put all choreography there; do not redefine tokens.
- Tokens available: `--dur-instant/fast/base/slow/reveal`,
  `--ease-out/emphasis/in`, `--stagger-step`, `--stagger-max-ms`.
- Component state transitions (colour/border only, 140–200 ms) already live with
  their components in `components.css`; do not duplicate/override them unless the
  brief requires it.
- Safe reveal targets: `.if-view`, `.if-sheet`, `.if-section`, `.if-ideasheet`,
  `.if-header`, `.if-atelier__top`; keep content visible at final state (never
  opacity-gated).
- Loading loops already present and functional: `@keyframes if-spin` (button
  spinner) and `@keyframes if-slide` (`if-loadbar`); a global reduced-motion kill
  already lives in `base.css`.
- Do not transform sticky containers (`.if-generatebar`, `.if-toolbar`,
  `.if-workspace__nav`, `.if-rail`, `.if-nav`) or portaled fixed UI (dialog, toast);
  no layout/size/top/left animation; no smooth scrolling.
- Route change already resets scroll and moves focus to the h1; do not add a
  route transition that delays rendering or focus.

### To QA

- Stable selectors: `#view-title` (one h1/view), `.if-rail`/`.if-nav`,
  `.if-navitem[aria-disabled="true"]`, `.if-generatebar`, `.if-ideasheet` (real
  sheets; `.if-ideasheet--skeleton` while loading), `.if-ideasheet__open`,
  `.if-projectheader`, `.if-projectheader__error`, `.if-research`,
  `.if-research__section`, `.if-mentor`, `.if-docnav__item`, `.if-toolbar`,
  `.if-md`, `.if-handoff`, `.if-toast`.
- To generate documents: Atelier → Generate → open a sheet → Documents →
  "Generate starter pack". The route is enabled once a sheet is selected (see
  Deviation #1) and the workspace only appears after files are ready.
- In this environment the LLM keys are invalid and DB is off: expect
  `source:"fallback"` everywhere, a **500 on save** (message shown verbatim, mentor
  stays locked) and a 500 on `/api/mentor`. The browser logs a network
  "Failed to load resource: 500" for that intentional probe; that is not a JS
  console error — filter it explicitly or assert the honest error UI instead.
- Reload resets the workspace by design (only the session id persists). Deep links
  to `#/ideas|project|documents` must show gated/empty compositions, not errors.
- Copy uses Clipboard API → `execCommand` fallback → inline error; on localhost it
  works in Chromium (toast confirmed). ZIP is synchronous STORE; verify by
  extracting (6 entries).
- Width sweep already checked clean at 1440/1280/1024/768/390/360 on the document
  workspace; the only horizontal scrolling is inside Markdown table/code wrappers.
- `scripts/frontend-test.mjs` was **not touched** (QA owns it). `npm run check` is
  untouched and green.

### Known limitations (honest)

- In-memory workspace: a reload loses ideas/selection/documents (documented in
  Guide/Settings; never promised otherwise).
- Saving, mentor and the mentor transcript depend on server-side workspace
  storage; with DB off those paths fail visibly (this is the normal CI state).
- LLM calls can be slow (server serialises providers, up to 45 s × attempts);
  loading states report elapsed seconds and never claim completion early.
- No auth, no rate limiting, no persistence beyond the session id.

---

## 7. Fix pass 2 (post-review triage, `docs/redesign/09-FIX-PASS.md`)

Inputs: `04-VISUAL-REVIEW.md`, `07-ARCH-REVIEW.md`, `08-QA-REPORT.md`, `09-FIX-PASS.md`.
Root decisions honoured: Documents gate deviation stays (D3), D12 toolbar geometry,
D15 copy. No backend/`lib`/`api`/`.env*`/`vite.config`/`types.ts` changes; no new
dependencies; `scripts/frontend-test.mjs` was **run, never edited**. The only
`motion.css` edits are the two re-assigned items (sticky override, coarse targets).

### 7.1 P0 — all closed

| # | Change | Evidence |
|---|---|---|
| P0-1 | Deleted the `.if-generatebar { position: relative; }` override from `motion.css`; `.if-loadbar` still overlays the bar's top rule, so no layout shift. | Probe: `position:sticky`, `bottom:24px` at 1440/1024; `bottom:76px` and **12px gap above the bottom nav** at 768/390/360; QA audit "GenerateBar is sticky on desktop" PASS. |
| P0-2 | `--if-navitem--locked`: removed opacity dimming, colour now `--ink-muted-on-emphasis` (5.77:1 on forest), added a 12px Lucide `Lock` (rail + bottom nav) without changing layout; `aria-disabled` + reason tooltip retained. | Probe measured 5.77:1, opacity 1, lock present, reason "Generate your three ideas first."; QA contrast audit PASS; proof `locked-nav-1440.png`. |
| P0-3 | Markdown underscore emphasis now requires word boundaries (`(?<![A-Za-z0-9_])…(?![A-Za-z0-9_])`) for both `_x_` and new `__x__`; `*` emphasis unchanged. | Probe through the real Vite module: `session_id`, `idea_id`, `duration_weeks`, `skills_used`, `why_fits`, `advanced_features` all survive; `__bold__`/`_italic_` render; raw `<img onerror>` stays text. Suite Markdown checks PASS. |
| P0-4 | `EmptyState` rebuilt as ledger grammar (hairline rule, numeral in cols 1–3, body cols 4–9, no fill/radius/slab); `GatedView` renders the real view header + per-route product copy from `gateFor` ("No sheets yet" / "No sheet selected" / "No sheet to open") and keeps the reason verbatim. | Measured `background: rgba(0,0,0,0)`, numeralX 142 vs bodyX 458 at 1440; 390/1440 screenshots; suite gated deep-link checks PASS. |
| P0-5 | All `--muted-ink` text on stone moved to `--muted-forest` (field/palette hints, muted prose, guide note, doc-nav caption/note, missing-evidence lines); doc numerals to `--muted-forest`; warning status dot to `--warning-ink`. | QA rendered-contrast audit: **0 violations** (was 21 instances / 6 selectors); 7/7 audits. |
| P0-6 | `AtelierHero` root is `<header>`; `Sheet` supports `"header"`; `ProjectHeader` renders `<header>` (title block stays a sheet). | Probe: exactly 1 header on Atelier; audit "each view exposes a `<header>` landmark" PASS. |
| P0-7 | IdeaSheet DOM reordered (title link first, action last); "Open sheet" gets unique `aria-label="Open sheet 0N: <title>"`; action sits under the margin on desktop and after the content on mobile. | Probe: three unique descriptive names; DOM order title→action; QA audit "distinct accessible names" PASS. |
| P0-8 | `FitMeter` now has `aria-label="Fit band: <band>"` plus the existing `role="meter"` values. | Probe: all meter names non-empty; QA functional meter-count check PASS. |
| P0-9 | Immutable profile snapshot: `api.generateIdeas` returns `GeneratedResult.profile`; form profile is never overwritten by a generation; `research/files/handoff` read `generationProfileOf(state)`; `isGenerationStale()` shows a visible "Profile changed since these sheets" notice with Regenerate; save errors carry `clientId`; mentor retry re-marks the failed turn instead of duplicating it; Ideas is reachable while loading (its skeleton state is real). | Probe: after editing to Customized/High/20 weeks/2 techs, research and project-files payloads still sent `difficulty:"medium", duration_weeks:12, skills:[]` (the Automatic snapshot) and AGENTS.md documented that snapshot; switching back to Customized showed 2 chips + High + 20 weeks intact. |
| P0-10 | Coarse-pointer sizes in `motion.css`: segmented options, doc-nav cells, tokens, tech chips (min 44×44), skip link, sm buttons. | Probe emulated coarse context: **no visible Atelier control below 44×44**; QA mobile 44px audit PASS. |

Extras found while re-shooting proof: the toast confirmation could cover the
sticky GenerateBar CTA on Atelier. Fixed with a `:has(.if-generatebar)` lift
(desktop above the bar, mobile above nav+bar); probe asserts `coversButton:false`.

### 7.2 P1 — closed where feasible

- `IdeaSheet` "why it fits" de-filled: hairline-separated marginalia, 60ch cap,
  no repeated pale panel; equal hierarchy preserved.
- Notices: body/title max-width 72ch globally.
- Documents: handoff sticky ≥1200 (verified `position:sticky/24px`); toolbar is
  one 56px row on desktop with labelled Copy/Download/ZIP(primary)/Regenerate and
  no source pill; 2×2 grid of 44px labelled buttons ≤1023; doc numerals visible;
  mobile tab strip ≈48px (49 measured) with scroll-active-into-view + fade mask.
- Atelier: inline field error with `aria-invalid`/`aria-describedby`, focus moved
  to the field, bar remains the single `role="alert"`; five difficulty options fit
  at 360 without clipping (padding-only fix, 13px type floor kept).
- Project: h1 capped at `--fs-section` with balance → ≤3 lines measured; mentor
  locked state is plain copy (no duplicate save button / second alert).
- Settings: heading moved to the content column, human-formatted check time
  (`Intl.DateTimeFormat`, raw ISO in `title`), "Botanical Intelligence" copy;
  duplicated LLM/Storage status removed from the sticky ledger (§03 remains the
  detailed status per the QA gate).
- Button loading geometry: icon slot reserved and label/status stacked in one grid
  cell; measured width **235.6 → 235.6px** while loading (no 108px growth).
- Copy/dead-state: save-error title/body de-duplicated, warning-dot ink, Ideas
  failed-regenerate retry action, mentor retry without duplicate turn, save-error
  client attribution, Ideas selected/skeleton branches wired, dead exports
  (`isDocKey`, `ALL_TECH`) and dead CSS (`.if-rule*`, `.if-stack`, `.if-cluster`,
  `.if-wrap-anywhere`, `.if-textarea`, unused success notice) removed.

### 7.3 Deferred (with reason)

- **M1 delete Project §05 Feasibility** — the current QA gate asserts the exact
  eight-section anatomy (`Brief, Why it fits, What you build, Stack, Feasibility,
  Build journey, Research dossier, Mentor`) and the §05 duration assertion.
  Removing the section without editing `scripts/frontend-test.mjs` (forbidden)
  would report a false functional failure. Needs a gate update first; Project
  remains 8.0.
- **M6 remove duplicated Settings status rows** — done in the ledger only (§03
  rows are asserted by the QA gate). Layout spec wanted status in both; review
  wanted none; this keeps the gate honest and removes the visible duplication.
- **M2 sticky Project section index** — not in the P1 bullet list and requires a
  full-width rule/grid restructure that the visual review itself calls risky;
  deferred to the next pass.
- **Guide contents hover affordance** — the contents list is deliberately static
  (no in-page anchor links because the hash router owns the URL); nothing to
  afford.

### 7.4 Verification (all actually run)

| Command | Result |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit` | **exit 0, clean** |
| `npm run check` | **29 passed / 0 failed** |
| `npm run build` | **success** — CSS 62.34 kB (gzip 10.44), JS 288.06 kB (gzip 88.08) |
| `node scripts/frontend-test.mjs` | **GREEN — 248 functional PASS / 0 FAIL, 7/7 audits PASS, 0 warnings, exit 0** (suite untouched) |
| Fix-pass probe (Playwright, deleted after run) | **33/33 checks** — sticky/gap, locked contrast 5.77:1, gated composition, snake_case, unique names, meter names, button width, snapshot payloads + round-trip, toolbar/tab geometry, sticky handoff, inline validation, 360 segmented, h1 lines, coarse 44px, toast/CTA non-overlap; no unexpected console errors |
| Scope | no diff in `server/`, `lib/`, `api/`, `vercel.json`, `.env*`, `scripts/check-logic.mjs`, `src/lib/types.ts`, `src/main.tsx`; no new dependencies |
| Proof screenshots | `.design-review/engineer2/`: `sticky-generatebar-390.png`, `sticky-generatebar-toast-390.png`, `locked-nav-1440.png`, `gated-1440.png`, `gated-390.png`, `documents-handoff-1440.png`; full suite log `.design-review/engineer2/qa-suite.log` |

### 7.5 Remaining risks for motion/QA

- The Atelier toast now floats above the GenerateBar (transient 4s) using `:has()`;
  browsers without `:has()` fall back to the bottom-right position, where a toast
  can overlap the bar's top edge. Modern Chromium/Firefox/Safari support it.
- `§05 Feasibility` still duplicates title-block metadata by design decision above;
  the visual-review M1 remains open until the QA gate is updated.
- Save/mentor/LLM live paths are still unreachable in this environment (DB off,
  invalid keys), so those remain statically verified only.
- Project sticky section index and full component dedup (Settings/Guide section
  shells) remain minor cleanup items.

---

## 8. Atelier v2 — The Commission Ledger (key vault, model deck, engine controls, visible logic)

Inputs: `10-ATELIER-V2-SPEC.md` (product/API contract) and
`11-ATELIER-V2-VISUAL.md` (authoritative composition/component/motion/copy specs;
amendments A1–A8 implemented). Backend was ready and live-tested; no backend files
(`server/`, `lib/`, `api/`, `.env*`) were changed by this pass.

### 8.1 Architecture

- **New libraries:** `src/lib/nvidia.ts` — the only key storage (`localStorage["ideaforge.nvidia.key"]`
  = `{key, savedAt}`), malformed-value handling, `maskKey`, `formatSavedAt`, key
  test state types. `src/lib/scope.ts` — the three real scope presets and note rule.
  `models.ts` (already shared with the server) gained `displayModelShort` / `modelIdTail`.
- **State (`workspace.ts`):** `Profile.notes`; `EngineSettings {model, temperature,
  top_p, max_tokens, enable_thinking}`; `KeyState` mirrored into the reducer from
  storage once; `Async<ModelCatalogue>`; `GeneratedResult` now carries immutable
  `profile` **and** `engine` snapshots plus the server's `EngineReceipt`.
  `isGenerationStale` compares the effective brief **and** the engine contract;
  saving/forgetting a key is identity-only and never marks a run stale.
- **API (`api.ts`):** `getModels()` (`GET /api/models`), `verifyKey()` (`POST
  /api/nvidia/verify`, returns valid/invalid_key/model_unavailable/unreachable),
  and `generate/research/project-files/mentor` all send `nvidia_model`,
  `temperature`, `top_p`, `max_tokens`, `enable_thinking`, `notes`, and the saved
  `nvidia_api_key` only when one is stored and a real request is made. Research,
  documents and the mentor reuse the generation snapshot's engine settings and the
  current saved key identity.
- **Components (`src/components/atelier/`):** `RunCard` (card ≥1024 / strip <1024),
  `BriefIndex`, `ScopePresets`, `NotesBrief`, `EngineStatusBand`, `EngineContract`,
  `KeyVault`, `ModelDeck`, `EngineControls`, `LogicPipeline` (+ exported
  `PipelineIndex`), `GenerationReceipt`, `logic-copy.ts`; Ideas gained
  `IdeaReceiptStrip`. `AtelierView` is the 12-col frame (`main 1–9` + sticky
  `rail 10–12`, 6-col inner section grid), `AtelierHero` carries the mechanism h1,
  lead, ModeSwitch and four-band index. `src/styles/atelier-v2.css` is imported
  after `views.css`; only Atelier + the Ideas strip are styled. No other view was
  restyled.
- **Composition:** `01 BRIEF` (interests → presets → notes, margin `BriefIndex`),
  `02 PRACTICE` (Automatic summary or the existing 54-chip palette + constraints,
  de-carded margin `SkillSummary`), `03 ENGINE` (plate → key vault → model deck →
  controls, margin `EngineContract`), `04 LOGIC` (five live steps + chain + JSON
  shape + formula + receipt, margin `PipelineIndex`). Below 768 `03`/`04` are
  instant disclosures with summary lines (`hidden` only while collapsed; CSS
  forces them open ≥768); the RunStrip sits in flow above the bar, and the
  interests field is clear of the bar at 390 **and** 360.

### 8.2 Security contract (verified, not assumed)

- Typing a key causes **0** requests and **0** storage writes; Save is the only
  commit path and persists only `ideaforge.nvidia.key`.
- Reload restores the value **masked** (password input + "Stored … this browser
  only" chip); Forget confirms in the shared Dialog (Cancel focused) and removes
  storage, showing "Key removed from this browser.".
- Test is the only caller of `/api/nvidia/verify` and uses the draft key for that
  click only; synthetic key ⇒ honest rejection; the live dev key ⇒ `Valid — 30
  models available · Ultra 550B present`, and the plate turns forest `PRIMED`
  only after that real result.
- The raw key appears only in the password input's value (documented storage
  location). It never appears in any other DOM attribute, `title`, `aria-label`,
  text, URL, console output, toast, or storage key. A generation with a typed but
  unsaved key sends **no** key field; a generation with a saved key sends it in the
  POST body (never the URL).
- The managed server engine remains the no-key fallback and Generate is never
  disabled for lack of a key; fallback runs are named, never presented as a model.

### 8.3 Verification actually run

| Command / script | Result |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit` | **exit 0, clean** |
| `npm run check` | **29 passed / 0 failed** |
| `npm run build` | **success** — CSS 94.89 kB (gzip 14.56), JS 333.41 kB (gzip 100.48) |
| Live browser verification (`verify.mjs`, real key) | **26/26** — key save/reload/forget/test states, armed plate `rgb(31,61,40)`, notes+engine payload, receipt strip (`3/3 returned · 0 discarded`, real elapsed), engine-change STALE, 390 input above bar, 1024 frame main 651 / rail 201, six-width no-overflow, no key leak |
| Cross-view payload flow (`flows.mjs`) | **11/11** — unsaved draft never sent; research / project-files / mentor all carry engine fields + saved key and the notes snapshot; Ideas/Project/Documents/Guide/Settings still render with one h1 and no horizontal scroll |
| Rendered audit (`audit.mjs`) | contrast **0 violations**, coarse-pointer **0 undersized targets**, reduced motion **0 animations/transitions**, content opacity 1 |
| Screenshots | `.design-review/atelier-v2/`: `atelier-armed-1440.png`, `atelier-armed-full-1440.png`, `atelier-stale-1440.png`, `atelier-1024.png`, `atelier-390-engine-open.png`, `atelier-390-engineplate.png`, `atelier-390-full.png`, `ideas-receipt-1440.png` |

### 8.4 Deviations / notes for QA and design

- **Model copy is server data.** Card names, ids, params and blurbs come from
  `GET /api/models` (the authoritative payload). The spec's expected table is the
  expected payload, not a substitute; loading shows skeleton geometry and failure
  shows an honest Notice + Retry, never invented models.
- **Page length.** At 1440 the fully-expanded Atelier is ~5,045 px (the spec
  predicted ~2.6–3k). The extra height is the complete KeyVault handling ledger,
  real controls and the five-step JSON/formula/receipt section. No filler was
  added; a later density pass could fold the long JSON shape behind a disclosure
  without losing the logic.
- **Old QA suite.** `scripts/frontend-test.mjs` still asserts Atelier **v1**
  (`.if-sessionledger`, section titles `Your practice/Technology palette/
  Constraints`, one-section Automatic, 54-chip assertions in old order) and its
  real-model waits are shorter than Ultra's 45–90 s generation. It was not edited
  (per instruction). It aborts at v1 selectors; the new acceptance list in
  `11` §8 must drive the QA extension. Non-Atelier views were re-checked
  independently in `flows.mjs`.
- **Engine plate height** is 76 px at 1440 after shortening the state sub-lines;
  it grows when a long custom model id wraps.
- **Toast policy:** no toast is produced on the Atelier; Save/Test/Forget copy is
  inline in the KeyVault status line (the result is the only live region).
- The slider's only inline style is the `--range-fill` state custom property; no
  gradient, no `accent-color`, no other inline layout style, no pill/gradient/
  purple/glass additions, no fabricated counts or progress.
- Vite's dev watcher occasionally served a stale transform after atomic file
  rewrites during this pass; files were touched/re-requested before verification.
  No source workaround was added.

---

## 9. Fix pass 3 — security, collision and composition closure

Inputs: `12-ATELIER-V2-REVIEW.md` §4 (D1–D12) and `13-ATELIER-V2-QA.md` D1/D2.
No backend, `.env*`, `scripts/frontend-test.mjs`, or dependency changes. Only the
Atelier surface (plus the shared `--genbar-h`/`--warning-ink` tokens) changed.

### 9.1 Items closed

| # | Change | Evidence |
|---|---|---|
| **D1** | `#if-nvidia-key` is now **uncontrolled** (ref + React state from `onChange`, DOM value set as a property only) with a defensive `removeAttribute("value")` after every render and on unmount. Typing never serialises the key. | Synthetic-marker probe: `body.innerHTML` false, `getAttribute("value") === null`, `input.value` holds the draft, no element attribute contains the marker. Save → reload masked → Forget still pass. |
| **D2** | Eye moved **inside** the field: absolute right 8px / vertically centred, 32×32 (44×44 on coarse to meet the 44px QA floor; review said 40), input `padding-right:44/56px`, tooltip above (`Hide/Show key`). | Probe at 1440: input `[458,870,484,44]`, eye `[902,876,32,32]` fully inside; at 390: input `[20,610,350,44]`, eye `[322,612,44,44]` fully inside (44px QA floor wins over the 40 spec by 4px). |
| **D3** | Automatic drops the 363px Practice stub; a single ruled `STACK` row inside Brief reads "Automatic — the engine chooses from all 54 technologies; medium, 12 weeks." and keeps the "Choose stack & constraints" action. Practice (palette + constraints) renders only in Customized. Numerals and the band index are mode-honest: Automatic `01 BRIEF · 02 ENGINE · 03 LOGIC`; Customized `01–04`. | Probe: Automatic sections `["Brief","Engine","Logic"]`, 3 index cells, tabs `02`/`03`, no `#if-atelier-practice`, 54 in copy; Customized 4 sections/4 cells with Practice. |
| **D4** | Logic starts **collapsed on every first visit** (engine still opens by default ≥768) and remembers expansion in `sessionStorage["ideaforge.atelier.logic-open"]` for the session. The four-band index moved out of the hero and is now `position:sticky; top:0` with an opaque stone ground. | Collapsed default, height grows `3,584 → 4,879` when opened, sticky top = 0 after scrolling 700px. |
| **D5** | Formula uses `white-space: pre-wrap; overflow-wrap:anywhere`; both blocks get a 1px rule, 2px radius and mono caption plates (`SCORING FORMULA`, `EXPECTED JSON SHAPE`). JSON preview is exactly 12 compact lines including every key (`roadmap` included) with a `Show full shape`/`Show less` disclosure (16-line pretty shape). Rank prose shortened to 104 chars. | Probe: formula `scrollWidth ≤ clientWidth` + `pre-wrap`; captions exact; preview 12 lines, full 16; rank 104 chars. |
| **D6** | −/+ are 32px bordered square buttons (44px coarse) with border-control, hover `--wash-hover`, pressed `--wash-active`, disabled at clamps, aria-labels. | Probe: both 32×32/1px border desktop; 44×44 coarse. |
| **D7** | Model card title zone reserves two lines with `line-height: var(--lh-title)`; TOTAL/ACTIVE rows now align. | Probe: TOTAL tops `[-1734, -1734]`. |
| **D8** | `h3 "Parameters"` above the sliders; logic step titles are `h4`. | Probe: h3 list includes "Parameters"; 5 × `H4`. |
| **D9** | Ideas receipt strip ≤640px is a single-column label/value list (no orphan cell). | Probe at 390: 3 full-width rows, no horizontal scroll. |
| **D10** | 1024–1199 hides the rail card and uses the in-flow RunStrip; the rail returns ≥1200. | Probe: 1024 rail `none`/strip `block`; 1200 rail `block`. |
| **D11** | Stale sentence appears once (RunCard STALE block); readiness line no longer repeats it. | Probe: "Profile or engine changed" count 1. |
| **D12** | MANAGED plate gets stone ground + forest state word (same weight); forest remains earned only by PRIMED. | Probe: `rgb(215,210,200)` ground, `rgb(31,61,40)` state colour. |
| **QA-D1** | `--genbar-h: 72px` at ≥1024 so the 2px border yields a **74px** outer bar; mobile stays 66px. | Probe: 74px at 1440/1024, sticky. |
| **QA-D2** | `--warning-ink: #73521d`. | Measured 4.72:1 on stone (was 4.49:1). |

Additional fix found by the pass: the key status line now prioritises the Test
result over the transient "Saved" message, and Escape re-masks while the eye
button has focus. Save no longer force-focuses the stored chip (so keyboard users
can Tab from Save straight to Test); this is a deliberate deviation from `11`
§3.8's "focus moves to the stored chip" to keep the keyboard journey working.
The Save status is still announced by its own `role="status"` line.

### 9.2 Page heights (measured, 1440×900)

| State | Before (`12` §4 / implementation §8) | After |
|---|---|---|
| Automatic, default (Logic collapsed) | 5,045 px | **3,584 px** (−1,461) |
| Automatic, Logic opened | — | **4,879 px** |
| Customized, default (Logic collapsed) | 6,360 px | **4,842 px** (−1,518) |
| 1024 Automatic | 5,559 px | **3,891 px** |
| 390 Automatic (collapsed) | 2,407 px | **2,286 px** |

### 9.3 Verification (all run)

- `tsc --noEmit` exit 0; `npm run check` **29/29**; `npm run build` success —
  CSS 98.50 kB (gzip 15.00), JS 335.20 kB (gzip 100.92).
- Fix-pass-3 probe: **41/41** checks (D1 leak, D2 containment 1440/390, D3 mode
  composition/index, D4 collapse+memory+sticky, D5 blocks/JSON/rank, D6 stepper,
  D7 alignment, D8 headings, D9 receipt, D10 rail breakpoint, D11 once, D12
  presence, tokens, six-width overflow, keyboard-only eye→Save→Test→Generate,
  reduced motion, page heights).
- Rendered audit: **0** contrast violations, **0** undersized coarse targets,
  reduced motion 0 animations/transitions with content visible.
- Live key verification was re-attempted after the changes; the dev NVIDIA
  endpoint answered `unreachable` on this run (`Could not reach NVIDIA`), a
  network/environment state, not a UI result. Save/reload/Forget and the Test
  request path were re-verified with the synthetic key and a mocked valid verify
  response; the prior pass's real-key success (`Valid — 30 models available ·
  Ultra 550B present`, real Ultra generation 84,627 ms) is unchanged in behaviour
  because D1–D12 touch no request semantics.
- Screenshots: `.design-review/fixpass3/final-1440-top.png`,
  `final-1440-full.png`, `final-1440-engine-managed.png`,
  `final-1440-engine-primed-eye.png`, `final-1024-top.png`,
  `final-390-top.png`, `final-390-full-collapsed.png`,
  `final-390-engine-open.png`, `final-390-logic-open.png`,
  `final-1440-customized-top.png`, `ideas-receipt-390.png`.

### 9.4 Assertions the QA suite must update (`scripts/frontend-test.mjs`)

1. §1 line ~258: Automatic now has **3** `.if-section__title` values
   `["Brief","Engine","Logic"]`; assert 4 only in Customized.
2. §1 line ~259: Automatic index labels are `["BRIEF","ENGINE","LOGIC"]`;
   Customized remains the four-band set.
3. §10 keyboard (~703–704): Save no longer moves focus to the stored chip.
   Forward **Tab** from Save reaches `Test key`; the `Shift+Tab` step is obsolete.
4. §13 responsive (~817): `document.querySelectorAll(".if-section__title").length`
   is **3** in Automatic at every width, not 4.
5. §13 responsive (~818): the rail-to-strip breakpoint is now **1200px**, not
   1024 — at 1024 expect `runstrip` and no `runcard`; at ≥1200 expect the card.
6. §13 (~821): the GenerateBar 76px warning no longer fires; the bar is 74px at
   1440/1024.
7. Any assertion that Logic is open by default at desktop must first click
   `Show logic` (DOM text checks still pass while collapsed; visibility checks
   need the disclosure).
8. Mobile fold assertions are unchanged: both `Show engine` and `Show logic`
   remain the collapsed default at 390/360.

---

## 10. Atelier v3 — field kit, streaming, genres, per-file dispatch

Inputs: `14-ATELIER-V3.md`, `15-ATELIER-V3-VISUAL.md`. Backend contract was
already shipped and was **not modified**. No new dependencies; no edits to
`scripts/frontend-test.mjs`, `.env*`, or the server.

### 10.1 Atelier

- Automatic/Customized are gone. Four always-on bands: **01 BRIEF · 02 STACK ·
  03 ENGINE · 04 LOGIC**, sticky under the viewport top.
- §01 starts with the **project description** (textarea, live 0/1,000 counter,
  sent verbatim in every request), then interests, scope presets, difficulty and
  weeks. §02 carries **12 languages in 5 groups** and the **8-row full-stack
  ladder** (ordinal, group, state); both write `profile.languages`/`profile.layers`
  and contribute concrete tools to `skills` through `tech-v3.ts`. An optional
  *Specific tools* disclosure is the only derived catalogue affordance.
- §03 keeps the v2 key vault/model deck/parameters and gains a v3 request
  contract margin (description chars + composition). §04 stays the folded logic
  channel with the formula/JSON blocks from the fix pass.
- Generate now routes immediately to `#/ideas`; the bar shows
  `Composing three sheets… (Ns)` and a `View live stream →` link while loading.

### 10.2 Streaming (Ideas)

- The stream lives in `App` (`stream` slice + `AbortController`), so navigation
  does not kill it. `POST /api/generate/stream` is parsed by a small SSE reader in
  `api.ts` (named events, multi-line frames, unknown events ignored).
- `IdeasView` renders the composer while composing: 44px five-phase rail
  (`Brief→Engine→Stream→Guard→Rank`, server labels appended to the console),
  188px mono thinking console (auto-follow with a pause/follow control, reduced
  motion safe), elapsed timer, Cancel, and three labelled slot frames that use the
  real genre names. Slot lamps change only on `slot` events. On `done` the band
  collapses to the existing receipt strip and the completed genres fill the same
  order; on `error` a recoverable Notice (Try again / edit brief) replaces it.
- Fallback completes honestly as `TEMPLATE FALLBACK` with the receipt showing
  `deterministic`; a fallback stream can finish before the composer paints, which
  is truthful rather than a fake delay.

### 10.3 Three genres, one frame

`IdeaSheet` now implements three genuinely different compositions with the
identical caption/title/metadata/why/fit/stack/action frame:

- `01 Narrative dossier`: margin metadata + lede + pale-sage why-note + evidence ledger.
- `02 Feature ledger`: two-column numbered inventory, why aside, evidence rail.
- `03 Build sheet`: build spine (roadmap) + definition-of-done checklist + evidence rail.

No top pick, no enlarged first sheet, one `Placemark this project` action per
sheet (Lucide `MapPin` 16, `aria-label` includes the title).

### 10.4 Project + placemark

Project header adds the `PLACEMARKED · Chosen from three sheets` state marker above
the h1. §01 keeps the summary and adds `YOUR BRIEF · PASSED VERBATIM` from the
generation snapshot (never live form state). §04 becomes “What we’re building
with”: snapshot languages, ordered layers, implied tools, then the idea stack and
matched skills. The existing eight sections, research and mentor are untouched.

### 10.5 Documents — five requests, one ledger

- On mount the app requests `GET /api/project-files/plan`; the five rows come from
  that server contract (no hardcoded sixth file). Nothing is generated on load.
- The queue runs **sequentially**, one `POST /api/project-files/:doc` at a time in
  plan order. Each body carries the selected idea, profile description/languages/
  layers/skills, research, engine fields and `context.docs` containing every
  earlier **done** file; `carriedFiles` is displayed per row. Context grows
  `0 → 4` as verified from the network.
- Each row has its own `Not started / Queued / Generating… / Done · n chars /
  Failed` state, a Retry on failure that re-sends only that file, and a
  Regenerate action. A successful file marks later done files `STALE`; a failed
  file keeps its previous content and flags it stale. The context rail shows
  Project (MapPin 14 + Placemarked), profile counts, research, engine, sibling count
  and the 6,000-char per-file limit.
- Preview/copy/download are per done file; ZIP/`AGENTS.md` unlock only at 5/5.
  The pack pill distinguishes all-template, all-AI and mixed sources. A failure
  never blocks the remaining rows.

### 10.6 Persistence

`sessionStorage["ideaforge.workspace.v3"]` holds profile (including description,
languages, layers), engine snapshot, generation, selected project id, research and
all five document entries. It is written after every meaningful commit and read
during reducer initialisation, so reload and navigation restore the route/rows/
placemark; the route is restored to the project when a project is placemarked and
the user reloads on Atelier/Ideas. The NVIDIA key is **not** in the snapshot (it
stays in `localStorage` until Forget). Settings shows the real snapshot time,
project and counts, and `Clear session` removes the snapshot + session id, keeps
the saved key, and routes to Atelier; the immediate empty-state write is skipped
so the snapshot really is gone.

### 10.7 Compatibility adapter (removed in fix pass 4)

> Superseded by §11.1: the backend now accepts description-only briefs
> (`notes` ≥ 10 chars) plus languages/layers, so this adapter was deleted and
> requests send exactly the user's interests/skills.

The shipped `/api/generate`/`/stream` parser still rejects a body with no
`interests` **and** no `skills`, although v3 makes description-first briefs valid.
The client adapts without inventing a category: if nothing else is chosen it uses
interest words already present in the user's description (from the canonical
interest pool), falling back to the neutral `software` token only to pass
the legacy validator. The description remains the real brief; this should be
removed when the parser accepts notes-only requests.

### 10.8 Verification

- `tsc --noEmit` 0; `npm run check` **29/29**; `npm run build` success —
  CSS 119.19 kB (gzip 17.90), JS 362.60 kB (gzip 108.55).
- Deterministic v3 probe (`.design-review/v3/verify.mjs`, :5199 → :5099):
  **61/61**, covering four bands/12 languages/8 layers, real SSE fallback end to
  end, mocked SSE reasoning/slots/phase rail/elapsed/cancel, three genre classes,
  placemark → project header/brief/stack, five ordered per-file posts with context
  `[0,1,2,3,4]`, per-file failure + Retry + later `STALE`, ZIP/handoff 5/5,
  reload persistence and route, Settings clear-session, six-width overflow and a
  keyboard-only journey. Console clean in every context.
- Single live probe on :5173 (permitted once): reached Ideas and completed in
  **573 ms** as `TEMPLATE FALLBACK · deterministic`; the provider was unavailable
  for this run, so real reasoning was not observable. The mocked probe proves the
  console/phase/slot/cancel rendering against the exact event contract.
- Screenshots: `.design-review/v3/final-atelier-1440-top.png`,
  `final-atelier-1440-stack.png`, `final-atelier-1440-logic.png`,
  `final-atelier-390-top.png`, `final-atelier-390-stack.png`,
  `final-composer-1440.png`, `final-composer-390.png`, `ideas-1440.png`,
  `ideas-390.png`, `project-1440.png`, `project-390.png`,
  `documents-1440.png`, `documents-390.png`, `settings-cleared.png`,
  `live-*.png`.

### 10.9 Known deviations / notes for QA

- The deterministic fallback stream can complete before the composer is visible;
  no artificial minimum delay was added. Only real phase/slot events move the UI.
- Description-only generation uses the compatibility adapter in §10.7.
- At the 1024–1199 breakpoint the Atelier rail stays hidden (v2 D10) and the
  in-flow RunStrip is used; ≥1200 shows the rail card.
- `scripts/frontend-test.mjs` was not edited (QA said it will be rewritten). It
  still targets v2 mode switches, the old Practice band and the v2 sheet action;
  QA should replace those with the v3 selectors above rather than patching them
  piecemeal.





---

## 11. Fix pass 4 — state honesty, contrast, vocabulary, density

Inputs: `16-ATELIER-V3-REVIEW.md` D1–D10 and `17-ATELIER-V3-QA.md` A1/A2/M1–M5.
No backend, `.env*` or `scripts/frontend-test.mjs` edits; no new dependencies.

### 11.1 Blocking defects

- **D1 stale Documents (fixed).** `docs/stale-all` is now dispatched from
  `handleProfileChange` and `handleEngineChange` whenever any generated document
  has content, so changing the description/languages/layers/difficulty **or any
  engine parameter** marks every generated document `stale`. The queue head reads
  `5 of 5 done · 5 stale`, a neutral band says “Pack generated from an earlier
  brief or engine…”, each row carries `STALE` + `Re-run`, and the request bar
  offers `Re-run stale`. ZIP stays available but is labelled
  `Download all (ZIP) · includes stale files`; the AGENTS handoff carries the same
  warning. `Re-run stale` sends exactly the stale files and clears their state on
  success. The existing later-file-on-PLAN rule is unchanged.
- **D2 cancel (fixed).** `stream/cancel` is now a terminal `cancelled` state,
  distinct from `error`. With no previous run: h1 `Composition cancelled`, an
  **info** Notice “Generation cancelled — nothing was saved. Your brief and stack
  are untouched.”, Try again / Edit the brief; no red failure. Cancel also guards
  on `controller.signal.aborted` so a closed/aborted mock body can never overwrite
  the neutral state with an error. With a previous completed run, cancel restores
  that board (three sheets) and shows no error.
- **A1 contrast (fixed).** New `--ink-on-stone-muted: #4f5850` (computed 4.9:1 on
  `--stone`) replaces muted ink for the description counter, composition/chosen
  labels, all layer rows and the rest of the stone-rendered small text (hints,
  genre meta, slot captions, document summaries). A 162-element sweep of visible
  ≤13px text on stone reports **0 WCAG AA violations, minimum 4.9:1**.
- **A2 vocabulary (fixed).** Layers are now exactly `Frontend · Backend ·
  Database · AI/ML · Mobile · Cloud · DevOps · Testing & Design` (ids, visible
  names and request values identical; grouped BUILD/SPECIALISE/OPERATE with the
  original ordinals). Languages are the requested 12 in canonical order with
  **PHP restored** and HTML/CSS removed from the language picker:
  Python, JavaScript, TypeScript, Java, C++, C#, Go, Rust, PHP, Kotlin, Swift,
  SQL — grouped WEB/GENERAL/SYSTEMS/MOBILE/DATA. The request body was captured
  with all eight layer values and `languages: ["PHP"]`.

### 11.2 Also fixed

- **Density:** §02 is side-by-side on desktop (languages left, eight layers as a
  two-column grid), chips are 32px (44 coarse), layer rows 40px (44 coarse/mobile),
  tool disclosure collapsed and disabled copy honest, section rhythm tightened.
  Atelier default height at 1440 is now **3,977 px** (was **4,948 px**; review
  target ≤4,000; v2 was 3,584). 1024/768/390 keep all controls; the layer row
  `Testing & Design` spans the grid instead of wrapping.
- Zero-selection tools row now reads `Specific tools · choose a layer to narrow
  the tools`, is `aria-disabled`/disabled, and never says “54 implied”.
- `#if-description` gets `aria-invalid` + `aria-errormessage` and the exact
  validation copy when Generate is pressed with an empty brief; description
  threshold aligns with the backend (≥10 chars, or interests/stack).
- Thinking console body is `role="log" aria-live="off"` with its label.
- Settings `Clear session` shows the restored **“Session cleared”** toast.
- Genre balance: shared min-height gives 520/520/560 px at 1440 (7.7% spread,
  target 15%) and 840/840/840 at 390; no content hidden.
- Project §04 with no composition renders one honest line + “Choose languages at
  the Atelier” link instead of three dead rows.
- READY/DONE unified to “done”; receipt elapsed <100 ms prints `instant`.
- Copy deck aligned: hero “Describe it. Watch it think.” + new lead; §02 lead;
  GenerateBar hint; Documents h1 “Project documents”; row action `Re-run`;
  BriefIndex 4 rows; RunCard 6 rows (Description/Stack/Horizon/Difficulty/Engine/
  Sheets) and readiness copy; CompositionSummary 3 counts + chosen lists + Clear
  composition.
- Generation no longer injects synthetic interest words; description-only bodies
  send `interests: []`, the real `notes`, languages/layers and derived skills.

### 11.3 Verification

- `tsc --noEmit` 0; `npm run check` **29/29**; `npm run build` success —
  CSS 125.05 kB (gzip 18.75), JS 366.54 kB (gzip 109.41).
- `.design-review/fixpass4/verify4.mjs` (:5199 → :5099): **40/40** — structure,
  layers/languages, page height, 162-element contrast sweep, aria-invalid,
  description-only body with real layer values, genre heights, both cancel paths,
  five sequential document requests with `[0,1,2,3,4]` context growth,
  profile-change stale (5 rows/banner/ZIP/handoff), stale re-run (5 requests,
  context regrowth) and engine-change stale.
- `.design-review/fixpass4/regression.mjs`: **35/35** — six widths × four views no
  overflow, key vault save/masked reload/Forget/no DOM leak, persistence reload
  with five documents, keyboard-only Generate + placemark, reduced motion, clean
  consoles.
- Evidence: `atelier-1440.png`, `atelier-1440-full.png`, `documents-stale.png`,
  `documents-stale-engine.png`, `documents-stale-cleared.png`,
  `cancel-neutral.png`, `ideas-390.png`, plus `verify.json` / `regression.json`.

### 11.4 Final gate fix — QA §11–14

- **R1:** ≤767px `.if-langchip` is 44×44 (min-width and min-height), layer rows/tool chips/
  tools disclosure are 44px; coarse-pointer tablets also get 44px rows. Measured at
  390/360: chips `44×44`, rows 44, tools 44; 768 coarse rows 44.
- **R2:** 768–1023px GenerateBar hint is hidden and summary/loading/error text truncates on
  one line (never hidden). Measured bar: 1440/1280/1024/768 = **74px**, 390/360 = **66px**;
  768 loading state also 74px with visible status.
- **R3:** description field: 140px at 1440/1280, **120px at 1024/768**, 104px at 390/360.
- **R4:** cancel Notice keeps the outcome sentence once (no duplicated title).
- Verification: tsc 0, `npm run check` 29/29, build success (CSS 125.96kB/18.88 gzip);
  gate measurements 33/33, regression 35/35, no overflow at six widths.
- Evidence: `.design-review/fixpass4/gate.mjs`, `gate.json`.
