# 11 — Atelier v2: Visual Direction, Composition & Component Specs

**Owner:** Agent 2 (Design Director) · **Status:** authoritative for Atelier v2 appearance, composition, component
geometry and states · **Consumers:** Engineer (implementation), Motion Engineer (05 handoff), QA (acceptance §8).
**Requirements read:** `10-ATELIER-V2-SPEC.md` (product contract — authoritative for features/API), `00-BRIEF.md`,
`02-DESIGN-SYSTEM.md`, `03-LAYOUT-SPEC.md`, `04-VISUAL-REVIEW.md` §3/§9, current Atelier source
(`src/components/atelier/**`, `src/components/shared/**`, `src/App.tsx`, `src/lib/workspace.ts`, `src/lib/tech.ts`,
`src/styles/views.css`), and the running app at `http://localhost:5173/#/atelier` as of 2026-12-02.
**Evidence:** `.design-review/design4/` — Playwright/Chromium captures at 1440/1024/390 plus `v1-measure.json`.
Servers were not started/stopped; `src/**` was not edited. Full-page capture artifacts (fixed rail painted at the
first-viewport offset, skip link visible mid-page, sticky bar painted at its pinned position) were excluded from
findings after viewport re-verification, exactly as in `04` §1.

**Amendments this document makes to `02`/`03` (all deliberate; no other deviations are authorised):**

| # | Amendment | Reason |
|---|---|---|
| A1 | Atelier ≥1024 uses a **persistent 3-column frame**: margin 1–3 of the view, content 4–9, and the ledger zone 10–12 permanently occupied by the sticky `RunCard`. Atelier sections use a **6-column inner grid** (margin 1–2, content 3–6 of the main column) that reproduces the 3/9 widths exactly (292/608 at 1440). | `10` §2.5 requires a "persistent right run card in the margin". The measured 3-zone split is preserved to the pixel; the ledger zone stops being dead space. |
| A2 | Monospace is permitted **only** for machine values inside Atelier engine/logic and the Ideas receipt strip: model ids, the API-key format plate, the JSON shape, the scoring formula, provider/engine values. Never for labels, headings or "technical" costume. Sizes 11–13px, `--font-code`. | `10` §2.1/§2.3 require real ids in mono, a JSON shape block and a formula block. |
| A3 | **One forest emphasis surface per view** (rail excluded): Atelier = the `EngineStatusBand` when armed; Documents = `AgentHandoff`. The Atelier never uses a full-bleed forest panel otherwise. | The `10` §2.5 "live status band" is the page's one memorable moment; `02` §8.8 already limits emphasis surfaces. |
| A4 | **One paper-stack edge per view**: Atelier's stacked sheet is the `RunCard` (sticky rail). It replaces the old "form sheet" assignment. | The rail is the only mounted sheet on the page; the form is a ledger spread, not a sheet. |
| A5 | New icon meanings added to `02` §7: `KeyRound` = API key · `Eye`/`EyeOff` = reveal/mask · `SlidersHorizontal` = generation controls · `Minus`/`Plus` = decrement/increment · `Gauge` = engine · `Braces` = JSON shape · `Sigma` = formula · `Receipt` = receipt · `Radio` = run/live signal. All verified present in `lucide-react@1.84.0`'s bundle (named exports only). | The new instrument controls need one icon family/one meaning. |
| A6 | `RunCard`/`KeyVault`/`ModelDeck`/`EngineControls` are **ruled blocks and 4px sheets, never 10px "cards"**. Radius `--r-panel` stays reserved for Research/Mentor/Dialog. | Fixes `04` §9 M9 (floating rounded cards) on the surface the user now rates 50/100. |
| A7 | Toast is **not** used on the Atelier. KeyVault/Save/Test/Forget confirmations are inline `role="status"` rows. | `04` §9.7.2 closed the toast/GenerateBar collision structurally by having no toast on Atelier; re-introducing one would re-open R2. |
| A8 | Atelier `<768` renders `§03 ENGINE` and `§04 LOGIC` as **disclosure sections** (expanded by default at ≥768). | `10` §2.5: "the engine deck must not trap focus or overflow" / not overwhelm a phone. |

---

## 1. Brutal critique of the current Atelier

### 1.1 What was measured

| Probe | 1440 (Automatic) | 1440 (Customized) | 1024 (Auto) | 390 (Auto) | 390 (Custom) |
|---|---|---|---|---|---|
| Page height | **1,058 px** (1.06 viewports) | **2,200 px** | 1,048 px | **1,219 px** | **2,938 px** |
| Sections (numbered) | **1** | 3 | 1 | 1 | 3 |
| Interactive elements | **17** | 82 | 17 | 17 | 77 |
| h2 count / all same recipe | 1 × 40 px/500 | 3 × 40 px/500 | 1 | 1 | 3 |
| Margin zone content | 20 px tab only | tab + one floating card | tab only | tab only | tab + one floating card |
| Right third beyond the form | 196 px unused | 196 px unused | 0 (no ledger zone at 1024) | — | — |
| Palette height | — | **845 px, 9 rows, 54 identical 30 px chips** | — | — | **1,392 px** |
| First input position | y 556 | y 556 | y 546 | **y 730, under the sticky bar (702–768)** | y 730 |

Evidence: `../../.design-review/design4/v1-atelier-auto-1440.png`,
`v1-atelier-auto-1440-viewport.png`, `v1-atelier-custom-selected-1440.png`,
`v1-atelier-auto-1024.png`, `v1-atelier-auto-390-viewport.png`, `v1-atelier-custom-390.png`, `v1-measure.json`.

**The "50/100" is not a contradiction of `04`'s 8.6.** `04` scored v1 against the v1 brief. The user's bar moved:
they now expect a *working instrument* — own key, named model, parameters, visible logic, explanation, many
functions. Against that bar the current page satisfies none of the five requirements except the botanical skin.
The skin is good; the machine is invisible. That is a 50.

### 1.2 The eight failures (evidence → symptom → why it reads cheap)

**F1 — The first screen is a form with one field, not an instrument.**
Automatic ships a 4-word hero, one interests input, six identical suggestion buttons and a bar. 17 interactive
elements across 1,058 px. There is no model, no parameters, no key source, no retry/cooldown/fallback statement,
no latency/cost expectation. The bar even advertises the absence: *"Exactly three, ranked. No key or model to
choose."* A visitor cannot predict what pressing Generate will do or what answered — the definition of a generic
AI form. `02` §12.27 forbids generic AI copy; the absence of mechanism is the visual equivalent.

**F2 — Three bands with two dead zones; 41 % of §01 is inert.**
At 1440, §01's margin (x 142–458, **316 px**) contains only the 20 px filing tab; the content column is 924 px
wide but the form inside it is 728 px (66ch), so the right third is empty from x 1,186 to 1,382 (**196 px**);
the ledger zone never carries anything on the whole page. Total inert width in the only content section:
**512 of 1,240 px ≈ 41 %**.
The asymmetry has stopped being structure and become unfilled space. The page reads unfinished above the fold,
which is exactly the "sparse" complaint.

**F3 — The largest type carries the least information, and the hero is category-generic.**
"Think beyond the obvious." at 72 px/2 lines (147 px) — 25 characters, four words, zero product information. The
product premise (one brief → three ranked sheets with visible fit; the engine contract; the guard/rank logic) is
absent from the largest, first-read object. This is a landing-page hero inside an atelier. The lead below it is
good writing but promises a mechanism the page never shows.

**F4 — Two incompatible densities: one input, or a wall of 54 identical chips.**
Automatic is 1,058 px; Customized is 2,200 px (2.1×), and §02 alone is 845 px tall: nine ruled rows of 54
outline chips at identical 30 px geometry, identical 13 px type, identical border. Selection is only a forest
fill. There is no differentiation between a language and a cloud platform beyond a tiny uppercase category, and
nothing tells the user what the engine does with the selection. Bimodal: empty or overwhelming, never calibrated.

**F5 — Type has one voice; there is no data voice.**
Three h2s, all 40 px/500. Body 16 px, metadata 12 px uppercase. Zero monospace anywhere, no tabular data surface
on the main page, no measurement scale, no values that look read rather than written. A page about an API-backed
engine with parameters displays no parameter values. The type is doing structure only, so the page cannot read as
precise no matter how correct the tracking is.

**F6 — On a phone the first control is literally underneath the action bar, and the page is 2.9k px.**
At 390 automatic, the sticky GenerateBar occupies y 702–768 while the interests input sits at y 730–774: the only
control on the page is **under the bar on first paint**. The lead runs four lines (105 px) before any control; the
run ledger is a 248 px rounded card; Customized then becomes 2,938 px with 1,392 px of palette. First impression:
a scroll, not a bench.

**F7 — The run is invisible where it is configured.**
The side card shows Mode / Difficulty / Horizon and nothing else. No key source, no model, no temperature, no
token budget, no source/provider/elapsed, no returned/discarded counts, no "these sheets are stale" explanation.
The product's honesty (fallback labels, provider, real counts) exists on later views but is absent at the moment
of configuration, so the Atelier cannot feel trustworthy or technical.

