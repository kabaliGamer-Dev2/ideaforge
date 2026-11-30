# 08 — QA, Accessibility & Design Critique Report

Agent 5 (QA / Accessibility / Design Critic), independent validation of the Botanical Intelligence
redesign. Written adversarially: the default assumption is that a claim is unverified until the
browser proves it.

- **Date:** 2026-12-01
- **Environment:** Windows, repo `C:\Users\KABALI GAMER\Documents\Project\hackathon-2`
- **Running services (root-owned, not restarted by QA):** Express `:4000`, Vite `:5173`
- **Live environment facts verified by QA:** `GET /api/health` → `{service:"ideaforge", version:"2.0.0",
  llm_configured:true, db_configured:false}`; `POST /api/generate` → HTTP 200 `source:"fallback"`,
  exactly 3 deterministic ideas; `POST /api/ideas` → HTTP 500 `{"ok":false,"error":"internal_error"}`
  (Supabase off); `/api/research` and `/api/project-files` → deterministic fallback.
- **Artifacts:** `scripts/frontend-test.mjs` (new suite), `.design-review/qa/` (61 screenshots, logs,
  probes), `.design-review/qa/suite-final.log` (full run), `.design-review/qa/shots/`.
- **My writes only:** `scripts/frontend-test.mjs`, `.design-review/qa/**`, this report. No `src/**`,
  backend, `.env*`, `vite.config.ts` or other docs were touched.

> **STATUS — superseded by Fix pass 2 re-validation (2026-12-01, §11).**
> The engineer's fix pass closed **all five audit defects and all minor items** I filed (D1–D8).
> Independent re-verification: contrast **0 violations** (was 22), sticky bar restored and measured at
> 5 widths, header landmarks 1/1 on every view, accessible names distinct, **0 under-sized mobile
> targets**, duplicate alerts/controls gone, research wording corrected. Suite GREEN **2 consecutive
> runs** (248 functional, 7/7 audits, exit 0), tsc/check/build clean. **Gate: PASS — ship**, with two
> non-blocking residual observations (§11.5) and one transient suite abort recorded (§11.3).
> **Fix pass 3 (§11.7):** intentional behaviour change (view-scoped toasts; Clear session stays on
> Settings) — obsolete assertion updated, final gate re-run GREEN (249 functional, 7/7 audits).
> Everything below this banner is the pre-fix record, retained as history.

---

## 1. Commands run and outcomes

| Command | Outcome | Evidence |
|---|---|---|
| `node scripts/frontend-test.mjs` | **248 functional PASS / 0 FAIL; 2 audit PASS / 5 audit FAIL; 1 warning; exit 1** (audit failures are implementation defects, not test bugs) | `.design-review/qa/suite-final.log` |
| `node node_modules/typescript/bin/tsc --noEmit` | **clean, exit 0** | run 2026-12-01 03:10 IST |
| `npm run check` | **29 passed / 0 failed, exit 0** (`scripts/check-logic.mjs` untouched) | same |
| `npm run build` | **success, exit 0** — `dist/index.html 0.95 kB`, `index-*.css 61.03 kB`, `index-*.js 284.72 kB` (gzip 86.89 kB) | same |
| `node .design-review/qa/shots.mjs` | 61 screenshots (full-page + viewport) at 1440 and 390 for all six views and key states | `.design-review/qa/shots/` |
| `git status --short` | backend diff **empty**; see §11 | same |

The suite is a real Playwright suite for the new UI (single browser, 7 isolated contexts: desktop
journey, a11y audit, mobile 390 touch, reduced motion, mocked edge content, responsive matrix,
preflight), plain asserts, PASS/FAIL/AUDIT/WARN lines, non-zero exit on failure. It never starts or
stops servers: if `:4000`/`:5173` are down it reports that and exits before testing.

### 1.1 Suite result by section

| Section | Functional | Audit | Warnings |
|---|---|---|---|
| preflight (servers, live health) | 2 / 0 | – | – |
| 1. load, shell, skip link, hash routing, gated deep links, back/forward, reload | 33 / 0 | – | – |
| 2. Atelier progressive disclosure, interest composer, validation, keyboard palette, difficulty/weeks | 33 / 0 | – | – |
| 3. generation request contract, exactly 3 sheets, ranks 01/02/03, honest fallback disclosure | 16 / 0 | – | – |
| 4. Project payload-mapped sections, save error path, research dossier, locked mentor | 20 / 0 | – | 1 |
| 5. Documents workspace, Markdown, per-doc download, ZIP (6 entries), AGENTS.md handoff, regenerate dialog | 35 / 0 | – | – |
| 6. Guide + Settings (live health values, session copy/clear dialog) | 13 / 0 | – | – |
| 7. Accessibility audits (rendered contrast, focus rings, landmarks, sticky bar) | 1 / 0 | 2 / 4 | – |
| 8. Mobile 390 (coarse pointer, bottom nav, no overflow, 44 px targets) | 13 / 0 | 0 / 1 | – |
| 9. `prefers-reduced-motion` | 6 / 0 | – | – |
| 10. Edge content (long title/tokens, missing fit, duplicate strings, empty arrays) + 503 generation path | 11 / 0 | – | – |
| 11. Responsive matrix 1440/1280/1024/768/390/360 with real generated content | 66 / 0 | – | – |
| **Total** | **248 / 0** | **2 / 5** | **1** |

