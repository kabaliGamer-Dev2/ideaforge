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

