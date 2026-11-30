# 09 — Consolidated Fix Pass (root triage after the three independent reviews)

Inputs: `04-VISUAL-REVIEW.md` (design director), `07-ARCH-REVIEW.md` (architect),
`08-QA-REPORT.md` (QA). Owner of this pass: **Agent 3 (engineer)**, with the two
`motion.css` items explicitly re-assigned to the engineer by the root because Agent 4 is
inactive (ownership is not contested; they are one-line/locked items).

## Root decisions on open questions

- **D3 (Documents gate) — deviation APPROVED.** Documents becomes reachable once a sheet is
  selected, because the Documents view itself owns the "Generate starter pack" action; gating on
  files would create a deadlock with no entry point. Recorded deviation in `05-OWNERSHIP.md`.
  Requirement: the empty state must explain the step and the action must be the single primary.
- **D12 (Documents toolbar hierarchy) — design wins:** the toolbar should read as one action bar
  (Regenerate secondary, ZIP primary per real task priority) but must satisfy the 56px/2×2
  responsive spec from `04 §7.8`. Implement the geometry/labels; keep ZIP as the emphasised action.
- **D15 (design-system name) — align copy** to `Botanical Intelligence` (Settings "Design system").
- **Dew point:** do NOT redesign beyond the listed items. Preserve everything listed in
  `04 §3` ("What is genuinely working — do not regress").
- Backend, API contracts, `.env*`, `server/**`, `lib/**`, `api/**`, `vite.config.ts` are frozen.

## P0 — blocking (must all be closed)

| # | Defect | Fix required | Acceptance |
|---|---|---|---|
| P0-1 | Generate bar lost sticky (`motion.css` ~251 `.if-generatebar{position:relative}`) — CTA ~2,400px down at 390 | Delete that override; keep `.if-loadbar` absolute; keep bottom offsets / mobile-nav gap | Sticky at 1440/1024/768/390/360; ≥8px above mobile nav; loadbar causes no layout shift |
| P0-2 | Locked nav labels 3.08:1 (opacity .6 dimming) | Remove opacity dimming; use `--ink-muted-on-emphasis`; add Lucide `Lock` glyph 12–14px; keep `aria-disabled` + reason tooltip | Contrast ≥4.5:1 measured; no layout shift in rail; reason still announced |
| P0-3 | Markdown corrupts snake_case (`session_id`→`sessionid`, arch D1) | Word-boundary underscore emphasis in `markdown.ts` (both `_x_` and `__x__` paths) | Render real ARCHITECTURE.md: `session_id`, `idea_id`, `duration_weeks`, `skills_used`, `why_fits`, `advanced_features` all survive; XSS tests still pass |
| P0-4 | Gated/Empty composition 4.0/10 (full-bleed 1,240px pale slab, content in left third, "This view is gated") | Rebuild to ledger grammar: margin numeral + content cols 4–9, product copy per route (why locked + exact next step), no full-bleed fill, one primary action where a route has one | 390/768/1024/1440 screenshots: no full-bleed slab, numeral in margin, content aligned to ledger, no dead space; score ≥8 |
| P0-5 | 6 contrast selectors <4.5:1 on stone (QA): `.if-field__hint` 3.41, `.if-palette__hint` 3.41, `.if-prose--muted` 3.41, `.if-docnav__caption` 3.10–4.17, `.if-docnav__num` 1.09–1.20, `.if-guide__contents-note` 3.41 | Colour to `--muted-forest` (5.61:1 on stone); doc numerals need their own visible ink | Re-run QA audit: 7/7 design-system audits PASS; no rendered text <4.5:1 |
| P0-6 | Missing `<header>` landmark on Atelier + Project (QA D3) | `AtelierHero` root → `<header>`; `SheetTag` supports `"header"`; `ProjectHeader` uses it | axe/DOM probe: one `banner`/header per view; heading order valid |
| P0-7 | Three "Open sheet" buttons share one accessible name (QA D4) | Unique `aria-label` including rank + title; title link first in DOM order | All three names unique and descriptive |
| P0-8 | `FitMeter` `role="meter"` without accessible name (arch D2) | `aria-label` (e.g. "Fit band: moderate") or `aria-labelledby` the band label | DOM probe: name non-empty |
| P0-9 | Automatic generate persists mode-stripped profile; post-generation profile edits mix with old idea (arch D4/D5) | Keep form profile; persist an immutable request/profile **snapshot** with the generation; research/files/handoff/mentor use the snapshot; changing profile/mode marks the generation stale (visible, with regenerate action) | Automatic with hidden Customized selections → switch back shows selections intact; generate → edit profile → Project/Documents still describe the generated idea's profile; stale flag visible |
| P0-10 | Coarse-pointer targets <44px (motion left; QA minor) | `@media (pointer:coarse)`: segmented options, doc-nav cells, token remove, sm buttons, chips ≥44px | Emulated coarse pointer: all touch controls ≥44×44 |

## P1 — highs from the visual review (close if feasible; each named in `04 §7`)

- `IdeaSheet`: de-fill/shrink `.if-ideasheet__why` block so the three sheets don't read as one repeated strip; keep equal hierarchy (no top-pick).
- Notices: cap body copy at 72ch globally.
- Documents: sticky handoff panel ≥1200; toolbar 56px desktop, 2×2 labelled 44px buttons ≤1023; remove the source pill from the toolbar; doc numerals visible ink; tab strip 48px with scroll-active-into-view and a fade affordance.
- Atelier: inline field error with `aria-invalid`/`aria-describedby` + focus to field on validation failure; segmented control must not clip "Advanced" at 360 (two-row or reduce padding ≤479.98).
- Project: delete §05 Feasibility (duplicates header metadata) and renumber §06→05 etc.; distinct mentor save label (not a duplicate "Save to workspace"); h1 to ≤3 lines.
- Settings: heading to column 4 of the grid; human-formatted timestamp; remove duplicated status rows; design-system name copy.
- Button loading geometry (motion H): reserve status-text slot so the primary button does not grow +108px while loading (grid-stack label/status in one cell).
- Copy/dead-state cleanup: save-error body without repeated title, Ideas bottom padding, warning-dot ink, Ideas failed-regenerate retry action, duplicate `role="alert"` in Project, mentor retry duplicating the failed turn, save-error clientId attribution, `IdeasView` unreachable selected/skeleton branch, dead exports/CSS (arch D6–D11).

## Not required (recorded, not fixed)
`StatusLine` absence (accepted deviation), doc-nav horizontal strip scroll (intended), `session_id` absent on research/files (contract doesn't need it), ErrorBoundary (optional hardening, add only if free), `--edge-paper-inset` token (documentation nit).

## Verification the engineer must run and report
1. `node node_modules/typescript/bin/tsc --noEmit` (clean)
2. `npm run check` (29/29)
3. `npm run build` (success)
4. `node scripts/frontend-test.mjs` against the running dev server (expect 248 functional PASS, 7/7 audits PASS; fix or report any real failure — do not edit the suite)
5. Browser re-check of the four P0 screenshots (390 sticky bar, locked nav, gated view, documents) into `.design-review/engineer2/`
6. Update `docs/redesign/engineering-notes.md` with a "Fix pass 2" section: each P0/P1 item → what changed → verification evidence. Do not claim an item fixed without running its check.