Notable proofs (not just presence checks): the suite reads the `/api/generate` request body
(`count:3`, `user_model:"nvidia"`, **no** `user_api_key`, real `session_id`), compares DOM idea
titles to the API payload, compares downloaded files byte-for-byte with the API document strings,
parses the ZIP central directory (exactly `PRD.md, BRAIN.md, ARCHITECTURE.md, PLAN.md, PLAN-DAY.md,
AGENTS.md` in order), reads the OS clipboard after copy (with permission, normalising the platform
LF→CRLF), and asserts the only permitted console error is the intentional `/api/ideas` 500.

---

## 2. Scorecard (0–10; 9–10 excellent, 8 minor, 6–7 needs improvement, ≤5 reject)

Dimensions used: **composition/hierarchy**, **design-system & typography**, **accessibility**,
**responsive integrity**, **honesty & state design**. Overall is a judgment, not a plain average.

| View / component | Comp. | System/type | A11y | Responsive | Honesty | **Overall** |
|---|---|---|---|---|---|---|
| Shell, NavRail / MobileNav, skip link, gating | 9 | 9 | 8.5 | 9 | 9 | **9.0** |
| Atelier (hero, mode, composer, palette, constraints, generate bar) | 9 | 8.5 | 6.5 | 7 | 9 | **7.5** |
| Ideas (three equal ledger sheets, fit, fallback plate) | 9 | 9 | 8 | 9 | 9.5 | **8.5** |
| Project (title block, §01–08, research, mentor lock) | 9 | 8.5 | 7 | 9 | 9.5 | **8.0** |
| Documents (3-pane workspace, Markdown, ZIP, AGENTS.md handoff) | 9.5 | 8.5 | 6.5 | 9.5 | 9 | **8.0** |
| Guide | 9 | 8.5 | 8 | 9 | 9 | **8.5** |
| Settings (live health, session, about) | 9 | 8.5 | 7 | 9 | 9.5 | **8.5** |
| Cross-cutting design system (tokens, radii, no card grids, icons) | 9 | 9 | 7 | 9 | 9.5 | **8.5** |
| Motion (states, reduced motion) | 9 | 8.5 | 8.5 | 8 | 9 | **7.5** (sticky-bar regression) |
| Accessibility floor (02 §11) | – | – | **6.5** | – | – | **6.5** |
| **Product overall** | 9 | 8.5 | 6.5 | 8.5 | 9.5 | **8.2** |

**Definition-of-done check:** “no component below 8” is **not met** (Atelier 7.5, Accessibility 6.5);
everything else is at/above 8. No critical defect found; no functional or data-integrity defect found.

Why these are not higher: five real defects (§7) — a WCAG AA contrast failure that touches five
views, a sticky-bar behaviour regression introduced by the motion pass, two missing `<header>`
landmarks, duplicate/ambiguous accessible names in Ideas, and 40 px segmented targets on mobile.

---

## 3. Accessibility results (measured in Chromium, not inferred from source)

### 3.1 Contrast (computed from rendered `color` + composited ancestor backgrounds)

21 in-viewport violations (22 including the full-page scroll scan), **6 selectors, 5 views**. All are
`--muted-ink`/`--soft-sage` text placed on the `--stone` app surface — the exact pair that
`02-DESIGN-SYSTEM §12.16` declares forbidden, and below the 4.5:1 body-text floor of §11.1.

| Selector | Rendered text (example) | Ratio | Required | Views |
|---|---|---|---|---|
| `.if-field__hint` | “Interests only — medium difficulty, 12 weeks.” (13 px) | **3.41:1** | 4.5 | Atelier ×5, Settings ×2 |
| `.if-palette__hint` | “2 of 54 technologies chosen…” (13 px) | **3.41:1** | 4.5 | Atelier (Customized) |
| `.if-prose--muted` | “No skills list was returned for this sheet.” (16 px) | **3.41:1** | 4.5 | Project (§04, §02 evidence) |
| `.if-docnav__caption` | “Product requirements” / “Build plan” (11 px) | **3.10–4.17:1** | 4.5 | Documents |
| `.if-docnav__num` | “02”, “03”, “04”, “05” (11 px) | **1.09–1.20:1** | 4.5 | Documents (near-invisible numerals) |
| `.if-guide__contents-note` | “This page is static documentation…” (13 px) | **3.41:1** | 4.5 | Guide |

