# 04 — Independent Visual Review: BOTANICAL INTELLIGENCE implementation

**Reviewer:** Agent 2 (Design Director) · **Date:** 2026-12-01 · **Mode:** independent, read-only
**Authority for judgement:** `00-BRIEF.md` > `02-DESIGN-SYSTEM.md` > `03-LAYOUT-SPEC.md` > `05-OWNERSHIP.md`.
**Implementation reviewed:** working tree after Engineer + Motion passes (`engineering-notes.md`, `06-MOTION.md`).
**No source was edited. No server was started or stopped.** Dev server under test: `http://localhost:5173` (API :4000).

---

## 1. Method and evidence

Playwright/Chromium (installed with the repo) against the live dev server, plus DOM/CSS measurement:
ch-measure probes (client width ÷ measured `0`-advance), computed-style reads, contrast computed from rendered
`rgb()` pairs, icon/radius/colour censuses, and DOM structure dumps. Scripts and raw output live in
`.design-review/design/` (gitignored): `capture.mjs`, `probe.mjs`–`probe9.mjs`, `measure.json`,
`probe*.txt`, and 57 screenshots.

**States captured at 1440:** Atelier Automatic (01b), Atelier Customized + 4 technologies selected (02),
in-bar validation (03), generation loading with elapsed status + loadbar (04), Ideas with template fallback
+ three sheets (05, 05c), regeneration skeleton attempt (33 — see note), Project full 8 sections (06),
save-error 500 with mentor locked (06b), research idle (06c) and loaded 7-section dossier (06d), mentor
locked (06e), Documents intro (07), three-pane workspace (07b/07c) and second document tab (07d), Guide
(08), Settings (09), keyboard focus on a TechChip (10) and a DocumentNav item (11).
**Widths:** 1280/1024/768 for Atelier, Ideas, Project, Documents (`12-`…`15-` captures);
390 and 360 for all six views plus scroll-bottom captures (`21`…`32`); gated deep link at 390 (34).
**Measured:** zero console/page errors; zero horizontal page scroll at all six widths; DM Sans loaded;
all icons Lucide at 14/16/18/20 with stroke 1.75 (1 non-Lucide = `BrandMark`, allowed); radii only
2/4/10/999-dots; no off-palette rendered colour (the only `#000`/Times New Roman nodes are
`<script>/<meta>/<title>` — non-rendered, not a defect).

**Method notes (honesty):** full-page screenshots paint `position: fixed` elements at the first-viewport
offset, so the bottom nav appears mid-page and the sticky toolbar can double-paint; where that mattered I
re-verified with viewport captures and computed styles. Touch-target findings use a real
`isMobile + hasTouch` context (pointer: coarse), not a resized desktop viewport.

---

## 2. Verdict

**This is a genuine, distinctive redesign — not a template — and it is not yet shippable.**
The world is real: forest spine, filing-tab numerals on hairlines, 3-zone ledger sheets, stone/cream paper,
DM Sans display. Four of thirteen judged surfaces fall below the brief's "no component below 8" bar, one of
them critically (gated/empty), and one shipped regression removes the product's primary action from reach
(the Generate bar is no longer sticky).

**Overall: 7.8 / 10 — strong direction, send back for a focused fix pass.**

| # | Component / view | Score | One-line justification |
|---|---|---|---|
| 1 | **Atelier** | **7.5** | Hero, palette and session ledger are genuinely editorial; sticky-bar regression, floating rounded cards, unlinked validation and a clipped 5-option control cost it. |
| 2 | **Ideas** | **7.5** | Ledger rows with rank margin + evidence ledger are the right anti-card answer; the three sheets repeat identical evidence blocks until they read mechanical, and the fallback banner is 113ch wide. |
| 3 | **Project** | **8.0** | Best view: the title block is unmistakable and the 8 numbered sections hold the rhyme; §05 duplicates the header, the 300px margin is empty for the whole page, and the h1 breaks over 4 lines. |
| 4 | **Documents** | **7.0** | The forest handoff panel and the 3-pane workspace are the product's signature; but the handoff column is empty for 1,100px of scroll, the toolbar is 84px desktop / 140px mobile, and doc numerals are invisible. |
| 5 | **Guide** | **8.0** | Calm, well-set measured essay with a contents index and a real capability ledger; right third sits empty and link affordance needs a hover/underline check. |
| 6 | **Settings** | **8.0** | Honest system ledger is exactly the right idea; raw ISO timestamp, duplicated status rows, heading placed in the margin unlike every other view. |
| 7 | **Shell / NavRail / MobileNav** | **8.5** | 84px rail, correct active mark, gated reasons, one h1, skip link, visible focus; locked labels fail contrast (3.08:1). |
| 8 | **Gated / empty composition** | **4.0** | **Critical:** a full-bleed 1,240px pale slab with content in its first third and system copy. Reads broken, not designed. |
| 9 | **Shared primitives** (Button/Field/Notice/Chip/Dialog) | **8.0** | States, radii, icon sizes and stroke are consistent; notices run to 113ch and field errors are not wired to fields. |
| 10 | **Motion** | **8.5** | Token-only choreography, one authored reveal, no decorative loops, reduced motion honoured; the pass also introduced the sticky-bar regression. |
| 11 | **Typography** | **8.0** | All roles match spec (72px hero, 51.84 h1, 40 h2, 16 body, 1.68 docs, tabular numerals); exceptions are notice measure and the Project h1 rag. |
| 12 | **Colour & contrast** | **7.5** | Closed palette, no purple/blue, restrained semantics; locked-nav text at 3.08:1, doc numerals at 1.63:1. |
| 13 | **Differentiation anchor** | **9.0** | **Confirmed** — see §6. |