**F8 — The details flatten the craft.**
The first sheet on the page is a 10 px-radius, shadowed, floating widget (the very defect `04` §9 M9 recorded) on a
rectilinear ledger; Customized adds a second floating card ("Chosen") in the margin the spec calls "whitespace with
structure". All 54 chips share one weight; the cards are the only curves. The bar hint contradicts the new product
("no key or model to choose"). The hero lead measures 56ch at 1440 but **38ch at 1024** — under-filled measure. The
margin has no marginalia; the tabs are the only marks in 316 px. The grammar is present; the instrument is not.

### 1.3 What must not regress

Forest spine, 84 px rail and bottom nav; filing-tab numerals attached to hairlines; stone → warm-white → forest
paper depth; DM Sans and the type scale; square 2 px specimen labels, no pills except status dots; Lucide-only
icons; the one-primary-button rule; sticky GenerateBar; honest fallback/gated/degraded states; keyboard-first
operation; zero decorative loops. v2 changes composition and adds an instrument; it does not change the world.

---

## 2. New direction

### 2.1 Direction name and concept

> **THE COMMISSION LEDGER — the Atelier as a working instrument.**
> A brief is filed, the engine is primed, the run is recorded. Nothing is hidden: the contract, the chain, the
> guard and the rank are printed on the page like a commission sheet, and the one earned moment is the engine
> plate turning forest when your own key is verified.

The existing world was "a filed ledger". v2 makes the ledger **operable**: the left margin becomes live
marginalia, the right ledger zone becomes a persistent run sheet, the content column becomes the instrument face
(brief → engine → logic), and the numbered filing tabs become the four stages of a commission:

```
01 BRIEF ──► 02 PRACTICE ──► 03 ENGINE ──► 04 LOGIC        (what the Atelier now commissions)
```

### 2.2 Five principles

1. **Instrument, not form.** Every band must contain something measurable: counts, a contract, a chain, a lamp,
   a formula, a receipt. If a band could be a generic SaaS form, it is wrong.
2. **Logic is furniture.** Explanation is not a tooltip or a modal — it is laid out on the page (marginalia,
   contract, pipeline, formula) and updated with live values.
3. **The ledger rail is the difference.** The right 3 columns are permanently occupied by the run sheet. No other
   view does this; it is the Atelier's signature and it removes the dead ledger zone.
4. **Earned emphasis.** Forest is a stamp, not a skin: the engine plate is forest only when a user key is saved
   and verified. `DEFAULT`, `STALE`, `PRIMED` are square plates, never pills/gradients.
5. **Density with air.** At least one meaningful object every ~250 px of scroll; 1 px rules and 4 px sheets do the
   containing; no card grids; 10 px panels stay out.

### 2.3 Composition at 1440 (measured; same frame at 1280/1024)

```
view: 1240 px (pad 48, rail 84)
┌────────────────────────────────────────────── main 924 ─────────────────────────────┬─ rail 292 ─┐
│ HERO (no rule)                                                                        │  RUN CARD  │
│  h1 72px/2 lines · lead 56ch · ModeSwitch · AtelierIndex (4 ruled cells)              │  (sticky   │
│                                                                                       │   top 24,  │
│                                                                                       │   paper    │
│                                                                                       │   edge)    │
├─ [01] ────────────────────────────────────────────────────────────────────────────────┤            │
│ MARGIN 292                │ CONTENT 608                                                │            │
│ BriefIndex                │ Brief: interests → presets → notes                        │            │
├─ [02] ────────────────────────────────────────────────────────────────────────────────┤            │
│ SkillSummary (sticky)     │ Practice: palette (custom) or automatic summary; scope     │            │
├─ [03] ────────────────────────────────────────────────────────────────────────────────┤            │
│ EngineContract            │ Engine: status band → key vault → model deck → controls    │            │
├─ [04] ────────────────────────────────────────────────────────────────────────────────┤            │
│ PipelineIndex             │ Logic: 5 live steps → formula / JSON → generation receipt │            │
└───────────────────────────────────────────────────────────────────────────────────────┴────────────┘
  GENERATE BAR (full view width, sticky bottom 24, 74 px)          “3 sheets · 16 weeks · Ultra 550B”
```

Frame CSS contract (implement once):

```css
.if-atelier__frame { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr));
                     column-gap: var(--gap-grid); align-items: start; }
.if-atelier__main  { grid-column: 1 / 10; min-width: 0; }
.if-atelier__rail  { grid-column: 10 / 13; min-width: 0; }
.if-atelier .if-section__grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.if-atelier .if-section__margin { grid-column: 1 / 3; }
.if-atelier .if-section__title,
.if-atelier .if-section__content { grid-column: 3 / 7; }
```

| Width | main (1–9) | rail (10–12) | margin (inner 1–2) | content (inner 3–6) |
|---|---|---|---|---|
| 1440 | **924** | **292** | **292** | **608** |
| 1280 | **819** | **257** | **257** | **538** |
| 1024 | **652** | **204** | **204** | **428** |
| 768 | 704 full (8-col grid) | — (RunStrip) | 164 | 524 |
| 390 | 350 full (4-col grid) | — | dissolves | 350 |
| 360 | 328 full | — | dissolves | 328 |

This reproduces `03` §2.2's 3/9 split exactly (1440: margin 292 / content 608) while the ledger zone does a job.

### 2.4 What sits where (the map the engineer implements)

| Zone | Contents | Live? |
|---|---|---|
| Left margin, §01 | `BriefIndex` — plate "BRIEF", rows `Interests N`, `Skills N / AUTO`, `Notes N/1,000`; 1 px rules between | yes |
| Left margin, §02 | `SkillSummary` — plate "CHOSEN", count `N / 54`, specimen labels with remove, "Clear all" ghost; plain list, **no fill/border/radius/shadow**; sticky `top: 24px` ≥1024 | yes |
| Left margin, §03 | `EngineContract` — plate "REQUEST", six rows: Model id (mono), Temperature, Top-p, Max tokens, Thinking, Notes chars | yes |
| Left margin, §04 | `PipelineIndex` — five rows `Profile · Prompt · Engine · Guard · Rank` with the same state words as the pipeline lamps; static, not sticky | yes |
| Right rail | `RunCard` — the Atelier's one paper-stacked sheet, sticky; 6 ruled readouts + readiness + stale action | yes |
| Content | All controls, the engine plate, the pipeline, formula/JSON blocks, receipt | yes |

Marginalia are **not** cards and not decoration: each is muted-forest 12–13 px on stone (5.61:1) with 1 px
`--rule` separators. At <768, `BriefIndex` becomes a 3-cell horizontal strip above §01 content; `SkillSummary`
becomes the existing horizontal chosen strip; `EngineContract` and `PipelineIndex` are hidden (the engine plate
and inline lamps carry the information; hiding them keeps the phone page honest and short).

### 2.5 Section numbering, filing tabs, band identity

- Tabs continue the product's system: `01` BRIEF, `02` PRACTICE, `03` ENGINE, `04` LOGIC (the numerals `10` §2.1/§2.3
  already names for engine/logic are honoured; v1's 01–03 are re-cut, not extended to 05+).
- Tab geometry unchanged: 20 px forest plate, 11 px/600 tabular, attached to the 1 px rule at `left: 0`, top: −10 px.
- Each section's h2 sits at col 3 of the inner grid (x = 292 + 24 + 142 = 458 at 1440 — identical to v1).
- Section vertical rhythm: `padding-block: 48px` ≥1024, 40 at 1024, 32 at 768, 24 at <768; space above h2 24,
  below 12 (unchanged).
- Band leads (one line each, `--fs-support`, `--muted-forest` on stone / `--muted-ink` on paper):
  - 01 "A brief is the only thing the engine reads: interests, a stack and the scope you can defend."
  - 02 "The stack is evidence — it is matched against every idea and printed in the fit chips."
  - 03 "The engine is a contract: key source, model, and parameters. Nothing is sent until Generate."
  - 04 "The whole machine: brief → contract → engine → guard → rank. Nothing hidden behind a spinner."

### 2.6 The one memorable moment: **the Engine Plate** (`EngineStatusBand`)

A 76 px band at the top of §03 with a 56 px stamp tile reading `NVIDIA`, three ruled cells (KEY · MODEL ·
STATE) and a square 8 px lamp. It is a warm-white ruled strip while the run is served by the server pool; when a
saved key passes Test, the entire plate turns forest, the tile inverts to pale-sage, and the status word reads
`PRIMED` — a 200 ms ground/ink change, no layout movement. The user's own key literally stamps the page. That is
the screenshot moment, and it is earned by a real test result, never by saving.

### 2.7 Visual guardrails (non-negotiable)