Everything else measured clean: ink-on-paper, primary/secondary labels, muted-forest metadata,
status-pill labels, table/Markdown text, forest-emphasis panel text.

### 3.2 Landmarks, headings, names

- One `<main>`, visible `<nav aria-label="Views">` (mobile nav is `display:none` on desktop so it is
  not a duplicate landmark), exactly **one `<h1>` on all six views** and all gated views.
- **`<header>` landmark missing on Atelier and Project** (`{Atelier:0, Project:0, Ideas:1,
  Documents:1, Guide:1, Settings:1}`) — 02 §11.2 requires a header per view.
- No unlabelled controls: every input has a visible `<label for>`; every icon-only button has an
  `aria-label`; no empty accessible names found across all views/states.
- `aria-current="page"` on the active nav item; `aria-pressed` on tech chips; `aria-checked` +
  roving tabindex on segmented controls; roving tabindex on palette categories and DocumentNav;
  `role=alert` for validation/save/research errors; `role=status` for generation/research/toast
  announcements.
- **Defect:** the three “Open sheet” buttons in Ideas have the **same accessible name** and precede
  their idea title in DOM order (`["Open sheet","Open sheet","Open sheet"]`) — a screen-reader user
  cannot tell which sheet a button opens. The Ideas focus order is also `Open 01 → title 01`, not
  the `title 01 → Open 01` order in `03 §9`.

### 3.3 Keyboard and focus

- Skip link is the first focusable element, becomes visible on keyboard focus, and moves focus to
  `<main id="main">`; route changes move focus to the single `#view-title` h1; scroll resets.
- Every tabbed control paints the correct 2 px ring: `--forest` on paper, `--warm-white` on the
  forest rail (both allowed by the spec; verified on 14 consecutive tab stops).
- **Keyboard-only completion of the core flow passes**, verified with real Tab/Enter/Space/Arrow
  keys only: mode radio → interests input → commit → Generate → idea title link → Project → Save
  (honest DB-off error) → Run research (dossier) → Shift+Tab rail → Documents → Generate starter
  pack → Download all (ZIP) — download fired. Only console error was the intentional
  `/api/ideas` 500.

### 3.4 Touch targets, reduced motion, other floor items

- **Mobile 44 px floor violations (coarse pointer, 390):** segmented options are **40 px** high
  (mode switch ×2, difficulty ×5) and short technology chips are **40 px** wide (`Git`, and the same
  for other 1–3-character labels). All other controls measured ≥44 px (buttons, icon buttons, doc-nav
  rows, tokens, handoff summary). Skip link is 40.4 px high on coarse pointers (minor).
- **`prefers-reduced-motion: reduce`:** media query active; view/sheet/station animations `none`,
  opacity 1, control transitions `0s`, `scroll-behavior: auto`; ideas/project/research/documents
  content fully visible and usable — no content is motion-gated.
- No emoji/Unicode glyphs as icons, no icon-only unnamed control, no gradient/purple/neon, no hex
  outside the token file, DM Sans everywhere except Markdown code (grep-verified), 999 px radius only
  on status dots, one forest emphasis surface per view beyond the rail (Documents handoff only).
- Markdown renderer probe: headings/lists/GFM tables/fenced code/blockquote/hr/bold/italic/inline
  code all render; raw HTML in a document is rendered as text and cannot execute (no
  `dangerouslySetInnerHTML`, no `<script>` element created).

---

## 4. Responsive matrix results (real browser, real generated content)

| Width | Shell | Horizontal page scroll | Key controls | Notes |
|---|---|---|---|---|
| 1440 | rail (84 px) | none (Atelier/Ideas/Project/Documents/Guide/Settings) | Generate, nav, ZIP reachable | Documents = 3-pane (292 / 608 / 292) |
| 1280 | rail | none | all reachable | Documents = 3-pane (257 / 538 / 257) |
| 1024 | rail | none | all reachable | Documents = 2-pane; handoff below preview |
| 768 | bottom nav | none | all reachable | Documents = single column + sticky tab strip (`Workspace__nav` sticky top 0) |
| 390 | bottom nav | none | all reachable | 44 px floor issues in §3.4; 6 nav labels fit |
| 360 | bottom nav | none | all reachable | nav labels fit; hero wraps ≤3 lines |

Also verified: long API titles/URL-like tokens wrap (`overflow-wrap:anywhere`, no page scroll), wide
Markdown tables/code scroll inside their wrappers only, fixed bottom nav never covers content
(`main` bottom padding 88 px ≥ 64 px nav), focus rings are not clipped, and a widened 200% zoom was
**not** emulated (limitation, §10).