---

## 3. What is genuinely working (do not regress in the fix pass)

1. **The title block (Project).** Rank numeral in the margin, h1 at col 4, four ruled metadata rows with the
   one primary action under them. It is the most distinctive single object in the product and it maps only to
   real payload fields. `06-project-1440`.
2. **The technology palette.** Nine category rows with the label in the margin and chips at col 6 — a
   catalogue/ledger, not a chip soup. Selected state (forest fill + Lucide check) is unmistakable. `02-atelier-custom-1440`.
3. **The forest handoff panel.** The only non-rail forest surface; "assembled in-browser" copy is literally
   present, copy/download are real, and it is correctly excluded from the five-document list. `07b-documents`.
4. **Honesty as interface.** Template-fallback pill + banner, DB-off save error with "Retry save", mentor
   locked with a reason, Settings showing `llm_configured` / `db_configured` live. Nothing is faked.
5. **Ledger grammar consistency.** Filing tab on the rule at every section, identical across six views;
   numbers are tabular; hairlines rather than card borders. This is the anchor doing its job.
6. **Craft floor items already met:** DM Sans everywhere; square 2px specimen labels; no pills except status
   dots; no emoji/Unicode icons; invisible browser surfaces themed (selection, caret, scrollbar); 2px forest
   focus rings verified at 2px/offset 1 (chips) and 2px/offset 2 (controls); reduced-motion kills motion.

---

## 4. Defects by severity (each: evidence → symptom → exact fix)

### CRITICAL — fix before any further review

**C1. The Generate bar is no longer sticky (regression from the motion pass).**
Evidence: `measure.json › atelierStructural.barPos = "relative"`; `02-atelier-custom-1440.png` (page 2,200px,
CTA at the very bottom); `21-atelier-390.png` (page 3,147px, CTA at the end); computed `bottom: 24px` but
`position: relative`.
Cause: `src/styles/motion.css` (~line 251) sets `.if-generatebar { position: relative; }` to anchor the
absolute `.if-loadbar`; `motion.css` is imported last, so it overrides the `position: sticky` in `views.css`.
Symptom: the brief's primary action (§4/§5 "sticky GenerateBar") is not persistent — on mobile the user
scrolls ~3,000px to act; the bar is now just the last block of the form.
**Fix:** delete the `position: relative` declaration. `position: sticky` is already a containing block for
absolute children, so `.if-loadbar { position:absolute; inset-inline:0; top:0 }` keeps working with **no**
position override. Re-verify: `getComputedStyle(.if-generatebar).position === "sticky"` at 1440 and 390, and
the bar must sit ≥8px above the mobile nav while scrolling.

**C2. Locked nav labels fail contrast.**
Evidence: `probe3 NAV › itemOpacity "0.6"`, computed `.if-navitem--locked` opacity 0.6 over
`--surface-emphasis`; effective label colour `#728770` on `#1f3d28` = **3.08:1** at 11px (needs 4.5:1).
Visually: `01b-atelier-auto-1440-vp.png` (Ideas/Project/Documents labels are barely legible).
**Fix:** stop dimming the whole item. `opacity: 1`; label + icon `var(--ink-muted-on-emphasis)` (= `--soft-sage`,
5.77:1); signal gating with a 12px Lucide `Lock` after the label (or a small lock before it) plus the existing
`aria-disabled` + `aria-describedby` reason. Do not rely on opacity for state anywhere (same rule for
`MobileNav`).

**C3. Gated / empty composition is unresolved.**
Evidence: `34-gated-ideas-390.png`, `33-ideas-skeleton-1440.png` (which actually renders the gated state),
`06c-…` idle panels for contrast. A 1,240px-wide pale-sage slab; numeral `00` + title + line + button occupy
the left third, ~700px of empty tint sits to the right, and the page below the slab is empty. Copy is system
language: **"This view is gated"**.
Symptom: the first thing a user sees when tapping a locked destination reads unfinished — the one screen that
must feel composed reads like a fallback.
**Fix:** compose it on the grid instead of a full-bleed fill — numeral `00` in cols 1–3 (margin, as every
section does), content in cols 4–9 (44px title, one line of body, one primary action), nothing in 10–12.
Copy in product language: heading "No sheets yet", body "Three ranked sheets appear here after your first
generation.", action "Configure the atelier". Keep the pale-sage ground but bound it to the content grid
(`grid-column: 4 / 10`) or drop the fill for a hairline box. The same component serves `#/ideas`,
`#/project`, `#/documents` deep links — the `GatedView` copy must come from a per-route map, not the generic
"This view is gated".

### HIGH — send back, fix in the same pass

**H1. Ideas: the three sheets repeat identical evidence until they read mechanical.**
Evidence: `probe2 IDEAS › whyTexts` — the same sentence three times; `INTENTS` identical
(`Fit · Moderate / healthcare / React, Next.js, Postgres, Node`) ×3; `05-ideas-1440.png`, `13-ideas-1024.png`.
The pale-sage "WHY IT FITS" block is 102px of the same tint ×3 at the same x-position — it is the strongest
repetition on the page, and it visually outweighs the one thing that differs (title/summary/domain).
Note: the payload genuinely returns identical fallback text; this is a *design* failure to compensate, not a
data-fabrication issue.
**Fix (no hierarchy change):** (a) remove the fill from `.if-ideasheet__why` — make it body text at
`--fs-support` under an inline metadata label, separated by a 1px top rule, max 60ch; (b) cap the block at
two lines of visual weight; (c) let the evidence ledger (meter + band word + chips + stack) carry the
differentiation it already has. Re-shoot at 1440 and 1024: the three sheets must read as three *records*,
not three copies of one card.