No gradients, no purple/blue, no glass/blur, no pills (except `StatusPill` dots), no emoji/Unicode icons, no
orphan hex values, no rounded `10px` cards in Atelier, no kickers above headings, no left-border accent strips,
no nested cards, no fabricated data/counts/models, no fake progress, no animation of layout or text metrics.
DM Sans only except A2 mono; radii 2 / 4 / 999-dots; the focus ring is always 2 px forest offset 2 (inset warm-white
on forest); one `<h1>`.

---

## 3. Component specs

Every component below lists **anatomy → dimensions → tokens → copy → states → keyboard/a11y → forbidden**.
Defaults use existing tokens from `02`; only the scoped custom properties named here may be added.

### 3.1 `RunCard` (right rail, persistent) + `RunStrip` (< 1024)

**Purpose:** the run's live spec sheet; replaces `SessionLedger`.

**Anatomy (≥1024):** `<aside class="if-runcard" aria-label="Run summary">` → header plate `RUN` (11/600/0.14em,
`--muted-forest`) + `StatusPill` run state; 6 `<div class="if-runcard__row">` with `<dt>`/`<dd>`; footer.

**Dimensions:** rail width 292/257/204; padding 20 px (18 at 1024); radius `--r-sm` (4 px); 1 px `--rule`;
`--surface-sheet`; `--shadow-sheet`; paper-stack edge via `::before` (`transform: translate(6px,6px)`,
`--pale-sage`, 1 px `--border-stone`, radius `--r-sm`), parent `isolation: isolate`; `position: sticky;
top: var(--sp-5); align-self: start;` `max-height: calc(100dvh - var(--sp-5) - var(--genbar-h) - 48px);
overflow: auto`. Row: 10 px block padding, 1 px `--rule` top after the first; label 12/500 `--muted-forest`,
value 13/600 `--ink` `tabular-nums`, right-aligned; 1024–1199: rows become two-line (label block above value).

**Rows (data = real form state):**

| Row | Value examples |
|---|---|
| Mode | `Automatic` / `Customized` |
| Scope | `Solo capstone` / `Hackathon sprint` / `Research prototype` / `Custom` |
| Horizon | `16 weeks` |
| Difficulty | `Medium` |
| Engine | `Primed` / `Managed` / `Untested` / `Invalid` |
| Sheets | `3 requested` |

**Footer:** 1 px top rule; readiness line = 8 px lamp + word (`Ready to compose` / `Add one interest or
technology` / `Composing…` / `Run failed — see bar`), 12/500; when `stale` (see §3.10) append a
`<p class="if-runcard__stale">` with a square `STALE` plate, "Profile or engine changed since these sheets" and
`Button variant="secondary" size="sm"` "Regenerate" full width. `role="status"` on the readiness line only.

**States:** `empty` (all values real, "—" for unset; readiness explains), `ready`, `loading` (`aria-busy`, status
"Composing…"), `stale`, `error` (status error word; bar owns the message). Never fabricate a run count/id.

**< 1024 `RunStrip`:** same component, render: positioned in flow immediately **above** `GenerateBar` (after §04);
full width; 4 cells Scope · Horizon · Engine · Sheets in one ruled row (1 px top/bottom rules, vertical hairlines),
cell padding 12; at <480 a 2×2 grid; **not sticky**. Never place it before §01: the phone's first viewport belongs
to the brief. `aria-label="Run summary"` retained.

**Forbidden:** a rounded floating card (10 px), a second sticky element at <1024, a generated "run number",
duplicating the engine contract row-by-row, a "Generate" button inside the rail (the bar is the only primary).

### 3.2 `BriefIndex` (margin, §01)

Plate `BRIEF` + three rows (`Interests` N · `Skills` N or `AUTO` · `Notes` N/1,000). Plain marginalia: 1 px top
rule, rows separated 1 px `--rule`, 8 px block padding, labels 12/500 `--muted-forest`, values 12/600 `--ink`
tabular right. No fill/border/radius. At <768: horizontal 3-cell strip (labels above values) with 1 px top and
bottom rules; `Skills` shows `AUTO` in Automatic mode. No live-region spam on typing.

### 3.3 `ScopePresets` (§01 content, after the interests composer)

**Data (exact; writes only the real fields `difficulty` + `duration_weeks` + suggested notes):**

| # | Label | Weeks | Difficulty | Suggested note |
|---|---|---|---|---|
| 01 | Solo capstone | 16 | medium | "I want a project I can finish alone, with a clear weekly build order." |
| 02 | Hackathon sprint | 4 | high | "I need a tight, demoable build with the sharpest scope in four weeks." |
| 03 | Research prototype | 24 | advanced | "I want a technically deep prototype with room for evaluation and a write-up." |

**Anatomy:** `<div class="if-presets" role="radiogroup" aria-label="Scope preset">` → three `<label class="if-preset">`
each containing a visually hidden `<input type="radio" name="if-scope-preset">`, numeral `01` (11/600 tabular
`--forest`), name (15/600 `--ink`), meta plate `16 weeks · Medium` (12/500 `--muted-forest`), and an 18 px radio
circle at the right (checked = forest fill + warm-white pip).

**Dimensions:** row 56 px (48 px <768), padding-inline 12, 1 px `--rule` between rows; selected row
`background: var(--pale-sage); border-color: var(--forest)` (1 px full border, no left strip); hover
`--wash-hover`; focus ring 2 px `--forest` offset 1 on the row (`:has(input:focus-visible)`); whole row is the
44 px+ hit target.

**Behaviour (no questions left for the engineer):**
1. Applying a preset sets `duration_weeks` and `difficulty`; if the current mode is `automatic`, it also sets
   `mode: "customized"` (because Automatic is fixed medium/12) and announces
   "Preset applied: Solo capstone — 16 weeks, medium. Switched to Customized."
2. Notes: fill the suggested note **only if** the notes field is empty, or currently equals another preset's
   suggested note; otherwise never clobber. The announcement states which happened:
   "Suggested note added — edit freely." / "Your notes were kept."
3. Selected state is **derived**, not stored: `weeks === preset.weeks && difficulty === preset.difficulty`.
   Editing weeks/difficulty clears it honestly.
4. One `role="status"` region per section (shared with KeyVault); do not create a second alert.

**Forbidden:** three equal cards (they are ruled radio rows), a "Top pick" emphasis, applying a note over typed
text, a preset that silently changes mode without announcing it.

### 3.4 `NotesBrief` (§01 content, after presets)

`Field` wrapper: label "Notes for the advisor", hint "Optional — passed verbatim into the advisor prompt. Use it
for scope, must-haves, exclusions.", textarea `min-height: 96px` (88 <768), `max-height: 240px`,
`resize: vertical`, `--fs-body` 16 px (prevents iOS zoom), `--r-xs`, `--pad-control-x`, `--border-control`;
counter in the label row right: `N / 1,000` 11/600 tabular `--muted-forest`, switching to `--warning-ink` at
≥900; `maxlength="1000"`; `aria-describedby` = hint + counter; a visually hidden `role="status"` announces only at
900 and 1,000, not per keystroke. No error state beyond the cap; no auto-save.

### 3.5 §02 `Practice` (existing `TechPalette`/`TechChip`/`SkillSummary`/`PreferenceControls`)

- **Automatic state** — content is a ruled 72 px row: plate `AUTOMATIC`, text "The engine chooses the stack;
  medium difficulty, 12 weeks.", `Button variant="secondary" size="md"` "Choose stack & constraints" → sets
  `mode: "customized"` and moves focus to the §02 h2 (`tabIndex={-1}`, announce via the section status region).
  The numbered section always renders — numbering never skips.
- **Customized state** — margin `SkillSummary`, de-carded: no background, no border, no radius, no shadow; plate
  `CHOSEN` + count `N / 54`; specimen labels 28 px with 14 px `X` remove; `Clear all` ghost `sm`; sticky
  `top: 24px` ≥1024; max-height 40vh internal scroll. Content: `TechPalette` unchanged except **category label
  above its chips** (plate 11/600/0.12em `--muted-forest`, `margin-bottom: 8px`; chips 8 px gap, 30 px/44 coarse);
  then `PreferenceControls` (difficulty `SegmentedControl` + weeks `Field`, 1–52) unchanged. No count control.

**Forbidden:** the `Chosen` block regaining card styling; chips with two different selected treatments; hiding the
palette behind a modal.

### 3.6 `EngineStatusBand` (§03 content, first object; the memorable moment)

**Anatomy:** `<div class="if-engineplate" role="group" aria-label="Engine status">` → 56 px `NVIDIA` stamp tile
(11/700/0.14em) + three cells:

| Cell | Label | Value |
|---|---|---|
| KEY | `KEY` | `Stored · tested` / `Stored · untested` / `Not stored` |
| MODEL | `MODEL` | `Ultra 550B` + id tail in mono 11 px (`…550b-a55b`) |
| STATE | `STATE` | 8 px lamp + word: `PRIMED` / `MANAGED` / `UNTESTED` / `TESTING` / `INVALID` |