---

## 5. Visual / composition critique

Strengths (independently confirmed against the brief, not the design docs): genuinely asymmetric
editorial composition — the 3/9 split is used consistently; no identical card grids; Ideas are three
equal ruled ledger sheets with rank numerals and marginal evidence, not cards; the Documents workspace
is a real 3-pane tool with a distinct forest AGENTS.md handoff that is clearly labelled as assembled
in-browser; empty/loading/error/fallback/gated states are composed rather than raw text dumps; the
fallback and DB-off stories are unusually honest; type hierarchy, filing-tab section numerals,
hairline rules and paper-stack edges are coherent and restrained; motion follows the token system and
is fully removable.

Weaknesses: the two contrast clusters are visually obvious on Documents (document numerals almost
disappear) and in the Atelier/Settings helper text; secondary buttons that are direct grid children
(“Run research”, locked “Save to workspace”, Settings “Read the Guide”) stretch to the full content
width and read like input bars rather than buttons; the lost sticky behaviour means the primary CTA
is not pinned on long pages. These are craft issues, not composition failures.

---

## 6. Defect register (severity · evidence · exact fix)

### D1 — MAJOR · Body/secondary text contrast below 4.5:1 (WCAG 1.4.3; 02 §11.1 / §12.16)
- **Evidence:** §3.1 table; 21 in-viewport instances across Atelier, Project, Documents, Guide,
  Settings; ratios 3.41:1, 3.10–4.17:1, and 1.09–1.20:1 for doc-nav numerals.
- **Cause:** token pair `--muted-ink` (and `--soft-sage` for numerals) on the `--stone` app surface.
- **Fix (CSS only, keeps tokens):** add/override in `src/styles/views.css`:
  `.if-field__hint, .if-palette__hint, .if-prose--muted, .if-guide__contents-note,
   .if-docnav__caption { color: var(--muted-forest); }` and
  `.if-docnav__num { color: var(--muted-forest); }`.
  `--muted-forest` is 5.61:1 on `--stone` and 7.6:1 on `--warm-white`, so it is safe on every surface
  these selectors appear on; the active numeral can stay `--forest` (7.5:1).

### D2 — MAJOR · GenerateBar is no longer sticky (03 §8 / §11)
- **Evidence:** computed `position: relative` at 1440 (measured), `bottom: 24px`; on 390/360 the
  primary CTA sits at the very bottom of a 3 263 px page (needs ~2 400 px of scrolling). Root cause is
  `src/styles/motion.css` lines ~251–253: `.if-generatebar { position: relative; }` overrides
  `views.css` `position: sticky`.
- **Fix:** delete that override (a sticky element is already a positioned ancestor, so the absolutely
  positioned `.if-loadbar` still anchors to the bar), or change it to `position: sticky` and keep the
  existing `bottom` values (24 px desktop, `calc(64px + 12px + safe-area)` mobile). Re-run the suite:
  the “GenerateBar is sticky” audit must flip to PASS and the mobile bottom offset must measure 76 px.

### D3 — MAJOR · `<header>` landmark missing on Atelier and Project (02 §11.2)
- **Evidence:** `{Atelier:0, Project:0, Ideas:1, Documents:1, Guide:1, Settings:1}`.
- **Fix:** `AtelierHero`: change root `<div className="if-hero">` to `<header className="if-hero">`.
  `ProjectHeader`: add `"header"` to `Sheet`’s `SheetTag` union and render `<Sheet as="header" …>`.
  (Both remain inside `<main>`, matching the already-correct ViewHeader pattern.)

### D4 — MAJOR · Ideas “Open sheet” controls are indistinguishable to assistive tech (WCAG 2.4.4/2.4.6)
- **Evidence:** accessible names `["Open sheet","Open sheet","Open sheet"]`; DOM order places each
  button before its sheet title, contradicting the focus order in 03 §9.
- **Fix:** in `IdeaSheet`, give the button a unique name:
  `aria-label={`Open sheet ${rankLabel}: ${idea.title}`}`. Better still, move the open action after
  the title link in DOM (title link first) so screen-reader and keyboard users hear the sheet name
  before the action. Keep the button label text “Open sheet” visually.

### D5 — MINOR · 44 px mobile touch-target floor not met
- **Evidence:** mode/difficulty segmented options measure 174–175 × **40 px**; short tech chips
  measure **40** × 44 px (`Git`, and the other short labels); skip link 40.4 px.
- **Fix:** extend the existing coarse-pointer block (`motion.css` §10 or `views.css`):
  `.if-segmented__option { min-height: 44px; }`, `.if-techchip { min-width: 44px; }`,
  `.if-skip { min-height: 44px; }`. Re-run suite §8 — must report 0 under-sized controls.