**H2. Notice/banner text measure is 113ch.**
Evidence: `probe2 IDEAS › notice.chars = 113` (1,240px wide) — the template-mode banner and the Project
save-error notice both set body copy across nearly the full sheet. `05-ideas-1440.png`, `06b-project-save-error-1440.png`.
**Fix:** keep the notice surface full-width if desired, but cap the text: `.if-notice__body,
.if-notice p { max-width: 72ch; }` (and the same for `.if-fallback__body`). No body copy above 72ch anywhere.

**H3. Documents: the handoff column is empty for ~1,100px of scroll (handoff not sticky).**
Evidence: `probe7 DOCS2 › handoffPos "static"`, `handoffH 376` vs `mdH 1504`; `07b-documents-1440.png` —
right column empty from y≈660 to the end of the document.
**Fix:** at ≥1200px restore `position: sticky; top: var(--sp-5)` on `.if-workspace__handoff` (the 1199.98px
rule already sets it static below that). A 376px-tall panel sticks safely; no overlap risk because the
preview is a separate grid column.

**H4. Documents toolbar is over-tall, and icon-only copy/download is inconsistent with labelled actions.**
Evidence: `documentsStructural.toolbarH = 84` (two rows at 1440); `probe2 DOCS-390 › toolbarH = 140`, buttons
44×44 (icon-only, aria "Copy PRD.md"/"Download PRD.md"), 212×44 ZIP, 316×44 Regenerate — three rows before
any reading content at 390.
**Fix:** desktop — one 56px row: filename + source pill left, [`Copy`][`Download`][`Download all (ZIP)`]
[`Regenerate`] right; move the source pill out of the toolbar (it duplicates the header pill, see L1).
≤1023 — no sticky toolbar; a **2×2 grid of equal 44px buttons with visible labels** (Copy · Download · ZIP ·
Regenerate), which removes the icon-only ambiguity and 40px of height.

**H5. Validation is not attached to the field.**
Evidence: `probe2 VALIDATION › inputAriaInvalid = null`, `inlineFieldError = false`, error exists only in the
Generate bar (400px away at 1440); `03-atelier-validation-1440.png`.
**Fix:** on submit failure set `aria-invalid="true"` and `aria-describedby="if-interests-error"` on the input,
render an inline `--error` message with `AlertCircle` 14 under the field (border `--error`), and keep the bar
as the single `role="alert"` live region (the inline node is `aria-describedby`, not a second alert — avoids
double announcement). Focus moves to the offending field.

**H6. Difficulty segmented control clips its label at 360 (and sits on the edge at 390).**
Evidence: `probe9 SEG-360` — option "Advanced" clientWidth 65px, scrollWidth 70px, `clip: true`;
`seg-constraints-390.png` shows the label cut at the viewport edge; the control has `overflow-x: hidden` and
`min-width: 0`, so there is no wrap, ellipsis, or scroll cue.
**Fix:** at ≤479.98px switch the 5-option control to two rows
(`display:grid; grid-template-columns: repeat(3, minmax(0,1fr)); row-gap:2px`) or reduce to
`font-size:12px; padding:1px 4px` and test that "Beginner" and "Advanced" fit at 360. Also set
`min-height: 44px` per option in the coarse-pointer block (`motion.css` already does this for `.if-btn` —
extend to `.if-segmented__option`).

### MEDIUM — schedule in the same fix pass if time allows, otherwise next pass