**Dimensions:** height 76 px (auto at ≤1199 if values wrap); content width 608/538/428; 1 px `--rule`; grid
`56px minmax(0,1fr) minmax(0,1.05fr) minmax(0,1.15fr)`; vertical hairlines between cells; cell padding 12/14.
Labels 11/600/0.14em uppercase; values 13/600 tabular; sub-line 11/500. **No pill, no radius > 4 px.**

**States (colour + word, never colour alone):**

| State | Ground | Tile | State cell | Meaning / copy |
|---|---|---|---|---|
| `managed` | `--surface-sheet` | pale-sage, forest ink | idle lamp + `MANAGED` | no key: the server pool answers. Sub-line "Add a key to run on your model." |
| `untested` | `--surface-sheet` | pale-sage | warning lamp + `UNTESTED` | saved but never verified: "Test to confirm before a long run." |
| `testing` | `--surface-sheet` | pale-sage | pulse lamp + `TESTING` | Test result pending (functional pulse, 1200 ms, reduced-motion static). |
| `armed` | **`--surface-emphasis` forest** | pale-sage tile, forest ink | pale-sage lamp + `PRIMED` warm-white | saved + verified; cells' labels `--soft-sage` (5.77:1), values `--ink-on-emphasis`. |
| `invalid` | `--surface-sheet` | pale-sage | error lamp + `INVALID` | rejected key: "The server pool will answer instead." state word `--error-ink`. |

**Motion:** armed transition = background-color/color 200 ms `--ease-out`; no size/position change; tile colors
140 ms. **a11y:** the group label and each cell have a visible text label; the band is not a live region (the
KeyVault result owns the announcement) — no double speech. **Copy rule:** the band never claims the user's key
answered a run; it states the engine source only.

### 3.7 `EngineContract` (margin, §03)

Plate `REQUEST` + six rows (`Model`, `Temperature`, `Top-p`, `Max tokens`, `Thinking`, `Notes`). Label 11/500
`--muted-forest`, value 12/600 `--ink` tabular; model value mono 11 px `--font-code` with `overflow-wrap:
anywhere`; rows separated by 1 px `--rule`, 8 px block padding; no fill/radius. It is **read-only** and updates
live from the controls; `aria-label="Request contract"`. This is the "what the engine receives" print-out;
it never shows the raw key. Hidden <768 (the plate shows model/state; controls show values).

### 3.8 `KeyVault` (§03 content)

**Anatomy:**

```
┌ NVIDIA API key                                      nvapi-…   64 chars ┐   header row (h3 18/600 + format plate mono 11 + counter 11)
│ [••••••••••••••••••••••••••••••••••••••••] [Eye]   [ Save key ]        │   field row 44 px; eye 32/44 hit inside
│ [ Test key ]  [ Forget ]                       [ Stored · saved 2 Dec, 03:51 ] │   action row 32 px + stored chip
│ ✓ Valid — 12 models available · Ultra 550B present                     │   24 px status line (always reserved)
│ ── HOW THIS KEY IS HANDLED ──────────────────────────────────────────  │
│ Stored   In this browser only (localStorage), and only after Save key.  │   4 ruled rows, label 12/500 forest, value 13/1.5 muted-ink
│ Sent     To this app's server, then integrate.api.nvidia.com. Never in the URL. │
│ Kept     Never written to the repository, the logs, or the project documents.    │
│ Removed  Forget deletes it here. Generation still works on the server's engine.  │
└─────────────────────────────────────────────────────────────────────────┘
```

**Dimensions:** block is 1 px `--rule` top and bottom, no fill, radius 0; header 28 px; field 44 px; action row
height 32 (desktop) / 44 (coarse); status line **always reserves 24 px** (no layout shift when a result appears);
explanation block margin-top 16, padding-top 16, 1 px top rule, 4 rows × 36 px. Total ≈ 360 px desktop.
Input: `type="password"`, `autocomplete="off"`, `spellcheck="false"`, `name="nvidia-api-key"`, placeholder
`nvapi-…` (format only — never a masked value), right padding 44 for the eye. Eye: `IconButton` 32 visual, 44 hit
(`aria-label` "Show key"/"Hide key", `aria-pressed`, `Eye`/`EyeOff` 16). Save = `Button variant="secondary"
size="md"` 40 px, min-width 112, `Save` 16. Test = secondary `sm` 32, `KeyRound` 14? no — `ShieldCheck` 14
("Test key"). Forget = `danger` `sm`. Stored chip = `StatusPill tone="live" label="Stored"` + text
"saved 2 Dec, 03:51" 13/500 `--muted-forest` + "this browser only" 12/500.