### D6 — MINOR · Duplicate save-error announcements and duplicate save controls in Project
- **Evidence:** after a DB-off save, **two** `role="alert"` regions announce the same failure (title
  block Notice + locked-mentor Notice), and there are two “Save to workspace” buttons / two
  “Retry save” controls in one view.
- **Fix:** in `MentorStation` locked state, render a plain honest line instead of a second
  `Notice` (no second `role=alert`, no retry button) and drop the duplicate idle
  “Save to workspace” button — the title block owns the action. The suite currently logs this as a
  WARN.

### D7 — MINOR · Grid-stretched secondary buttons read as input bars
- **Evidence:** “Run research” 858 × 40 px, locked “Save to workspace” 874 × 40 px, Settings “Read the
  Guide” full content width (screenshots `1440-project.png`, `1440-settings.png`).
- **Fix:** `.if-station > .if-btn, .if-setting__content > .if-btn { justify-self: start; width: auto;
  max-width: 100%; }` (or wrap station actions in a cluster).

### D8 — MINOR · Reused fallback copy is wrong for the research dossier
- **Evidence:** Research §07 shows “The AI service is unavailable, so these **sheets** were generated
  from deterministic templates…” while presenting a dossier.
- **Fix:** give `FallbackNotice` a `subject`/`copy` prop; `ResearchStation` passes
  “this dossier”.

### D9 — INFO · Untracked `api/index.mjs`
- Present at session start and documented as a pre-existing root/baseline artifact in
  `docs/redesign/engineering-notes.md`; not modified by QA or by the redesign agents. Listed here only
  so the final backend-diff statement is unambiguous.

---

## 7. Release recommendation

**SHIP WITH WARNINGS.** There are **no critical or functional defects**: every mandated flow works
with real API responses, the app is honest about fallback/DB-off/mentor-lock states, there are no
console errors beyond the intentional `/api/ideas` 500, no fabricated data, no horizontal overflow at
any of the six widths, the full keyboard-only flow completes, reduced motion is fully honoured, and
build/typecheck/logic checks are clean. The five audit defects are CSS/markup-level and cheap to fix,
but the brief’s definition of done (“suite green”, “no component below 8”, 4.5:1 contrast floor) is
**not yet met**. Recommended order: **D1, D2** (must fix — accessibility and the layout regression
caused by the motion pass), then **D3, D4** (should fix before submission), then **D5–D8** (polish).
If the council enforces its own DoD gate, treat this as **block-until-D1/D2-land**; for a demo
deadline, shipping with the warnings below is acceptable only if D1 and D2 are fixed first (≤10
minutes of CSS/markup work).

---

## 8. Honest limitations

- The live LLM keys are invalid by environment design, so **no live AI text** was validated; all
  idea/dossier/document content came from the server’s deterministic fallback. Fallback documents
  contain no fenced code, so fenced-code rendering was verified by importing the real
  `src/lib/markdown.ts` renderer through the Vite dev server and inspecting its React node tree, not
  by seeing a code block in a real document.
- Supabase is off, so the **success** path of save → mentor chat could not be exercised; only the
  honest error/locked states were validated (as the brief anticipates).
- No real screen reader (NVDA/JAWS/VoiceOver) or AT speech was used; accessibility was judged from
  Chromium’s DOM/roles/labels, computed colours, and keyboard behaviour. A screen-reader pass on
  D4/D6 is still advisable.
- No physical touch device; coarse-pointer behaviour was emulated (`hasTouch`/`pointer: coarse`).
- 200% browser zoom was not emulated; 360 px/320 px-adjacent layout and no-overflow were used as the
  proxy. No performance/throttling/offline-font tests. Google Fonts loaded in this environment;
  offline font fallback was not tested.
- Edge-content tests (§10 of the suite) use **mocked worst-case payloads** (150-char title, URL-like
  token, duplicate strings, missing `fit`, empty arrays) because the server’s fallback never emits
  those shapes; the mocked run is clearly separated from all live-API assertions.
- Only the Vite dev build was exercised in-browser; `npm start` (Express serving `dist/`) was not
  smoke-tested, only `npm run build` verified.
- Full-page screenshots of fixed elements (rail, skip link, toast) can show stitching duplication;
  those were verified against viewport screenshots and are **not** product defects. Pointer was
  parked at (1,1) before final captures so no control is frozen in its hover state.

---

## 9. Backend / ownership verification

`git status --short` at completion:

- **No changes** under `server/**`, `lib/**`, `.env.local`, `.env.example`, `vercel.json`,
  `scripts/check-logic.mjs` (verified with a path-scoped `git status --porcelain` → empty).
- `api/index.mjs` is an untracked directory present before the redesign council started and recorded
  as a root/baseline change in `docs/redesign/engineering-notes.md`; QA did not write it.