**M1. Project §05 "Feasibility" duplicates the title block.** Evidence: `probe7 PROJECT2 › headerValues`
(Difficulty/Duration/Fit/Status) vs `feasibilityText` ("Difficulty Medium Duration 12 weeks Fit band
Moderate"); `06-project-1440.png`. Three of four values repeat within one screen.
**Fix:** remove §05 and renumber 06→05, 07→06, 08→07 (the payload has no additional feasibility fields); or
merge it into §02 as "Fit evidence". The page becomes tighter and loses nothing.

**M2. Project: the 300px left margin is empty across all eight sections.** Evidence: `06-project-1440.png`
(only the tiny tab occupies cols 1–3 for ~2,500px). The section content is correctly 66ch (`probe8` Brief =
66ch) — the problem is not the measure, it is that 25% of the page width has no job.
**Fix:** put a sticky section index in the margin (01 Brief → 08 Mentor, `aria-current` by scroll) or move
per-section marginalia there. This is the difference between "editorial whitespace" and "unfilled".

**M3. Two identical "Save to workspace" buttons on Project.** Evidence: `probe7 saveLabels` ×2 (title block
primary + mentor locked panel). **Fix:** mentor panel says "Save to unlock the mentor" — or becomes a passive
note ("Use Save to workspace above") with the duplicate button removed. One action, one label.

**M4. Settings headings are placed in the margin, unlike every other view.** Evidence: `09-settings-1440.png`
(headings at x≈140, tables at x≈382) vs `06/08` (headings and content both at col 4, x=458).
**Fix:** align Settings to the shared `SectionRule` anatomy (heading at col 4, tables below at col 4) — or
document the variant in `03` and apply it consistently. Consistency wins at this scale.

**M5. Raw ISO-8601 timestamp shown to users.** Evidence: `probe2 SETTINGS › timestamps`
`2026-11-30T21:33:07.476Z` in a code chip. **Fix:** format with `Intl.DateTimeFormat` ("Checked 21:33") and
put the raw value in `title`; if live-refreshing, show "just now" style relative time.

**M6. Settings status shown twice (§03 table and the sticky system ledger).** Evidence: `09-settings-1440.png`
— LLM/Storage rows appear in both. **Fix:** ledger = summary (LLM / Storage / Session), §03 = Service,
Version, Checked; drop the duplicated rows.

**M7. Document numerals are invisible (1.63:1).** Evidence: `07c-documents-vp-1440.png` (numerals nearly the
same value as the sheet); spec assigned `--border-stone` to these numerals — that was a **spec bug**.
**Fix:** numerals `var(--muted-forest)` (7.62:1 on warm-white) or `--muted-ink` (4.63:1); update
`02` §10.4 to match. Ordering information must be legible.

**M8. Mobile document tab strip: 65px tall, 5th tab off-screen, no cue.** Evidence: `probe2 DOCS-390`
`stripH 65`; `24-documents-390.png` shows 01–04 and a clipped 05.
**Fix:** 48px strip with `scroll-snap-type: x mandatory`, a right-edge `mask-image` fade, and
`scrollIntoView({ inline: "nearest" })` on tab change so the active document is always shown.

**M9. Floating rounded cards inside a rectilinear ledger system.** Evidence: `01b`/`02` — "THIS SHEET"
SessionLedger and the margin "Chosen" summary both use 10px radius + sheet shadow + fill, while the spec says
the margin is "whitespace with structure: no panel, no border, no fill" (`02` §8.4). They read as generic
dashboard widgets and are the only curves on the page.
**Fix:** SessionLedger → ruled spec block (no fill, no radius; label/value rows separated by hairlines);
Chosen → plain margin list under a small metadata header with a hairline, no card. Reserve 10px panels for
Research/Mentor/Dialog.

**M10. Project h1: 51.84px, 4 lines, hyphen break in a 475px column.** Evidence: `probe7 PROJECT › h1`
(`lines: 4`, width 475); `06-project-1440.png` ("healthcare-/powered Patient/Triage & Health/Record Assistant").
**Fix:** cap the title-block h1 at `--fs-section` (clamp 1.7–2.5rem) with `text-wrap: balance`, or widen the
title to cols 4–8 and reduce to 2.5rem — 3 lines max; the metadata block keeps its height.

### LOW — polish

- **L1** Fallback disclosure triplicated (header pill + toolbar pill + banner). Keep the header pill and the
  banner; remove the toolbar pill (`07c`, `24`).
- **L2** Skip-link renders mid-page in full-page captures — capture artifact only, no action
  (`02-atelier-custom-1440.png`); verified fixed-position and 2px forest ring.
- **L3** Ideas has ~215px of dead space after the last sheet at 1440 — trim board bottom padding to 64px.
- **L4** Save-error notice copy repeats its own title: title "Could not save", body "Could not save the idea.
  …" → body should carry only the actionable fact (`06b`).
- **L5** Warning status dot `#a5762b` on stone = 2.67:1 (non-text indicator); use `--warning-ink` for the dot.
- **L6** `Guide` contents links: verify hover/underline affordance; they currently read as a plain list
  (`08-guide-1440.png`). Add `text-decoration` on hover and a focus ring (assumed present via global rule).
- **L7** The Ideas "skeleton" branch is unreachable: navigating to `#/ideas` mid-generation renders `GatedView`
  (gate requires `ready`), so the 3 skeleton sheets never appear (`33` captured the gated state instead).
  Either allow the gate while `generation.status === "loading"` or delete the dead state.
- **L8** Ideas metadata plate "02 / IDEAS" stacks *below* the h1 on mobile — acceptable, but ensure it never
  reads as an eyebrow; consider hiding it below 480px since the nav already names the view.

---

## 5. The five highest-leverage improvements (in order)

1. **Restore the sticky GenerateBar (C1).** One CSS line recovers the brief's primary action at every width;
   it is the largest behavioural regression in the build. Owner: Motion Engineer (source of override) +
   Engineer verification.
2. **Fix the two "unfinished" surfaces: locked nav contrast and the gated/empty composition (C2, C3).**
   These are the first impressions of every locked destination and the accessibility floor for navigation.
3. **De-panel and de-fill the repeated evidence block on Ideas (H1) plus the 113ch notice measure (H2).**
   This converts the three sheets from "three copies of a card" into "three records in a ledger" without
   breaking the mandated equal hierarchy.
4. **Resolve the Documents workspace chrome: sticky handoff + one-row toolbar + visible doc numerals
   (H3, H4, M7).** The Documents + handoff pair is the strongest artifact; today its right column and mobile
   header are the weakest parts of it. This also reclaims ~1,100px of empty column and 60–90px of mobile chrome.
5. **Give Project's margin a job and delete the redundant §05 (M2, M1).** A sticky section index in cols 1–3
   turns 25% dead width into navigation and removes the duplicated feasibility data — together the difference
   between "editorial whitespace" and "unfilled page".

---

## 6. Differentiation anchor: **CONFIRMED**

> **THE LEDGER MARGIN** holds with the logo removed.

Test: covering the BrandMark in `01b`, `05`, `06`, `07b`, `09` and `13`, the screens remain identifiable by
five signatures that no template ships together: (1) the 84px forest spine; (2) a small forest **filing-tab
numeral physically attached to a hairline**, never a kicker above a heading; (3) a **3-zone ledger sheet**
(rank margin / narrative / evidence ledger) that stays a row, not a card; (4) the **stone → warm-white →
forest** paper stack with a single 6px offset edge; (5) DM Sans at 72px/51.84px display against 16px body with
tabular numerals. Contrast with the category default (centred hero, three feature cards, purple pills,
rounded-xl everything): none of those appear. `02`, `05`, `06` and `07b` could not be mistaken for a generic
AI dashboard.

Caveat (fix in the send-back): the anchor's two weak points are the **floating rounded cards** (M9) and the
**gated slab** (C3) — the only places the grammar breaks. With those two fixed the anchor reads at 9.5/10;
as shipped, 9/10.

---

## 7. Send-back list (explicit, by owner)

**Motion Engineer (regression owner):**
1. `src/styles/motion.css` — remove `.if-generatebar { position: relative }`; keep `.if-loadbar` absolute
   (C1). Re-verify sticky at 1440/1024/390/360 and the ≥8px gap above the mobile nav.
2. `motion.css` coarse-pointer block — add `.if-segmented__option { min-height: 44px }` (H6/L4 completion).
3. After the fix, re-run the motion checks that depend on `.if-generatebar` position (sticky-container rule).

**Engineer:**
4. Locked nav items: no opacity dimming; `--ink-muted-on-emphasis` + lock glyph; verify 4.5:1 (C2).
5. `GatedView` + `EmptyState`: grid-composed (margin numeral + content cols 4–9), per-route product copy,
   no full-bleed fill (C3).
6. `IdeaSheet`: de-fill and shrink `.if-ideasheet__why`; re-shoot 1440/1024 to confirm the repetition is gone (H1).
7. Notices: cap body text at 72ch everywhere (H2).
8. Documents: sticky handoff ≥1200 (H3); toolbar 56px desktop / 2×2 labelled 44px buttons ≤1023 (H4);
   remove the toolbar source pill (L1); doc numerals `--muted-forest` (M7); tab strip 48px + snap + fade +
   scroll-active-into-view (M8).
9. Atelier: inline field error + `aria-invalid`/`aria-describedby`, focus to the field (H5); segmented control
   two-row or 12px/padding fix at ≤479.98 (H6).
10. Project: delete §05 and renumber; add sticky section index to the margin (M1, M2); distinct mentor save
    label (M3); h1 to 3 lines (M10).
11. Settings: heading to col 4 (M4); formatted timestamp (M5); remove duplicated status rows (M6).
12. Copy: save-error body without the repeated title (L4); Ideas bottom padding (L3); warning dot ink (L5).
13. Dead state: either allow the Ideas gate while loading or delete the skeleton branch (L7).

**Re-review trigger:** all CRITICAL + HIGH closed, and a fresh full sweep at 1440/1280/1024/768/390/360
including gated deep links at 390, sticky-bar persistence, locked-nav contrast, Ideas repetition, handoff
stickiness and the 360 segmented control. Target: no component below 8; overall ≥ 8.5.

---

## 8. Limits of this review (honest)

- Judged on Chromium only; Firefox/Safari were not available in this session.
- No real LLM output was available (`source: "fallback"`, `db_configured: false`); long-title/long-summary
  worst cases were not generated by the server, so typographic overflow was assessed from the shipped strings
  and the QA `break-ui` pass must cover worst-case payloads.
- Motion was judged from the shipped CSS and `06-MOTION.md` plus static captures; frame-level choreography
  quality (stagger, easing feel) is Agent 4/5's remit — I verified only token compliance, absence of
  decorative loops, reduced-motion, and the sticky regression.
- Full-page screenshot artifacts (fixed nav painted mid-page, sticky toolbar double-paint, paper edge
  half-height in the stitched image) were excluded from findings after viewport re-verification; the
  paper-stack `::before` was confirmed correct (`transform: matrix(1,0,0,1,6,6)`, pale-sage,
  `06b`/`07c` viewport shots).
- `07-ARCH-REVIEW.md` landed while this review was being written; it was not used as input, to keep this
  critique independent.

---

# 9. Fix pass 2 re-review — 2026-12-01 (independent, rendered UI)

Scope: re-review the rendered product after the consolidated fix pass (`09-FIX-PASS.md`), **not** the fix
list. New evidence: `.design-review/design2/` — 52 screenshots + `measure2.json` + `measure390.json`
(Playwright/Chromium, live `http://localhost:5173`, read-only, no server restart). Full sweep at
1440 / 1280 / 1024 / 768 / 390 / 360: Atelier (auto, customized, validation, loading), Ideas (3 sheets),
Project (all sections, save error, research), Documents (preview, tabs, handoff, toolbar at every width),
Guide, Settings, gated deep links (1440 + 390), locked rail, sticky bar mid-scroll, toast stacking,
360 segmented control. Zero console/page errors across the sweep.

## 9.1 Critical + High items — verified against the render

| Item | Status | Measured evidence |
|---|---|---|
| **C1 sticky GenerateBar** | **CLOSED** | `position: sticky` at 1440/1280/1024/768/390/360. 1440: bar rect 824–898 inside a 1,000px viewport. 768: `bottom: 76px`. 390 stuck: bar bottom → nav top gap **12px**, no overlap. 360: `pos sticky`, gap 12px, in viewport. |
| **C2 locked-nav contrast** | **CLOSED** | `.if-navitem--locked` `opacity: 1`; label `rgb(169,185,160)` on `rgb(31,61,40)` = **5.77:1** at 11px; 2 lock glyphs; `aria-disabled="true"` + `aria-describedby` reason intact. Visible in `p2-01`/`p2-10`. |
| **C3 gated composition** | **CLOSED** | No full-bleed slab (0 pale-sage elements >900px at 1440 / >300px at 390). Numeral at x=142 (margin), h1 and body at x=458 (col 4); copy "No sheets yet" / "Generate your three ideas first." / "Three ranked sheets appear here after your first generation."; "This view is gated" gone; page height = viewport (no dead scroll) at 1440 and 390. Minor polish: R3 below. |
| **H1 Ideas repetition** | **CLOSED** | `.if-ideasheet__why` background transparent, 1px `--rule` top, text 14px, measure 63ch. All 3 sheets keep rank margin + narrative + evidence ledger; no top-pick; 3 unique `Open sheet NN: <title>` names; `FitMeter` names non-empty. Reads as three records, not three cards (`p2-05`). |
| **H2 notice measure** | **CLOSED** (with a correction to my own pass-1 claim) | `.if-notice__body` 689px = **63ch** at 16px; `.if-notice__text` 689px = **72ch** at 14px (computed `max-width: 72ch`). My pass-1 "113ch" measured the notice **surface** (1,240px), not the text — that finding was a measurement error on my side and is withdrawn. |
| **H3 handoff sticky** | **CLOSED** | `.if-workspace__handoff` `position: sticky` at 1440 and 1280; `static` at 1024 (correct, spec breakpoint 1200). `handoffH 376` vs `mdH 1504`; column no longer empty while reading (`p2-07f`). |
| **H4 toolbar geometry** | **CLOSED** | 1440/1280/1024: **56px**, sticky, one row, four **labelled** buttons (Copy 80, Download 109, ZIP 66, Regenerate 117), source pill removed. 768/390: static, **2×2 labelled 44px grid** (331px / 154px wide, 44px tall; `p2-15-documents-768`, `p2-20b`). |
| **H5 inline field validation** | **CLOSED** | `aria-invalid="true"`, `aria-describedby="if-interests-hint if-interests-error"`, inline error visible, focus moved to `#if-interests`, input border `rgb(158,74,56)`, bar keeps the single alert. |
| **H6 360 segmented control** | **CLOSED** | Five options **44px tall**, `scrollWidth ≤ clientWidth` on every option, control `scrollWidth ≤ clientWidth`, no page h-scroll. "Advanced" fully legible (`p2-25`). |

Also verified closed from the same pass: markdown `snake_case` survives (`session_id`, `idea_id`,
`duration_weeks`, `why_fits`, `skills_used` literal in ARCHITECTURE.md; no `sessionid`), doc numerals now
**9.71:1** (forest on pale-sage), Settings timestamp human-formatted ("1 Dec 2026, 03:51"), Settings headings
back at col 4, one `<header>` + one `<h1>` per view, Project h1 **3 lines at 40px**, a single
"Save to workspace" label (mentor panel is now a passive note), `FitMeter` accessible names present.

## 9.2 Regressions and new defects introduced by the fix pass

**R1 (medium-high, new) — the mobile sticky GenerateBar is over-sized and floats.**
The bar is **143px tall** at 390/360 (summary line + hint + full-width button) against the 56–72px compact
bar my spec asks for; with the 64px nav it consumes **207px of an 844px viewport (25%)** for the whole
scroll. At the page end it sits 56px above the nav, reading as a floating card rather than an anchored
action bar (`p2-17b`, `p2-22b`; `stickyBottom390.barH = 143`).
**Fix:** make the stuck state compact at ≤767px: hide the hint line always and the summary line below 480px
(status only), single row `summary · button` ≈ 64px; keep `bottom: calc(var(--nav-h) + 12px)`.

**R2 (high on mobile, new) — the toast collides with the sticky bar.**
Measured at 390 after Copy: toast rect 602–648, bar top 625 → **23px overlap**; the toast's `bottom: 80px`
does not account for the bar, so "Copied PRD.md" covers the bar's summary line and part of its top edge
(`p2-22`; `toastStack.toastGapAboveBar = -23`). Stacking is otherwise correct (toast above nav, bar above
nav, no nav overlap).
**Fix:** introduce `--sticky-bar-h` (set where the bar renders) and use
`bottom: calc(var(--nav-h) + var(--sticky-bar-h) + 16px)` for the toast on views with a sticky bar; or place
the toast top-center on ≤767px. Re-verify with the toast visible and the bar stuck.

**R3 (low, new) — gated state misses the filing-tab grammar.**
The fixed gated view renders a second hairline below the header with the "00" numeral floating **below** the
rule instead of a tab attached **on** it (`p2-10-gated-ideas-1440`, `p2-28-gated-ideas-390`).
**Fix:** compose the empty state through the existing `SectionRule` (`numeral="00"`, title "No sheets yet",
body + action as content) so the tab sits on the rule as everywhere else; or drop the extra rule.

**R4 (low, carried) — Project's 300px margin is still empty across all 8 sections** (`marginElementCount 0`)
and **§05 Feasibility still restates three header values**. Deferred by root; see 9.3.

**R5 (low, partially closed) — document tab strip**: 49px tall and sticky (good), but no visible edge
fade/scroll cue at 390 where the fifth tab is off-screen (`p2-20b`).

**R6 (low, unchanged) — Settings "Read the Guide"** is still a full-width bordered button inside the spec
table, reading like a form field rather than a link/action.

## 9.3 Judgement on the deliberate deferrals

- **Settings §03 duplication — acceptable, effectively resolved.** The system ledger now carries
  Provider / Session / Workspace while §03 owns Service / Version / LLM / Storage / Checked; the duplicated
  rows are gone. No further action needed; the deferral is moot.
- **Project §05 Feasibility — acceptable for this release, recommend a post-release merge.** It still
  restates Difficulty / Duration / Fit (66ch-consistent and honest payload data, and it holds the numbered
  ledger rhythm), so it does not read as broken — but it is redundant within one screen. Fusing it into §02
  "Fit evidence" (and renumbering 06→05, 07→06, 08→07) is the right future move; not release-blocking.

## 9.4 Before → after scores

| Component / view | Pass 1 | Pass 2 | Δ | Notes |
|---|---|---|---|---|
| Atelier | 7.5 | **8.5** | +1.0 | sticky bar, locked nav, inline validation, segmented fixed; mobile bar height/toast are the remaining deductions (R1/R2). |
| Ideas | 7.5 | **8.5** | +1.0 | de-filled why blocks read as records; notice cap verified. |
| Project | 8.0 | **8.5** | +0.5 | h1 3 lines, single save label; §05 + empty margin deferred. |
| Documents | 7.0 | **8.5** | +1.5 | sticky handoff, 56px toolbar / 2×2 mobile, visible numerals, pill removed. |
| Guide | 8.0 | **8.0** | 0 | untouched, still holds; no regressions. |
| Settings | 8.0 | **8.5** | +0.5 | headings on grid, formatted timestamp, dedup ledger. |
| Shell / NavRail / MobileNav | 8.5 | **9.0** | +0.5 | locked items legible (5.77:1) with lock glyphs. |
| Gated / empty | **4.0** | **8.0** | **+4.0** | ledger-composed, product copy, no slab; R3 polish. |
| Shared primitives | 8.0 | **8.5** | +0.5 | field error wiring, labelled toolbar, notice cap. |
| Motion | 8.5 | **9.0** | +0.5 | sticky regression removed; tokens/reduced-motion intact. |
| Typography | 8.0 | **8.5** | +0.5 | measure caps verified, Project h1 rag fixed. |
| Colour & contrast | 7.5 | **9.0** | +1.5 | locked nav 5.77, doc numerals 9.71, muted-ink selectors fixed. |
| Differentiation anchor | 9.0 | **9.0** | 0 | holding; floating rounded cards (M9) unchanged. |
| **Overall** | **7.8** | **8.6** | **+0.8** | |

**Targets:** *no component below 8* — **met** (floor: Guide 8.0, Gated 8.0). *Overall ≥ 8.5* — **met**
(8.6). All CRITICAL and HIGH items from §7 are closed.

## 9.5 Release recommendation

**Conditional GO — close R2 and R1 in a short CSS-only pass, then ship.**
R2 (toast covering the primary action bar on mobile) is the only user-visible misfire left; R1 (143px mobile
bar) is the same surface and is worth fixing in the same edit (`--sticky-bar-h` + a compact bar). Both are
low-risk CSS/local-component changes with no API or state impact. R3/R5/R6 are polish; R4 is a recorded
deferral. With R1+R2 fixed I expect Atelier 9.0 and overall ≈ 8.8; if the release window cannot wait, ship
with R1/R2 in the known-issues list — no accessibility or honesty defect remains open.

**Re-review trigger after the patch:** 390/360 Atelier with the toast visible while the bar is stuck; bar
height ≤ 72px; toast clears the bar; gated state tab grammar if R3 is included.

## 9.6 Limits of this re-review

- Chromium only; no Firefox/Safari pass.
- `pointer: coarse` media emulation did not register in this Chromium session (`matchMedia` returned fine),
  so P0-10 touch closure is asserted from the shipped CSS + measured 44px controls at 360, not from full
  coarse-pointer emulation.
- No real LLM output (fallback + `db_configured:false`); worst-case payload typography still needs the QA
  `break-ui` pass.
- Fixed-element full-page capture artifacts were again excluded after viewport re-verification.

## 9.7 R1/R2 final verification — 2026-12-01 (root CSS integration)

Evidence: `.design-review/design3/` — 18 screenshots + `verify.json` (390 / 768 / 1440 Atelier: default,
scrolled-to-bottom, keyboard focus, toast visible, validation error, loading). Servers untouched, no console
errors.

| Check | Result | Measurement |
|---|---|---|
| **R1 bar height** | **CONFIRMED FIXED** | 390: **66px** sticky (summary + hint `display:none`, CTA 316×48 full content width), bar→nav gap **12px**. 768: **74px**. 1440: **74px** (`--genbar-h: 72px` + 2px border), `innerMinH: 72px`. |
| **R1 no obscured content** | **CONFIRMED** | 390 at max scroll: no element spans the bar top (`elementsSpanningBarTop: []`); bottom-most content clears it. Error/loading lines retained (transient growth: 390 error 167px, loading 88px; 768 error 138px). |
| **R1 focus clearance** | **CONFIRMED** | `:root:has(.if-generatebar)` `scroll-padding-bottom: 160px` (nav 64 + bar 72 + 24). Focused last TechChip at 390: **338px** above the bar, not under bar or nav. 768: 126px; 1440: 142px. |
| **R2 toast at ≤1023** | **CONFIRMED FIXED** | 390: toast 638–684, bar top 702 → **18px gap**, no overlap with bar/CTA/meta/nav. 768: **10px gap**, no overlap. |
| **R2 toast at ≥1024** | **NOT FIXED — regression** | 1440: toast 846–892, bar 864–938 → **28px overlap** (`gapToastToBar: -28`), `toastOverlapsCta: true`; the toast covers the top edge of "Generate three ideas" and the bar's top rule (`d3-atelier-1440-toast.png`). Cause: the desktop offset assumes the bar is pinned to the viewport bottom, but on Atelier the bar sits in flow at 864–938 when the page is short/unscrolled. |

**Required fix (one declaration, ~1 line):** on ≥1024 lift the toast clear of the bar's in-flow position, e.g.
`.if-shell:has(.if-generatebar) .if-toast { bottom: calc(var(--sp-5) + var(--genbar-h) + var(--sp-5) + var(--sp-6)); }`
(= 152px → clears bar top 864 with a 16px gap; as the page scrolls and the bar pins at 902–976 the gap stays
positive), or move the toast to top-right on ≥1024. Verify at 1440 and 1280 with the toast visible on Atelier.

**Verdict:** R1 fully confirmed; R2 confirmed at 390/768 but **not at 1440**. Sign-off is blocked only by the
desktop toast/bar overlap above; everything else from §9 stands (R3 accepted as a known low issue by root
and not re-opened).

### 9.7.1 Final confirmation after the desktop patch — 2026-12-01 · **FINAL SIGN-OFF: NO**

Patch applied: `.if-shell:has(.if-generatebar) .if-toast { bottom: calc(var(--sp-5) + var(--genbar-h) +
var(--sp-5) + var(--sp-6)) }` (=152px), mobile override untouched. Re-tested independently by triggering the
persisted toast (Settings → Clear session → confirm → returns to Atelier with "Session cleared") and measuring
immediately, at 1440 / 1280 / 390, both **unscrolled** and **scrolled to the end**. Evidence:
`.design-review/design3/d3-final-toast-{1440,1280,390}-{top,bottom}.png` + `final-toast.json`.

| Case | State | Toast (top–bottom) | Bar (top–bottom) | Gap | Overlap |
|---|---|---|---|---|---|
| 1440 | unscrolled | 802–848 | 824–898 | **−24px** | bar + CTA top (11px) covered |
| 1440 | scrolled to end | 802–848 | 766–840 | **−82px** | bar + most of the CTA covered |
| 1280 | unscrolled | 802–848 | 823–897 | **−25px** | bar + CTA covered |
| 1280 | scrolled to end | 802–848 | 766–840 | **−82px** | bar + CTA covered |
| 390 | unscrolled | 638–684 | 702–768 | **+18px** | none ✓ |
| 390 | scrolled to end | 638–684 | 658–724 | **−26px** | bar + CTA top covered |

**Result: the patch does not fix R2.** The earlier 54px-clear measurement represents one scrolled state at a
shorter viewport; it does not generalise.

**Root cause (structural, not a number to tune):** a *viewport-anchored* constant offset can only clear the bar
while the bar is **pinned** to the viewport bottom. On Atelier the bar is the last in-flow element and is
usually **not** pinned (short page / unscrolled / end-of-scroll), so its top sits anywhere from ~46px to ~82px
above the offset target. My own previous recommendation (152px) shared this flaw — I correct it here.

**Correct fix (deterministic):** anchor the toast **to the bar**, not the viewport. Render the toast in the
bar's stacking context (e.g. inside a shared wrapper around `.if-generatebar`) and position it
`position: absolute; bottom: calc(100% + var(--sp-3)); right: 0;` — it then always sits above the bar in every
pin state. (Acceptable alternative: top-right toast at ≥1024 and top-center below the header ≤767, where no
bar ever is.) Re-verify the six cases above plus a toast on a scrolled page.

**Everything else remains confirmed:** R1 (66px / 74px bar, 12px nav gap, ≥338px focus clearance, nothing
obscured), C1–C3, H1–H6 from §9.1. R3 is not re-opened. The only open blocker for sign-off is the R2
placement above; it is a brief cosmetic overlap of the primary CTA (≈4s), not an accessibility, data or
honesty defect — the caller may ship it as a known issue at their discretion, but as independent reviewer I
cannot sign it off as closed.

### 9.7.2 Final confirmation after the root-cause fix — 2026-12-01 · **FINAL SIGN-OFF: YES**

Root fix verified in the shipped code and in the render: (1) `App.tsx` clears any toast on route change
(`useEffect` on `view`), so a confirmation cannot survive onto another view; (2) `handleReset` shows
"Session cleared" **in place on Settings** and no longer navigates; (3) the bar-dodging toast offsets were
removed (toast is bottom-right again); (4) `--genbar-h` is retained for bar height and focus scroll-padding.
Evidence: `.design-review/design3/d3-final2-*.png` + `final2.json`. Servers untouched, zero console errors.

Repro run exactly as blocked previously, at 1440 / 1280 / 768 / 390 — Settings → Clear session → confirm,
then navigate to Atelier while the toast is live; plus a second cross-view path (Documents copy → Atelier):

| Case | Settings: toast live | Toast bottom offset | Navigate → Atelier: toast count | Bar height | Toast/bar/CTA/nav overlap |
|---|---|---|---|---|---|
| 1440 | 1 ("Session cleared"), stays on `#/settings` | 24px | **0** | 74px sticky | none possible (no toast on Atelier) |
| 1280 | 1, stays on `#/settings` | 24px | **0** | 74px sticky | none possible |
| 768 | 1, stays on `#/settings` | 80px (above nav) | **0** | 74px sticky | none possible |
| 390 | 1, stays on `#/settings` | 80px (above nav) | **0** | 66px sticky | none possible |

Cross-view path 2 (Documents copy toast → navigate to Atelier): toast present on Documents (count 1) and
**not self-dismissed** by its own render; after navigation count **0**; bar 74px / 66px unchanged. Toast
auto-dismiss still works (1 → 0 after 4.6s). **R1 re-confirmed:** bar 74 / 74 / 74 / 66px, sticky, 12px nav
gap; focus clearance 142px (1440/1280), 126px (768), **338px** (390), never hidden under bar or nav.

**Result: R2 is closed by construction, not by a constant** — there is no view with a sticky GenerateBar that
can carry a toast, and the toast can no longer cross routes. All CRITICAL + HIGH items from §7 and both R1/R2
regressions are now verified closed; R3 remains an accepted low-severity known issue (not reopened).

**FINAL SIGN-OFF: YES.** With C1–C3, H1–H6 closed, R1 confirmed and R2 closed structurally, no component below
8 (floor 8.0) and overall 8.6 ≥ 8.5, the UI is approved for commit and push.