**Storage (exact):** `localStorage["ideaforge.nvidia.key"] = JSON.stringify({ key, savedAt })`, `savedAt` = epoch
ms. Read once on mount; a malformed value is treated as "no key stored" and is **not** overwritten until Save.
Never write the key anywhere else (no sessionStorage, no URL, no console, no DOM attribute except the password
input's value).

**Validation:** trimmed length ≥ 20 and `/^[A-Za-z0-9._-]+$/`. Inline error only after blur or a Save attempt:
"Keys start with nvapi- and use at least 20 letters, numbers, dots, dashes or underscores." Dot/dash/underscore
allowed; spaces and quotes rejected. Counter = trimmed characters. **Save is disabled until the draft is valid
and differs from the stored key.** Test is disabled unless the draft (or stored key) is valid.

**States:**

| State | Field | Buttons | Status line |
|---|---|---|---|
| `empty` | empty | Save disabled; Test disabled (no valid value); Forget hidden | "No key stored. Generate uses the server's managed engine." |
| `dirty-invalid` | typed invalid | Save disabled; Test disabled | after blur: inline error, `aria-invalid`, `aria-describedby` |
| `dirty-valid` | typed valid | Save enabled; Test enabled; Forget as stored state allows | "Unsaved changes — press Save key to store." |
| `unchanged-saved` | stored key loaded masked | Save disabled; Test enabled; Forget enabled | `Stored` badge + saved-at |
| `saving` | — | Save `aria-busy` (synchronous, so no visible spinner longer than a frame) | — |
| `saved` | stored | Save disabled; focus moves to the stored chip (`tabIndex={-1}`) | "Saved in this browser · 03:51" (`role="status"`) |
| `save-error` | dirty | Save enabled again | `role="alert"` "Could not save — browser storage is unavailable. Generation still works without it." |
| `testing` | — | Test `loading`, statusText "Testing…" | `aria-busy` status "Testing the key against NVIDIA…" (functional 2 px sliding rule allowed, 1100 ms) |
| `valid` | — | Test enabled again | success icon + "Valid — 12 models available · Ultra 550B present" (`role="status"`; models_count from API) |
| `invalid` | — | Test enabled | `role="alert"` "NVIDIA rejected this key (invalid_key). Check it and try again." |
| `unreachable` | — | Test enabled | warning "Could not reach NVIDIA — check your connection and try again." |
| `forbidden` | — | Test enabled | error "This key is not allowed to use the selected model (forbidden)." |
| `revealed` | `type=text` | Eye `aria-pressed` | text is never selected/copied automatically; Escape re-masks; blur re-masks |

**Behaviour:** typing never saves and never calls the API. Save is the only commit path. Test uses the current
draft when valid, else the stored key; it never infers success from Save and never marks a saved key valid.
Forget opens the existing `Dialog` ("Remove your NVIDIA key from this browser? Server-engine generation keeps
working." Cancel / Remove, focus on Cancel, Escape closes, focus restored to Forget); on confirm, remove and
show "Key removed from this browser." (`role="status"`). Changing the field after a Test clears the result to
`untouched` (a test result belongs to the exact key it tested; keep the tested key's masked tail in the result
copy if a new draft differs: "Last test: …3f2a valid"). No toast (A7).

**Keyboard/a11y:** label via `Field` (`<label for>`); Tab order field → eye → Save → Test → Forget; Enter in the
field does **nothing** (no implicit save/submit); Space/Enter on Save commits; the eye is icon-only but labelled;
the result line is the only live region; the stored chip is real text, not `title`; the explanation is visible
body text, never a tooltip. Coarse pointer: eye 44, buttons 44, field 44.

**Forbidden:** auto-save on input/blur; test-on-save; success inferred from saving; showing the key in `title`,
`aria-label`, URL, toast or console; a "remember me" checkbox; disabling Generate because no key exists; a masked
value used as the placeholder; a copy-key button.

### 3.9 `ModelDeck` (§03 content)

**Anatomy:** `<div class="if-modeldeck" role="radiogroup" aria-labelledby="if-models-label">` → two
`<label class="if-modelcard">` wrappers each containing a visually hidden native `<input type="radio">`; then
`<div class="if-modeldeck__more">` disclosure (custom model) outside the group.

Card content: top row = 18 px radio circle + title (15–16/600) + `DEFAULT` square plate (11/600, forest fill,
warm-white text, radius 2); **params/active micro-ledger** = two ruled cells side by side — plate `TOTAL`
`550B` and plate `ACTIVE` `55B` (11/600 uppercase labels + 13/600 tabular values; this replaces "badges", which
would be pills and are forbidden); mono id (11–12 px `--font-code`, `--muted-forest`, `overflow-wrap: anywhere`);
rationale (13/1.5 `--muted-ink`, max 2 lines at 1440); footer = 8 px lamp + "Thinking" (12/500) + 11 px
`thinking` state word (`on`).

**Dimensions:** 2-up grid `1fr 1fr`, gap 16 (≥1200); stacked <1200; card min-height 164 (auto when stacked),
padding 16, 1 px `--border-control`, radius `--r-sm`, `--surface-sheet`; selected: `--pale-sage` ground,
1 px `--forest` border, radio checked; hover `--wash-hover`; focus ring on the card via
`:has(input:focus-visible)`; 44 px hit target per card.

**Cards (copy is data from `GET /api/models`; the constants below are the expected payload):**

| Field | Ultra (default) | Super |
|---|---|---|
| Label | Nemotron 3 Ultra 550B | Nemotron 3 Super 120B |
| id | `nvidia/nemotron-3-ultra-550b-a55b` | `nvidia/nemotron-3-super-120b-a12b` |
| Params | 550B total · 55B active | 120B total · 12B active |
| Rationale | "Deepest reasoning of the two — best when the brief has ambiguous scope or a research angle." | "Faster and leaner — best for a tight sprint with a clear stack." |
| Badge | `DEFAULT` | — |
| Thinking | "Thinking" | "Thinking" |

**Data states:** `loading` → two static skeleton blocks matching card geometry (pale-sage, 1 px border, no
shimmer, `aria-busy` on the group); `error` → warning `Notice` "Model catalogue unavailable — using the server's
configured default." + `Button secondary sm` "Retry"; cards only render from real API data (never invented), and
the default id may come from `GET /api/health.nvidia_default_model` as a label while cards are unavailable.
**No model data is hardcoded as a live value; the spec table is the expected payload, not a substitute.**

**Custom-model disclosure (exact):** 44 px row, 1 px `--rule` top, `Button variant="ghost"` full width with
`ChevronDown` 16 (rotates 120 ms, `aria-expanded`, `aria-controls`): "Use a custom NVIDIA model". Expanded:
`Field` "Custom model id", hint "vendor/model — e.g. nvidia/nemotron-3-ultra-550b-a55b", input mono 13; regex
`^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$`; invalid error "Use the vendor/model form — letters, numbers, dot, dash and
one slash."; `Button secondary sm` "Use this model" applies: both radios become unchecked, the row becomes the
selected option (`--pale-sage` ground, `Check` 14, id in mono, "Clear" ghost sm) and the group announces
"Custom model selected: <id>". Clear restores the default Ultra. Layout opens instantly; content fades 140 ms
(no height animation); keyboard: disclosure → field → Use → Clear in DOM order.

**a11y:** native radios with `.if-sr-only` (not `display:none`), roving arrow keys inside the group, `aria-checked`;
the custom option is a separate control described by a status region; no color-only selection (radio + border +
ground + selected word in SR).

### 3.10 `EngineControls` (§03 content, below ModelDeck)

**Anatomy:** `<div class="if-enginecontrols">` → two slider rows (temperature, top-p) in a 2-up grid ≥768, then
max-token stepper + thinking switch in a 2-up row ≥768; then `Contract` summary line.

**Row anatomy:** label row (label 14/500 `--forest` left; value 14/600 `--ink` tabular right) → slider (32 px
hit area) → two-line explanation 13/1.5 `--muted-ink`, max `--measure-ui` (46ch).

**Slider:** native `<input type="range">`, `appearance: none`; track 2 px `--pale-sage`, filled portion 2 px
`--forest` drawn by `.if-range__fill` whose width is `var(--range-fill)` set inline as a **state value only**
(permitted inline style: a CSS custom property, never layout); ticks at 0/25/50/75/100 = 1 px × 6 px
`--border-stone` below the track; scale labels 0 / 0.5 / 1 / 1.5 / 2 (temperature) and 0 / 0.25 / 0.5 / 0.75 / 1
(top-p) at 11 px tabular `--muted-forest`; thumb 12 px square, forest fill, 2 px warm-white outline, no radius
except 2 px; `:focus-visible` outline 2 px forest offset 6 on the input; hover/focus track ink 140 ms; **no
transition on the fill width/thumb position** (1:1 dragging).

| Control | Range / step / default | Readout | aria-valuetext | Explanation (exact copy) |
|---|---|---|---|---|
| Temperature | 0–2 / 0.05 / 1 | `1.00` | "Temperature 1.00" | "Higher invents more variety; 1 is balanced. JSON adherence falls above 1.4." |
| Top-p | 0–1 / 0.01 / 0.95 | `0.95` | "Top-p 0.95" | "Caps the probability mass sampled. 0.95 keeps diversity without drift." |
| Max tokens | 256–16384 / 256 / 16384 | `16,384` | "Maximum tokens 16384" | "Reply budget, not idea count. 16,384 leaves room for reasoning plus the JSON." |
| Thinking | on / off, default on | `On` | — | "Nemotron reasons before answering. On gives better ranked ideas; off is faster." |

**Max-token stepper:** label + `IconButton` 36/44 hit `Minus` + number input 84 px (`type="number" min=256
max=16384 step=256`, 14/600 tabular, `aria-label="Maximum tokens"`) + `IconButton` `Plus`; clamp on blur and
Enter; `−` disabled at 256, `+` disabled at 16,384; no counting animation.

**Thinking switch:** `role="switch"` native checkbox (sr-only) + 40×22 px track (radius 2, forest when on,
pale-sage + 1 px `--border-control` when off) + 18 px square knob (forest→warm-white); label "Reasoning
(thinking)"; focus ring on the track via `:focus-within`; Space toggles; `aria-checked`.

**Contract summary:** 1 px top rule, padding-top 12; plate `CONTRACT` (11/600) + `temp 1.00 · top-p 0.95 ·
max 16,384 · thinking on` (13/500 tabular, `--muted-forest`). Not interactive.

**Stale semantics (shared with RunCard):** a generation snapshot stores `{profile, engine}`. Any change to
interests/skills/difficulty/weeks/notes/model/temperature/top-p/max-tokens/thinking makes the current result
**stale**; saving/forgetting a key does not (identity only, results unaffected). Stale shows the RunCard block
(§3.1) and the existing Ideas stale badge; there is no per-control badge.

**Forbidden:** CSS gradient fills, `accent-color` styling that breaks the palette, disabled controls leaning on
placeholder text, animating values/counts, hiding explanations in tooltips, sliders without keyboard support.

### 3.11 `LogicPipeline` (§04 content)

Five `<li>` steps in an `<ol>`; step grid `32px | minmax(0,1fr) | 88px` (lamp + state word to the right; at
<768 the lamp/state wraps under the numeral row). Step: 20 px block padding, 1 px `--rule` top, last 1 px bottom.
Numeral `01`–`05` 11/600 tabular `--forest`; title 15/600 `--ink`; explanation 14/1.55 `--ink` (max 66ch); live
line 13/500 `--forest` tabular on `--pale-sage` inset? No inset — plain text with a 1 px top rule after the
explanation, padding-top 8.

**Lamp anatomy:** 10×10 px square (radius 2, no circle):
`idle` = transparent + 1 px `--border-control`; `active` = `--forest` fill, functional pulse opacity 1→.45
(1200 ms, reduced-motion static); `done` = `--forest` fill; `error` = `--error` fill. **Every lamp is paired with
a visible word** (`Waiting` / `Running` / `Done` / `Failed`); the lamp itself is `aria-hidden`; state words are the
accessible signal. One section-level `role="status"` announces only step transitions ("Engine step running",
"Guard complete — 3 ideas kept"), never per lamp.

| # | Title | Explanation (exact copy, adapted from `10` §2.3 with real values) |
|---|---|---|
| 01 | Profile | "Your brief is read: interests, skills, notes, difficulty and horizon. Exactly three ideas are requested — never more." Live: "3 interests · 4 technologies · 210 notes chars · medium · 16 weeks" |
| 02 | Prompt | "One system contract asks for a single JSON object with `ideas[]` and fixed keys; your brief is the user block. Notes are passed verbatim." |
| 03 | Engine | "Your saved key and model come first (thinking on, temperature, top-p, max tokens). Then the server's managed pool. 45 s per attempt, 3 attempts, provider cooldowns; if all fail the deterministic fallback answers — and the UI says so." Live chain rows: `01 Your key · Ultra 550B` (rendered muted with "not stored" when absent) / `02 Server pool` / `03 Deterministic fallback`. |
| 04 | Guard | "The reply is extracted (direct JSON → fenced → balanced braces), then sanitised: title required, difficulty normalised, lists coerced, title capped at 255. Unusable ideas are discarded and counted honestly." Live: "returned 3 · discarded 0" |
| 05 | Rank | "Score = 0.4 × model_score + 1.2 × matched_interests + 0.8 × matched_skills. Bands: weak, moderate, strong, excellent; ties go to the higher model score. The payload shows the band, never the raw score." |

**JSON shape block (mono, pale-sage ground, 1 px `--rule`, radius `--r-xs`, padding 16, 13 px/1.7,**
`overflow-x:auto`, `tabindex="0"` when scrollable, `role="group" aria-label="Expected JSON shape"`):

```json
{
  "ideas": [
    {
      "title": "string",
      "domain": "string",
      "summary": "string",
      "why_fits": "string",
      "difficulty": "low | beginner | medium | high | advanced",
      "duration_weeks": 1,
      "features": ["string"],
      "stack": ["string"],
      "skills_used": ["string"],
      "roadmap": ["string"]
    }
  ]
}
```

**Formula block** (same ground/geometry, `role="group" aria-label="Scoring formula"`):

```
score = (0.4 × model_score) + (1.2 × matched_interests) + (0.8 × matched_skills)
bands = weak | moderate | strong | excellent      ties → higher model_score
```

**State machines:** `idle` → all lamps idle, steps 1–2 show current brief counts, engine chain shows the current
configuration, receipt says "No run yet". `loading` → profile/prompt done, engine active, guard/rank idle (no fake
sequencing; run starts on the real request). `ready` → all done, live values from the response. `error` → engine
error, guard/rank idle, receipt source "—", an inline line "Last run failed — see the generation bar." (the bar owns
the message). Lamps never animate on a timer; no artificial delays; no fake elapsed. **Motion may never gate
content**; the section is fully informative when idle.

### 3.12 `GenerationReceipt` (§04 content, after the pipeline)

Plate `RECEIPT` + 8 ruled label/value rows: `Source` (LLM / Template fallback — word + lamp), `Provider`,
`Model` (mono), `Thinking`, `Elapsed` (`8,412 ms`), `Requested` (3), `Returned` (n), `Discarded` (n). Values from
the API response (`engine` + generation envelope); missing = "—". Fallback row uses warning ink and the exact word
"fallback" — never presented as a live model. Idle: "No run in this session yet. Values appear here after your
first generation." Loading: "Composing…" in the elapsed row (`aria-busy` on the receipt). Two-column ruled list,
1 px rules, label 12/500 `--muted-forest`, value 13/600 `--ink` tabular, mono only for provider/model. Not a card
(no fill/radius).

### 3.13 `IdeaReceiptStrip` (Ideas view header)

Purpose: carry the same honesty onto Ideas. One ruled strip directly under the 2 px header rule, above
`FallbackNotice`: full content width, 44 px, 1 px top/bottom `--rule`, no fill, three cells separated by 1 px
vertical rules: `ENGINE` (model id mono + `thinking on`), `SHEETS` (`3 / 3 returned · 0 discarded`), `TIME`
(`8,412 ms`). Fallback: first cell reads `TEMPLATE FALLBACK` with a warning lamp and the provider cell says
"deterministic". Hidden while idle/loading; renders only from a ready generation. <768: 2-column grid (3 cells →
2 rows); never horizontal page scroll; model id wraps. `aria-label="Generation receipt"`; no second source pill
duplicated in the toolbar/header beyond the existing status pill.

### 3.14 `GenerateBar` changes (existing component)

Geometry unchanged (74 px desktop, 66 px mobile, sticky; one primary). Summary becomes
`"3 sheets · {difficulty} · {weeks} · {model short}"` (e.g. "3 sheets · Medium · 16 weeks · Ultra 550B") and at
<768 remains hidden. Hint copy changes to "Exactly three, ranked by fit." (remove the obsolete "No key or model to
choose."). Status/error/loading behaviour unchanged; no key/model controls in the bar; no second primary.

### 3.15 Hero changes (`AtelierHero`)

- `h1`: **"Set the brief. Read the engine."** (72 px, 2 lines at 1440; ≤3 lines at 360) — replaces the generic
  slogan; names the mechanism.
- Lead: **"One brief. Three ranked sheets. Every parameter, guard and rank in plain sight."** (56ch measure;
  ≤2 lines at 390).
- `ModeSwitch` stays in the hero (below the lead, 320 px wide desktop / full width mobile) with the existing
  Automatic/Customized copy.
- `AtelierIndex` (new, static): four ruled cells `01 BRIEF · 02 PRACTICE · 03 ENGINE · 04 LOGIC`, 44 px tall,
  1 px top rule, numerals 11/600 forest, labels 14/500 ink, hidden <768 (tabs carry numbering there). Not links —
  no hash changes (hash routing must not be disturbed).

### 3.16 Consolidated keyboard, focus order and announcement contract

DOM order is task order; visual column order never dictates tab order. The rail (`RunCard`) is placed **after**
`.if-atelier__main` in the DOM (visually grid-column 10–13) so its only control (`Regenerate`) is reached late; the
`GenerateBar` follows the frame. Margin marginalia (`BriefIndex`, `EngineContract`, `PipelineIndex`) contain **no
focusables**.

**Atelier tab path (≥1024 and identical below 1024):** skip link → rail (6 items) → `h1` (`tabIndex={-1}`) →
`ModeSwitch` options (roving) → §01 preset radios (roving; Arrow/Home/End, Space/Enter selects) → interests field →
interest token remove buttons → interest suggestions → notes textarea → §02 [Customized only] technology chips
(roving within a category, wrap across categories) → chosen-summary removes → "Clear all" → difficulty segmented
(roving) → weeks field → §03 key field → eye (Space toggles) → Save → Test → Forget → model radios (roving) →
custom-model disclosure → custom field → "Use this model" → "Clear" → temperature slider → top-p slider →
max-token number input → − → + → thinking switch → §04 (static; JSON/formula blocks get one tab stop only when
they scroll) → `Generate three ideas` → `RunCard` `Regenerate` (only when stale).

**Ideas:** title link 01 → Open 01 → … → title 03 → Open 03. The receipt strip contains no focusables.

**Announcements (exactly one live region per concern):** generation state → `role="status"` in `GenerateBar`;
generation errors → `role="alert"` in `GenerateBar` (once); key Save/Forget/Test → KeyVault's single status/alert
line; preset application → §01 `role="status"`; custom-model selection → ModelDeck `role="status"`; stale
appearance → RunCard `role="status"`; logic step transitions → §04 `role="status"`; copy/download confirmations →
existing toast on other views only. No live region announces per-keystroke counters or slider movement (the
controls' own `aria-valuetext` covers them).

**A11y floor:** one `<h1>`; labelled inputs (`Field` wiring, `aria-invalid`/`aria-describedby`); `role=radiogroup`
with roving tabindex for presets/model/difficulty; `role=switch` for thinking; visible 2 px forest `:focus-visible`
ring offset 2 (inset warm-white on forest) — never clipped by `overflow: hidden` ancestors; ≥44 px targets on coarse
pointers (eye, key actions, presets, chips, stepper, toggle, model cards); colour is never the only state signal
(every lamp/plate has a word); Escape re-masks a revealed key and closes the Forget dialog (focus restored);
no focus or content behind the sticky bar at any width (existing `scroll-padding-bottom` rule).

### 3.17 Forbidden shortcuts (a defect each — QA may grep the source and the render)

1. No pill-shaped badge, chip, toggle or tab. `DEFAULT`, `STALE`, `PRIMED`, `MANAGED`, `INVALID` are square 2 px
   plates; `StatusPill` remains the only 999 px element and only for status dots.
2. No gradient of any kind (slider fill, plate, tile, text). Slider fill is a solid 2 px forest bar via
   `--range-fill`; a `linear-gradient` or `accent-color` shortcut is a failure.
3. No purple/blue/neon/glass/blur; no new hue; no hex outside the tokens.
4. No 10 px-radius card for `RunCard`, `KeyVault`, `ModelDeck`, `EngineControls`, `LogicPipeline`, receipts —
   4 px sheet/0 px ruled block only; no floating card with shadow inside the ledger rail.
5. No auto-save, no save-on-blur, no test-on-save, no success inferred from Save, no fake `valid`, no test result
   inferred from a previous key; no "remember me" checkbox; no copy-key button.
6. No key material in URL, `title`, tooltip, `aria-label`, console, toast, query string or any DOM attribute other
   than the password input value; no masked value as the placeholder.
7. No disabling `Generate` because no key is stored; no blocking generation; no hiding the key explanation behind a
   tooltip (it is visible text).
8. No fabricated model list/params/ids/counts/elapsed; from `/api/models` and the response only; fallback is named.
9. No artificial progress: no timed lamp sequence, no fake question/guard animation, no counting/tweening numbers,
   no typewriter JSON, no line-by-line formula highlight; lamps follow real state and may complete instantly.
10. No layout/size/top/left/filter animations, no height-animated disclosure, no smooth-scroll for section jumps,
    no parallax/floating/looping decoration (only the two allowed functional loops).
11. No `opacity`-only disabled state, no colour-only state, no `display:none` for a gated/locked reason that should
    be explained (the mobile disclosures use `hidden` **only** for content whose summary line states what is
    collapsed).
12. No kicker/eyebrow above a heading, no skipped section numbers, no "01 · STEP" labels as decoration; no
    left-border accent strip; no dashed empty state; no nested cards; no second primary button.
13. No inline `style` for layout; the only permitted inline style is the slider's `--range-fill` custom property
    (a state value) — never `width`/`height`/`top`/`left`.
14. No changes to other views' composition; the only cross-view addition is `IdeaReceiptStrip`.

---

## 4. Responsive layout (six mandated widths)

| | **1440** | **1280** | **1024** | **768** | **390** | **360** |
|---|---|---|---|---|---|---|
| Shell | rail 84 | rail 84 | rail 84 | bottom nav | bottom nav | bottom nav |
| Pad page | 48 | 48 | 32 | 32 | 20 | 16 |
| Atelier main | 924 | 819 | 652 | 704 (8-col) | 350 (4-col) | 328 |
| Rail / RunCard | 292 sticky | 257 sticky | 204 sticky | — | — | — |
| Margin : content | 292 : 608 | 257 : 538 | 204 : 428 | 164 : 524 | dissolved | dissolved |
| Hero | h1 72px 2 lines + lead + mode + index | h1 61px | h1 61px, main 652 | h1 clamp mid, index hidden | h1 2.9rem 3 lines, lead ≤2 lines | same, 3 lines |
| §01 Brief | interests → presets (56) → notes | same | same | presets 48 | presets 48, notes 88 | same |
| §02 Practice | margin chosen + 9-row palette + constraints | same | category label above chips | chosen strip above palette | chosen strip, palette full width | same |
| §03 Engine | plate 3 cells → KeyVault → ModelDeck 2-up → controls | same | plate wraps, ModelDeck stacked, controls stacked | plate 2-row, ModelDeck stacked | **collapsed disclosure**, plate compact 2×2, KeyVault stacked actions | same |
| §04 Logic | 5 steps + JSON/formula + receipt | same | same | same | **collapsed disclosure**, blocks scroll internally | same |
| RunStrip | — | — | — | in flow above bar, 4 cells | in flow above bar, 2×2 | same |
| Generate bar | 74 sticky bottom 24 | 74 | 74 | 74 | 66 sticky above nav | 66 |
| Model cards | 2-up | 2-up | stacked | stacked | stacked | stacked |
| Sliders | 2-up | 2-up | stacked | 2-up | stacked | stacked |
| Sticky | RunCard + SkillSummary + bar | same | RunCard + SkillSummary + bar | bar only | bar only | bar only |

**Sticky map (Atelier only):** `RunCard` sticky `top: 24px` ≥1024; `SkillSummary` sticky `top: 24px` ≥1024;
`GenerateBar` sticky `bottom: 24px` ≥1024 / `calc(var(--nav-h) + 12px + env(safe-area-inset-bottom))` <1024.
Nothing else sticks. No two sticky elements share an edge; the bar's right end may pass under the rail column only
at ≥1024 where the rail card is capped (`max-height` above) — never overlapping.

**Mobile disclosure pattern (exact):** below 768, `§03` and `§04` render a 44 px disclosure row between the h2 and
the content: an `IconButton`-sized `Button variant="ghost"` with `ChevronDown` 16, label "Show engine" / "Hide
engine" (`aria-expanded`, `aria-controls`), plus a 13/500 summary line in the row ("Key not stored · Ultra 550B ·
thinking on" / "5 steps · no run yet"). Content is `hidden` when collapsed; opening is instant (no height
animation), content opacity 140 ms; focus stays on the toggle; no auto-expand, no nested disclosure. The numbered
rule and tab are always visible, so the page still reads as four sections.

**Phone composition rule (fixes F6):** at 390 the first data entry (interests) must sit above the sticky bar at
scroll 0; hero copy is capped at h1 3 lines + lead 2 lines; presets are 48 px rows after the interests field;
RunStrip is at the end. The GenerateBar summary line stays hidden below 768.

---

## 5. Motion handoff (tokens from `02` §9 only)

| Trigger | Change | Timing | Notes |
|---|---|---|---|
| Route to Atelier | hero + RunCard fade/translateY(8→0) | `--dur-reveal` `--ease-emphasis` | one authored reveal; sections 01–04 stagger `--stagger-step` (≤`--stagger-max-ms`) opacity only |
| Engine arm (valid test result) | plate ground/ink warm-white ↔ forest; tile invert | 200 ms `--ease-out` (colour only) | no size/position shift; status word cross-fades |
| Lamp state change | background/opacity | 140 ms `--ease-out` | active lamp pulse 1200 ms (functional, allowed); `done` static |
| Key test | result line opacity; button loading spinner | `--dur-base`; 1100 ms functional loop | result row is pre-reserved (24 px) — no layout shift |
| Model select / preset select / chip select | ground + border + colour | 140 ms `--ease-out` | check/radio pip 80 ms |
| Stale block appears | opacity only | 200 ms `--ease-out` | no movement |
| Disclosure open | content opacity; chevron rotate | 140 ms; 120 ms | layout is instant, never animated |
| Slider drag | fill/thumb follow the pointer | **no transition** | keyboard/click changes snap; no width animation |
| Stepper / counter values | text updates instantly | 0 | no counting/tweening; text metrics never animate |
| Toggle | track/knob colour | 140 ms | no bounce |
| Focus ring | appears instantly | 0 | never animated, never clipped |
| Bar status / loading rule | existing tokens | unchanged | reduced-motion: rule stops, word stays |

**Must be still:** the paper edge, the filing tabs, all numerals, the JSON/formula blocks (no typewriter, no
line-by-line highlight), idle lamps (no decorative pulse), the hero, the rail (no parallax/float), the bar.
No infinite loops beyond the two functional ones already allowed. `prefers-reduced-motion` disables all of the
above (final state immediately, no transforms, no smooth scrolling); content is never opacity-gated.

---

## 6. Self-scoring (predicted, design-director rubric)

| Component | Predicted | Why it clears the bar |
|---|---|---|
| `RunCard` | **9.2** | Only view with a persistent paper-stacked spec sheet; live 6-row readout; exact 3-zone geometry; de-cards M9; stale action where the user is. |
| `EngineStatusBand` | **9.5** | The one memorable moment: earned forest stamp, vendor tile, lamps + words, 5 honest states, no fake success. Unmistakable instrument. |
| `KeyVault` | **9.2** | Explicit Save-only commit, 10 honest states, masked + reveal, storage/send/keep/remove explanation in visible text, reserved result line, no toast collision. |
| `ModelDeck` | **9.1** | Real ids in mono, params/active numbers, DEFAULT plate not pill, radio cards not generic, custom disclosure, API-real data with honest error state. |
| `EngineControls` | **9.0** | Custom square-thumb sliders with ticks/readouts/no gradient, stepper, switch; each control explains its effect; contract line; stale semantics defined. |
| `ScopePresets` | **9.0** | Three ruled radio rows (not cards), real weeks/difficulty, derived selected state, note-clobber rule, announced application. |
| `NotesBrief` | **8.8** | Simple but correct: counter, verbatim-prompt hint, no fake validation; earns its place through the contract/JSON interplay. |
| `BriefIndex` | **8.8** | The margin finally has a job; live counts; plain marginalia; strips down on mobile. |
| `LogicPipeline` | **9.4** | 5 real steps, live values, square lamps + words, chain order, extraction/guard explanation, formula + JSON blocks, honest idle. The "logic made visible" requirement, fully. |
| `GenerationReceipt` | **9.0** | Real provider/model/elapsed/counts; fallback named; idle honest; not a card. |
| `IdeaReceiptStrip` | **8.9** | Carries the receipt to Ideas; 3 cells, mono model id, fallback named; small surface, high trust value. |
| **Atelier overall** | **9.2 / 10** | Below. |

**Why the Atelier clears 9.** (1) Hierarchy: hero → four numbered bands → persistent rail → sticky action; the
eye always knows what is a heading, a control, a readout and a rule. (2) Density: the Automatic page goes from one
input/17 controls to four bands with a live rail, ~2,600–3,000 px of content at 1440 with a meaningful object
every ~250 px; no 500 px empty band remains, and the old 41 % inert width becomes marginalia + rail. (3) Craft
details: 8 px square lamps with words, ticked square-thumb sliders, tabular readouts, mono only for machine values,
one paper-stacked sheet, one earned forest surface, no rounded floating cards, no pills/gradients. (4) Instrument
character: the page prints a contract, a chain, a formula, a receipt and an engine stamp — it reads as a machine
you can audit, not a form you fill. (5) Logic made visible: requirements (c) and (d) of `10` are not described in
prose but laid out as section 04 with live values.

**v1 weakness → v2 fix:** F1 → four bands + engine/logic; F2 → marginalia + run-card rail (0 dead ledger zones);
F3 → mechanism-named h1/lead; F4 → palette keeps the catalogue but Automatic is now a composed summary, and the
engine/logic add a second density axis; F5 → mono machine values + tabular readouts + a stronger plate/meta
system; F6 → compact hero, 48 px presets, collapsed engine/logic, RunStrip near the bar; F7 → RunCard + engine
plate + receipt + logic live values; F8 → ruled blocks/4 px sheets, live marginalia, corrected bar hint.

**Why not 10:** the page is long (3k px at 1440, honest trade for depth); the number of readouts risks a
"dashboard of numbers" if the engineer adds any beyond this spec; the forest plate depends on a real verify
result and will look weaker in the managed state (mitigated by making managed a legitimate, explained state);
custom slider craft is implementation-sensitive (gradients/`accent-color` shortcuts are forbidden and will visibly
cheapen it if used).

---

## 7. Implementation contract (no questions left)

**New components** (`src/components/atelier/`): `RunCard.tsx` (renders `RunStrip` <1024 via CSS, not a second
component), `BriefIndex.tsx`, `ScopePresets.tsx`, `NotesBrief.tsx`, `EngineStatusBand.tsx`, `EngineContract.tsx`,
`KeyVault.tsx`, `ModelDeck.tsx`, `EngineControls.tsx`, `LogicPipeline.tsx`, `GenerationReceipt.tsx`.
**Ideas:** `IdeaReceiptStrip.tsx` in `src/components/ideas/` and place it in `IdeasView` under the header rule.
**Modified:** `AtelierView` (new frame + order + state wiring), `AtelierHero` (copy + index), `GenerateBar` (copy),
`SkillSummary` (de-card CSS), `views.css`/new `src/styles/atelier-v2.css` (import after views.css), `src/lib/api.ts`
(`getModels`, `verifyKey`; generate fields), `src/lib/workspace.ts` (profile `notes`, engine settings, key state,
snapshot/stale), `src/lib/nvidia.ts` (storage + validation helpers), `IdeasView` (strip).

**State additions:** `Profile.notes: string`; `EngineSettings { model: string; temperature: number; top_p: number;
max_tokens: number; enable_thinking: boolean }`; `KeyState { stored: boolean; savedAt: number | null; draft: string;
dirty: boolean; revealed: boolean; test: "idle"|"testing"|"valid"|"invalid"|"unreachable"|"forbidden"; modelsCount?:
number; testTail?: string }`; `ModelsState` async. `GeneratedResult` adds `engine:` echo and the `engine` snapshot
used (for stale). `isGenerationStale` compares profile **and** engine settings.

**API use:** `GET /api/models` (cards + default), `POST /api/nvidia/verify { api_key, model }` (Test only),
`GET /api/health` (`nvidia_default_model`, `nvidia_key_present` as server-status copy only), `POST /api/generate`
with `notes`, `nvidia_api_key` (only when a stored/draft key is used), `nvidia_model`, `temperature`, `top_p`,
`max_tokens`, `enable_thinking`. Never send the key unless a key is stored and generation is requested; never in a
query string/log. `engine` from the response drives the receipt. Unknown custom model ids are forwarded; provider
errors surface honestly through the existing error path.

**CSS class map** (`if-*` convention, one BEM block per component): `if-atelier__frame`, `if-atelier__main`,
`if-atelier__rail`, `if-runcard`, `if-runcard__row`, `if-runstrip`, `if-briefindex`, `if-presets`/`if-preset`,
`if-notesbrief`, `if-engineplate`, `if-engineplate__tile`, `if-engineplate__cell`, `if-contract`, `if-keyvault`,
`if-modeldeck`/`if-modelcard`, `if-enginecontrols`, `if-range`, `if-stepper`, `if-switch`, `if-logic`,
`if-logicstep`, `if-lamp`, `if-formula`, `if-json`, `if-receipt`, `if-receiptstrip`, `if-section--fold`.

**Order of work:** (1) frame/rail + hero copy; (2) §01 (index, presets, notes, section strip); (3) §02
automatic summary + de-card chosen; (4) §03 plate + key vault + model deck + controls + contract + disclosure;
(5) §04 pipeline + blocks + receipt + collapsible; (6) Ideas strip; (7) responsive passes 1440→360; (8) keyboard
and reduced-motion pass. Do not restyle other views.

**Definition of done for this design:** the acceptance checklist in `03` §11 still passes; plus: the first input
is visible at 390 without scrolling into the bar; the engine plate turns forest only after a valid Test; Save is
the only key-commit path; every lamp has a word; the receipt values match the API response; zero horizontal page
scroll at 1440/1280/1024/768/390/360; one `<h1>`; focus rings unclipped; no toast on Atelier.

---

## 8. Acceptance checklist (QA uses this; each item is pass/fail)

- [ ] Four numbered sections 01–04, tabs on the rules, numerals tabular, headings at col 3 of the inner grid.
- [ ] RunCard present and sticky ≥1024; `RunStrip` in flow above the bar <1024; no second sticky top element.
- [ ] KeyVault: typing causes no request and no storage write; Save disabled until valid+changed; Save persists
      `ideaforge.nvidia.key`; reload restores masked value + saved-at; Forget confirms and clears; Test states all
      render (idle/testing/valid/invalid/unreachable); explanation text visible; no toast on Atelier.
- [ ] ModelDeck: two radio cards with real ids in mono; DEFAULT plate (not pill); custom disclosure validates
      `vendor/model`; selecting custom clears the built-ins; API failure shows an honest notice, no invented models.
- [ ] EngineControls: sliders keyboard-operable with readout; stepper clamps 256–16384; thinking switch `role=switch`;
      each has two-line explanation; contract line matches the values; changing values marks a finished run stale.
- [ ] ScopePresets: three rows; selection sets weeks+difficulty; note rule respected; announced via `role=status`.
- [ ] Notes: 0/1,000 counter, verbatim hint, maxlength.
- [ ] EnginePlate: five states, word + lamp, forest only when verified; no double announcement.
- [ ] Logic: five steps, live values, lamps + state words, formula and JSON blocks, chain order, no fake sequencing.
- [ ] Receipt: source/provider/model/thinking/elapsed/counts from the API; fallback named; Ideas strip mirrors it.
- [ ] GenerateBar: 74/66 px, sticky, one primary, summary includes model; hint no longer says "No key or model".
- [ ] 390/360: §03/§04 collapsed by default; opening is instant; no height animation; focus never trapped; first
      interests field visible above the bar at scroll 0; no horizontal scroll.
- [ ] A11y: keyboard path, arrow keys in radio groups, Enter-in-key does not save, Escape re-masks, dialog trap,
      44 px coarse targets, `aria-invalid`/`aria-describedby` wired, ring visible everywhere.
- [ ] Motion: only §5 tokens; no gradient/width/height animation; reduced motion static; no decorative loop.

---

## 9. Copy deck (implement verbatim unless the engineer has a spelling/grammar reason to change)

Hero h1 "Set the brief. Read the engine." · lead "One brief. Three ranked sheets. Every parameter, guard and rank
in plain sight." · bar hint "Exactly three, ranked by fit." · §03 lead "The engine is a contract: key source,
model, and parameters. Nothing is sent until Generate." · §04 lead "The whole machine: brief → contract → engine →
guard → rank. Nothing hidden behind a spinner." · plate labels `NVIDIA`, `KEY`, `MODEL`, `STATE`, `REQUEST`,
`BRIEF`, `CHOSEN`, `CONTRACT`, `RECEIPT`, `RUN`, `DEFAULT`, `STALE`, `PRIMED`, `MANAGED`, `UNTESTED`, `INVALID`,
`TESTING`, `AUTOMATIC`, `SOLO CAPSTONE`, `HACKATHON SPRINT`, `RESEARCH PROTOTYPE` (plate labels ≤4 words, uppercase
metadata only). Everything else per §3.

---

## 10. Evidence index

| File | Content |
|---|---|
| `.design-review/design4/capture-v1.mjs` | read-only Playwright capture + measurement script |
| `.design-review/design4/v1-measure.json` | page heights, section/hero/card/bar boxes, gaps, interactive counts, widths |
| `.design-review/design4/v1-atelier-auto-1440.png` | Automatic baseline, full page (1,058 px) |
| `.design-review/design4/v1-atelier-auto-1440-viewport.png` | Automatic first viewport |
| `.design-review/design4/v1-atelier-custom-selected-1440.png` | Customized with 4 technologies, full page (2,200 px) |
| `.design-review/design4/v1-atelier-auto-1024.png` | 1024 baseline |
| `.design-review/design4/v1-atelier-auto-390-viewport.png` | 390 first viewport (bar over the input) |
| `.design-review/design4/v1-atelier-custom-390.png` | 390 customized, full page (2,938 px) |
| `.design-review/design4/v1-atelier-custom-1024.png` | 1024 customized |
```