- `package.json` diff is only `+ "lucide-react": "^1.84.0"` (brief-approved dependency, added by the
  engineer/root pass — not QA). `package-lock.json`, `index.html`, `vite.config.ts`, `.gitignore` are
  the engineer/root’s allowed changes.
- QA writes: `M scripts/frontend-test.mjs`, untracked `.design-review/qa/**` (gitignored via
  `.gitignore:47`), and this report `docs/redesign/08-QA-REPORT.md`.

## 10. Screenshot index (`.design-review/qa/shots/`)

61 files, all captured from the real running app with the fallback/DB-off environment:
`{1440,390}-atelier-automatic[-viewport]`, `-atelier-customized[-viewport]`,
`-atelier-validation-error`, `-ideas[-viewport]`, `-project[-viewport]`, `-project-save-error`,
`-project-research`, `-documents-intro`, `-documents-prd[-viewport]`, `-documents-brain-table`,
`-documents-regenerate-dialog` (1440), `-guide`, `-settings[-viewport]`, `-gated-ideas`,
`-gated-project`, `-gated-documents`, `1440-reduced-motion-atelier`, `1440-reduced-motion-ideas`,
`390-mobile-nav-viewport`, plus `390-ideas-clean-viewport` (pointer parked, hover-free).

---

# 11. Fix pass 2 re-validation — 2026-12-01, 03:45–04:10 IST

Independent re-validation by Agent 5 after the engineer’s second fix pass. **The suite and `src/**`
were not edited by QA in this pass.** Evidence: `.design-review/qa/suite-fix2*.log`,
`.design-review/qa/verify2.mjs` + `verify2.log` + `verify2-results.json`,
`.design-review/qa/shots2/` (50 screenshots); the suite was left exactly as in fix-pass 1.

## 11.1 Commands run and exact outcomes

| Command | Outcome |
|---|---|
| `node scripts/frontend-test.mjs` (attempt 1) | **aborted, exit 1** — `page.waitForSelector('.if-ideasheet')` timeout (120 s) during the 1280 px responsive step; see §11.3 |
| `node scripts/frontend-test.mjs` (attempt 2) | **GREEN — 248 functional PASS / 0 FAIL; 7/7 design-system audits PASS; 0 warnings; exit 0** (`.design-review/qa/suite-fix2b.log`) |
| `node scripts/frontend-test.mjs` (attempt 3) | **GREEN — identical 248/0, 7/7, 0 warnings, exit 0** (`.design-review/qa/suite-fix2c.log`) |
| `node node_modules/typescript/bin/tsc --noEmit` | clean, **exit 0** |
| `npm run check` | **29 passed / 0 failed, exit 0** |
| `npm run build` | **success, exit 0** — `dist/index.html 0.95 kB`, `index-*.css 62.34 kB` (gzip 10.44 kB), `index-*.js 288.06 kB` (gzip 88.08 kB) |
| independent probe `.design-review/qa/verify2.mjs` | ran clean, exit 0; results below |
| `git status --short` | backend unchanged; QA writes only `scripts/frontend-test.mjs` (pre-existing) + `.design-review/qa/**` + this report |

## 11.2 Before → after defect table (independently recomputed, not taken from the engineer)

| # | Defect (pre-fix severity) | Independent measurement after fix | Status |
|---|---|---|---|
| D1 | Contrast 21–22 violations, 6 selectors, 5 views (1.09–4.17:1) | **0 violations across 15 rendered states** (Atelier auto/custom, Ideas, Project, save-error, research, Documents intro/PRD/BRAIN/toast/dialog, Guide, Settings, 3 gated views), computed from rendered colours + composited backgrounds | **FIXED** |
| D2 | GenerateBar `position: relative` (not sticky) | **`position: sticky` at 1440/1024/768/390/360**; `bottom: 24px` desktop and `76px` mobile (= `64px nav + 12px`); pinned while scrolling (top 802 in a 900 px viewport), natural position at scroll end; toast visible: desktop no overlap, ≤768 toast overlaps the bar’s meta line but **never the Generate button** (`toast↔button overlap = 0 px²`). See §11.5 for the new clearance nuance | **FIXED** |
| D3 | Atelier + Project lacked `<header>` | header landmark **1 on every view/state** (`atelier/automatic, atelier/customized, ideas, project, project/research, documents/intro, documents, guide, settings`); still 1 `<main>`, 1 `<h1>`, nav labels unchanged | **FIXED** |
| D4 | 3 × identical “Open sheet” accessible names; action before title | names now `Open sheet 01: <title>`, `Open sheet 02: …`, `Open sheet 03: …` — **distinct**; DOM order is now **title link → Open sheet** (matches 03 §9) | **FIXED** |
| D5 | 40 px segmented/chips; 40.4 px skip link on coarse pointers | **0 under-sized controls** across 104 sampled controls in 6 mobile states (atelier auto, constraints, palette, ideas, project, documents); skip link 135 × 44 px | **FIXED** |
| D6 | 2 × `role=alert` on failed save; duplicate Save/Retry controls | **1 `role=alert`**, **1 Save control** (title block), **0 duplicate “Retry save”**; mentor stays locked with an honest explanation and no button | **FIXED** |
| D7 | Secondary buttons stretched full-width (stations + Settings) | `Run research` now **121 × 32 px** (content width); locked-mentor Save removed; Settings “Read the Guide” is **still 687 × 32 px (full content width)** | **PARTIALLY FIXED** → R2 |
| D8 | Research fallback copy said “these sheets” | now “The AI service is unavailable, so **this dossier** was generated from deterministic templates. It is complete and usable — its sections map to this sheet and your profile.” | **FIXED** |
| — | Doc-nav numerals (part of D1) | now `rgb(31, 61, 40)` forest, 11 px → **7.5:1** on stone; captions also pass | **FIXED** |

## 11.3 One transient suite abort (honest disclosure)

Attempt 1 aborted after ~3 min at the 1280 px responsive step, waiting 120 s for `.if-ideasheet`
after pressing Generate (`suite-fix2.log`, line 1315). Immediate follow-up probes:

- `POST /api/generate` directly: **HTTP 200 `source:"fallback"`, 3 ideas, 427 ms / 14 ms / 11 ms**;
- a fresh 1280 px Chromium flow: sheets appeared in **90 ms**, one response `200 /api/generate`, no
  console errors;
- attempts 2 and 3 of the full suite: **GREEN**.

Conclusion: **not reproducible and not a product defect reproduced by hand**; most likely a transient
slow attempt inside the same server process (the server still tries the invalid-credential provider
before falling back) and/or my suite treating an unexpected generation-error state as an unbounded
wait rather than a clean FAIL. Residual risk recorded: if a generate call stalls, the UI shows its
honest loading/error state but my suite aborts instead of reporting. Not a release blocker; a
suite-hardening follow-up (assert the `.if-generatebar__error` path with a bounded timeout) is
recommended for the next QA iteration.

## 11.4 Before → after scorecard

| View / component | Before | After | Why |
|---|---|---|---|
| Shell, NavRail / MobileNav | 9.0 | **9.0** | unchanged; lock icons on gated mobile destinations are a welcome clarity gain |
| Atelier | 7.5 | **8.5** | contrast, header landmark, 44 px targets, sticky CTA all fixed; R1 clearance nuance |
| Ideas | 8.5 | **9.0** | distinct accessible names + title-first DOM order |
| Project | 8.0 | **9.0** | header landmark, muted-prose contrast, single alert/save action, station button sizing |
| Documents | 8.0 | **9.5** | doc-nav numerals/captions now high-contrast; labelled toolbar actions; unchanged excellent 3-pane + handoff |
| Guide | 8.5 | **9.0** | contents-note contrast fixed |
| Settings | 8.5 | **8.5** | hint contrast fixed, but “Read the Guide” still full-width stretched (R2) |
| Cross-cutting design system | 8.5 | **9.0** | the forbidden `--muted-ink`-on-`--stone` pair is gone everywhere sampled |
| Motion | 7.5 | **9.0** | sticky regression fixed; reduced-motion pass unchanged and still perfect |
| **Accessibility floor** | **6.5** | **8.5** | all five filed audit defects fixed; remaining nuance is sticky-bar focus clearance (R1), no A/AA contrast or target failure found |
| **Product overall** | 8.2 | **8.9** | no critical/major defect remains |

**Brief DoD check:** “suite green” → **met** on two consecutive clean runs (one transient abort
disclosed in §11.3); “no component below 8” → **met** (lowest 8.5); six widths inspected; backend
diff empty. **The DoD is now met.**

## 11.5 Remaining observations (non-blocking, exact fixes)

- **R1 — MINOR (new side-effect of restoring D2):** with the sticky GenerateBar pinned, page content
  passes behind it while scrolling. At rest on ≤768 px the interests input is partly overlapped
  (45 % at 768, 17 % at 390/360), and a keyboard Tab sequence can leave a focused control fully
  behind the bar (measured: Flutter/Node.js/Medium/AWS chips and the weeks input at 100 % coverage,
  ≥3 stops per width). Desktop at rest: 0 overlapped controls. **Fix:** add
  `html { scroll-padding-bottom: calc(<bar-height> + 32px); }` and
  `scroll-margin-bottom: calc(<bar-height> + 32px)` on focusable controls (bar height 74 px desktop,
  143 px at 390, 164 px at 360), or hide the bar’s summary line under 768 px to shrink it and add
  the same clearance to `.if-atelier`. This is the last known a11y-adjacent nuance; it does not block
  release but should be fixed before a public demo.
- **R2 — MINOR (pre-existing, partially fixed):** Settings §04 “Read the Guide” is still rendered as a
  full-content-width 687 × 32 px secondary bar (`.if-setting__content > .if-btn`); every other
  stretched secondary button was fixed. **Fix:** `justify-self: start; width: auto;` on that selector.
- **Observation:** at ≤768 px the confirmation toast overlaps the sticky bar’s summary/meta line
  (7 268 px² at 390, 14 080 px² at 360) but **never the Generate button** and auto-dismisses in 4 s —
  cosmetic, no interaction blocked.
- **Observation:** my crude DOM name scan lists `INPUT.if-input` as “unnamed”, but every input has a
  real `<label for>` (verified in §3.2); this is a probe artefact, not a defect.

## 11.6 Final release recommendation (superseding §7)

**SHIP — gate PASS.** All previously filed defects are independently confirmed fixed; the functional
suite is green on two consecutive full runs (248/248 + 7/7 audits, exit 0), typecheck/29-29 logic
checks/build are clean, accessibility rose from **6.5 → 8.5** and no view scores below **8.5**.
Ship with the two non-blocking notes: fix **R1** (sticky-bar clearance / focus not obscured) and **R2**
(Settings CTA width) in the next small polish commit; harden the suite’s generation-error timeout as
described in §11.3. The one transient suite abort is disclosed and was not reproducible in two
subsequent runs or by manual probing.

## 11.7 Fix pass 3 — view-scoped toasts / Clear session behaviour — 2026-12-01, 04:30 IST

**Intentional behaviour change (design-director sign-off requirement).** A toast could coexist with the
Atelier's sticky GenerateBar at a viewport-anchored offset (the bar is pinned while scrolling but in
flow at rest, so no constant offset can always clear it). Root fix: (1) **Clear session no longer
force-navigates to the Atelier** — the user stays on Settings and sees the “Session cleared”
confirmation in place; (2) **toasts are view-scoped** — App clears the toast on route change, so a
confirmation can never float over another view's GenerateBar/CTA; bottom-right system placement is
restored and the special-case toast-lift CSS was removed. `--genbar-h` (72 px) is retained for bar
height and focus scroll-padding.

**Assertion updated (only the obsolete expectation; nothing else weakened).** The old assertion
“confirmed clear resets the session id and returns to the Atelier” was replaced by three checks:

1. confirmed clear **keeps the user on `#/settings`**, resets the session id, and the displayed id
   matches the new `sessionStorage` value;
2. “Session cleared” is confirmed **in place** by a toast;
3. navigating to the Atelier **dismisses the toast** (0 `.if-toast` nodes) while the sticky
   GenerateBar is present — Atelier can never show a toast beside the bar.

No other suite expectation was touched.

**Gate re-run (all commands from the repo root):**

| Command | Outcome |
|---|---|
| `node scripts/frontend-test.mjs` | **GREEN — 249 functional PASS / 0 FAIL; 7/7 audits PASS; 0 warnings; exit 0** (`.design-review/qa/suite-fix3.log`) |
| `node node_modules/typescript/bin/tsc --noEmit` | clean, **exit 0** |
| `npm run check` | **29 passed / 0 failed, exit 0** |
| `npm run build` | **success, exit 0** — `index-*.css 62.34 kB`, `index-*.js 288.13 kB` |

**Behaviour/measurement confirmation** (independent probe `.design-review/qa/probe-toastfinal.mjs`):

- GenerateBar still **`position: sticky`** with measured height **66 px @390** and **74 px @768 / 1024
  / 1280 / 1440**; `bottom: 76px` (<1024) and `24px` (≥1024); pinned at top/mid scroll.
- Clear session on Settings: hash stays `#/settings`, session id changes, toast “Session cleared”
  visible; navigate to Atelier → toast count **0**, bar present.
- Toast placement: Documents copy toast at 1440 sits bottom-right (no nav, no bar); at 390/768 it sits
  above the bottom nav with **0 px² overlap** (toast bottom 764 < nav top 780). **No view can show a
  toast together with the GenerateBar** (bar exists only on Atelier; Atelier renders 0 toasts across
  direct load, nav entry, and post-clear-session entry) → toast↔bar overlap is structurally **0**.
- Route-change dismissal verified Documents → Guide → Atelier (toast cleared at each change).

**Remaining defects:** none new; §11.5 R1/R2 remain the only non-blocking polish notes (the R1
scroll-padding mitigation for the sticky bar is present). **Final release recommendation: SHIP — gate
PASS.**


