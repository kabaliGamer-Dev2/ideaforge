# 15 — Atelier v3: Visual Direction, Composition & Component Specs

**Owner:** Agent 2 (Design Director) · **Status:** authoritative for Atelier v3 appearance, composition,
component geometry, states, motion hand-off and acceptance · **Consumers:** Engineer (implementation),
Motion Engineer, QA.
**Requirements read:** `14-ATELIER-V3.md` (product contract — authoritative for features/API), `02-DESIGN-SYSTEM.md`,
`03-LAYOUT-SPEC.md`, `10-ATELIER-V2-SPEC.md`, `11-ATELIER-V2-VISUAL.md`, `12-ATELIER-V2-REVIEW.md`, and the shipped
source: `src/components/atelier/**`, `src/components/ideas/**`, `src/components/project/**`,
`src/components/documents/**`, `src/lib/{workspace,tech,models,docs,format,handoff,api,session,scope}.ts`,
`src/App.tsx`, `server/index.mjs` (v3 endpoints), `src/lib/types.ts` (v3 request fields).
**Baseline:** `bae207f` + the in-flight v3 backend work (uncommitted `lib/llm.ts`, `lib/prompt.ts`,
`server/index.mjs`, `src/lib/types.ts`, `src/lib/docs.ts`), inspected 2026-12-02.
**Evidence:** `.design-review/design7/` — fresh Playwright/Chromium captures at 1440/1024/390 (`measure7.json`,
`measure7c.json`) of the current v2 UI; `.design-review/design5/` — same committed baseline with a real LLM run
(`a2b-11` Ideas, `a2b-13` Project, `a2b-14` Documents, `a2b-20` mobile Ideas); `.design-review/design6/f3-*` —
v2 loading, logic and mobile states. Servers were not started/stopped; `src/**` was not edited. Where the live
provider did not answer inside the review window, layout evidence uses a **real captured fallback payload**
(`design6/fixture-generate.json`) and a synthetic five-document fixture; those files are marked `fixture` in §1
and the provenance is stated so no finding rests on invented data.

**Amendments this document makes to `02`/`03` (all deliberate; no other deviations are authorised):**

| # | Amendment | Reason |
|---|---|---|
| **A1** | The **Automatic/Customized** switch is retired. The Atelier always renders four sections: `01 BRIEF → 02 STACK → 03 ENGINE → 04 LOGIC`. Description, interests, difficulty and weeks live in `01`; languages/layers in `02`. | `14` R1: selections are **real request inputs**, so no mode may hide them; the v2 Automatic state contradicted R1 and left `02 PRACTICE` a stub (`12` D3). |
| **A2** | The 54-chip technology palette is **no longer the primary control**. It is **replaced** by Languages (12) + Full-stack layers (8) and **derived** back as an optional, collapsed *“Specific tools”* disclosure inside `02`, filtered by the selected layers — it still supplies `skills` for fit matching. Languages/layers are sent as their own request fields. | `14` R1 and §3.1; keeps the real payload contract and the fit chips while removing the 54-chip wall (`12` F4/D3). |
| **A3** | **Streaming happens in Ideas.** Pressing *Generate* routes to `#/ideas` immediately; the three labelled slots *are* the three final sheets in skeleton form, and the thinking console/phase rail sit in a composer band above them. | `14` R3/§3.2: the loading process must show the three labelled ideas with thinking; one workspace for loading→result removes a second, incompatible skeleton layout. |
| **A4** | Monospace is permitted for the **model reasoning console** (machine output) at 12 px/1.6 `--font-code`, in addition to v2 A2's machine values. Never for labels, headings or “technical” costume. | `14` R3 requires the streamed `reasoning_content` to read as machine output, not prose. |
| **A5** | Exactly **one placemark state marker per view** (Project header, Documents context rail) plus the placemark **action** on each of the three unplaced sheets. The action icon is an affordance; the marker is the state. | `14` R2/R3.3/§3.6 and `02` §7 (one icon = one meaning). |
| **A6** | On Ideas the title is **no longer a link**; each sheet has exactly **one action**: `Placemark this project` (MapPin), which selects the idea and routes to Project. | `14` §3.3 “a single ‘Placemark this project’ action”; prevents a second navigation path competing with the placemark. |
| **A7** | Documents: `DocumentNav` becomes the **request ledger** (five rows with `queued / generating / done / failed`, retry, sibling count); a full-width **context rail** sits above the workspace; generation is **one request per file, sequential**. | `14` R7/§3.5. The five documents are also the five requests, so one list is both navigation and queue truth. |
| **A8** | **Session persistence** (`sessionStorage`) is added for profile/description/languages/layers, the generation snapshot, the selected project, research, engine snapshot and generated files. Settings copy that says “the workspace itself is in-memory” is corrected. | `14` R8/§3.6; the old copy becomes false. |
| **A9** | The three idea sheets use **one shared frame** (identical title size, rank, metadata, action row) and three different **compositions** (dossier / ledger / build sheet). Equal weight is a rule, not a vibe: differences may not come from type hierarchy, elevation or emphasis plates. | `14` §3.3; answers `11` F4 / `12` D-ideas “identical sheets” without reintroducing a featured sheet. |

---

## 1. Critique of v2 against the v3 flows

### 1.1 What was measured (current UI, 2026-12-02)

| Probe | v2 measured value | Evidence |
|---|---|---|
| Atelier at rest, 1440 | page **3,544 px**, 3 sections (`01 BRIEF`, `02 ENGINE`, `03 LOGIC`); interests input at y **645**; the only free-text field is **“Notes for the advisor”** at y **1,051**, 96 px tall, 0/1,000, labelled *optional* | `design7/v3base-01`, `v3base-01b`, `measure7.json › atelier1440` |
| Atelier Customized, 1440 | page **4,802 px**; technology palette **958 px** tall = 9 category rows × **54 chips at 30 px** with one identical recipe; “Languages” is one 9-chip row inside that palette | `design7/v3base-02`, `v3base-02b`, `measure7.json › atelierCustom1440` |
| Atelier, 390 | page **2,234 px** (rest) / **3,674 px** (customized); palette **1,131 px**; sticky bar 66 px + bottom nav 64 px, no overlap | `design7/v3base-04`, `v3base-05`, `measure7.json › atelier390` |
| Generate pressed, 1440, in flight | bar text `Composing three sheets… (1s)` + a 2 px indeterminate rule + `Generating…` button + RunCard `Composing…`; **0 labelled slots, 0 thinking panel, 0 phase rail, 0 cancel**; the rest of the page is inert | `design7/v3base-06`, `v3base-06b`, `measure7.json › loading1440` |
| Ideas while composing, 1440 | 3 `SkeletonCard`s (`if-ideasheet--skeleton`), heights **157 px each**, only numerals inside; status line `Composing three sheets…`; no thinking, no slot states | `design7/v3base-07`, `measure7.json › loadingIdeas1440` |
| Ideas ready, 1440 | 3 sheets, identical grid `292 / 608 / 292`, identical zone order **margin → narrative → ledger**, identical structure `true`; action on every sheet `Open sheet`; **no placemark** anywhere | `design5/a2b-11-ideas-full-1440`, `measure7.json › ideas1440` |
| Project ready, 1440 | 8 sections, title block intact, **no placemark**, **no project description block**; §04 Stack is two flat chip tables (`Stack` 5 chips / `Skills used` empty) with no language/layer grouping | `design5/a2b-13-project-1440` |
| Documents before start, 1440 | one intro card (“Starter pack / Generate the five documents”) + `Generate starter pack`; no queue, no per-file states | `design5/a2b-14-documents-1440`, `design7/v3base-40` |
| Documents in flight | one request (`POST /api/project-files`), one generic `DocSkeleton` (nav 5 lines / preview 9 lines / handoff 4 lines), status `Generating five documents… requests can take a while; the server queues them.` | source `src/App.tsx › handleGenerateFiles`, `DocumentsView.tsx`; `design7/measure7c.json › documentsRequests` |
| Reload after a full run | `sessionStorage` holds only `ideaforge_session` (id) and, once the Atelier has been opened, `ideaforge.atelier.logic-open`; the workspace resets, the selection/research/documents are gone | source `src/lib/session.ts`, `workspace.ts`; `measure7c.json › persistence / afterReload` |
| Placemark | zero matches for `MapPin`/`placemark` in `src/**` and in the rendered DOM | grep; `measure7.json › hasPlacemark:false` |
| Language/layer selectors | zero `languages` / `layers` controls in the UI; the request type has the fields but no interface writes them | grep `src/**`; `measure7.json › hasLanguageSelector:false` |

### 1.2 The seven gaps (each is a requirement failure, not a taste note)

**G1 — The brief is a caption, not a description.** The Atelier’s only free text is “Notes for the advisor”,
placed *after* interests and presets, 96 px tall, labelled optional, with the hint “Use it for scope,
must-haves, exclusions”. The user’s primary artefact — *what am I building* — is the fifth thing on the page and
reads as an add-on. `14` R1 asks the user to describe the project; the interface currently asks for keywords.
Evidence: `v3base-01` (textarea starts 1,051 px down the page, 29.7 % of the page height).

**G2 — Language and layer are flattened into chip soup, and only in one mode.** The palette renders
**9 categories × 54 chips at one geometry and one weight** (`30 px`, `13 px/500`, same border); “Languages” is one
row among nine and layers do not exist as a selectable concept. In Automatic the stack is a single ruled sentence
(`“the engine chooses from all 54 technologies”`) — so in the default mode the user cannot state a language at all.
`14` R1 needs two distinct multi-selects; v2 gives one undifferentiated catalogue behind a mode switch.
Evidence: `v3base-02`, `v3base-02b`, `measure7.json › atelierCustom1440` (958 px / 54 chips / 9 groups).
**G2b — the mode switch contradicts R1.** Automatic forces `medium / 12 weeks / skills: []`
(`workspace.ts › effectiveProfile`) so a user in the default mode cannot influence the stack; the v3 contract says
those selections are real inputs.

**G3 — “Loading” is a dead spinner with a sentence.** 1.8 s into a real request the page shows exactly one piece
of new information — `Composing three sheets… (1s)` in the bar — plus a pulsing bar and a spinner. There are **no
idea slots, no labels, no thinking text, no phases, no timer except the parenthetical seconds, and no cancel**.
The user cannot tell whether the model is working, stuck, or about to fall back; on this baseline the live provider
had not answered after **6 minutes** and the UI still said only “Composing three sheets…”. `14` R3 explicitly bans
this. Evidence: `v3base-06b`, `v3base-34`; `capture7b` timed out at 360 s waiting for a first result.

**G4 — Three sheets, one layout.** All three ideas render the same component with the same three-zone grid
(margin 292 / narrative 608 / ledger 292), the same title role, the same summary and the same “Why it fits” block;
only the strings differ. Scanning them is a vertical repetition, not three arguments: there is no sheet that leads
with features, none that leads with build order, and none that reads as a dossier. `14` R4/R5 forbid this.
Evidence: `a2b-11-ideas-full-1440`; measured identical structure in `measure7.json › ideas1440`.

**G5 — The project page proves the payload, not the project.** The header is a title block with four rows;
§01 Brief is the idea’s `summary`; §04 Stack is two flat chip tables. The user’s description is absent, the
chosen languages/layers are absent (they were never captured), and nothing marks this sheet as the *chosen*, placed
project. `14` R2/R5. Evidence: `a2b-13-project-1440`.

**G6 — Documents are one opaque request.** `handleGenerateFiles` sends **one** `POST /api/project-files` and the
UI shows a three-pane skeleton until all five files arrive; there is no per-file status, no queue, no retry for a
single file, no visible context, and a failure loses the whole pack. `14` R7 needs five requests, five states and a
context rail. Evidence: `DocumentsView.tsx` loading branch, `api.ts › generateProjectFiles`, `measure7c.json ›
documentsRequests` (1 request), `v3base-41`.

**G7 — Nothing survives a reload.** Only the session id and the Logic fold state are stored; `App` starts from
`initialWorkspace`. Navigating away keeps state in memory (same SPA session) but `reload` wipes the selection,
research, documents and placemark — the exact “exit and come back” case `14` R8 names. Evidence:
`measure7c.json › persistence` (`sessionKeys: ["ideaforge_session", "ideaforge.atelier.logic-open"]`),
`afterReload` (hash resets to `#/atelier`, no ideas, no documents).

### 1.3 What the v3 flows expose as craft debt in v2

1. **Paper-stack edge vs three equal sheets.** The Ideas view correctly has no mounted sheet — v3 must keep that:
   three genres, equal hierarchy, hairlines only (A9).
2. **Two identical “composing” languages.** The Atelier bar says “Composing three sheets…”, the Ideas view says
   the same, and both mean different things (request vs render). v3 has **one** streaming workspace and one status
   vocabulary (§4).
3. **The “server queues them” line is false.** v2 sends one request; nothing is queued. The v3 copy must name the
   five sequential requests truthfully (§7.7 copy deck) — `02` §12.24 (fabrication) applies.
4. **The 54-chip palette’s selected state is the only strong state on the page**, so selection reads heavier than
   the primary action. v3 moves selection into two explicit, labelled selectors and keeps one primary per view.
5. **`IdeaReceiptStrip` already exists** and is the right 44 px band for the completed stream — v3 reuses it rather
   than inventing a second receipt (§4.8).
6. **`DocSkeleton` is a generic three-pane shimmer-free block**; v3 keeps static skeletons (no shimmer) but must
   shape each row’s skeleton like the document it will become, and never fake progress (§7.5).

### 1.4 What must not regress

Forest spine, 84 px rail, bottom nav, filing-tab numerals, stone → warm-white → forest paper depth, DM Sans type
scale, 2 px specimen labels, Lucide-only icons, one primary button per view, sticky GenerateBar, honest
fallback/gated states, keyboard-first operation, no decorative loops, the v2 engine plate/KeyVault/ModelDeck/Logic
(section content unchanged), the Ideas receipt strip, the Documents AgentHandoff forest panel, and the existing
research/mentor stations.

### 1.5 Figures (fresh baseline captures, `127.0.0.1:5173`, Chromium)

![Atelier rest, 1440](../../.design-review/design7/v3base-01-atelier-rest-1440.png)
![Customized 54-chip palette, 1440](../../.design-review/design7/v3base-02-atelier-customized-1440.png)
![Generate in flight, 1440: bar-only status, no slots/thinking/cancel](../../.design-review/design7/v3base-06b-loading-atelier-1440-viewport.png)
![Ideas while composing, 1440: three unlabelled skeletons](../../.design-review/design7/v3base-35-loading-ideas-1440.png)
![Ideas result, 1440: three identical sheets](../../.design-review/design7/v3base-36-ideas-ready-1440.png)
![Project, 1440: no placemark, no description, flat stack tables](../../.design-review/design7/v3base-37-project-1440.png)
![Documents before start, 1440: one intro card, no queue](../../.design-review/design7/v3base-40-documents-intro-1440.png)
![Documents in flight, 1440: one generic skeleton, one request](../../.design-review/design7/v3base-50-documents-loading-1440.png)

---

## 2. Direction — THE FIELD KIT

> **v1 built the ledger. v2 made it an instrument. v3 makes it a field kit.**
> The brief is written (a project description, not a keyword list), the kit is packed (languages are the
> material, layers are the structure), the engine composes in a **compositor’s console** that prints its thinking
> and its phases, the result arrives as **three different mounting genres** — an essay, an inventory, a drawing —
> the chosen one is **pinned** with a placemark, and the five documents are **dispatched as five numbered
> requests**, each stamped with the context it carried. Nothing is hidden and nothing is lost when you leave.

**Six principles**

1. **Write first, pack second.** The description is the first control and the first margin number; languages and
   layers are two *different* decisions (material vs. structure), never one palette.
2. **One workspace for loading and result.** The three slots *are* the three sheets; streaming, skeletons and
   finished content share one geometry, so completion is a fill, not a layout change.
3. **Three genres, equal weight.** `01` argues *why*, `02` inventories *what*, `03` draws *how*. Same title size,
   same rank, same action, same padding — difference comes from composition, never hierarchy.
4. **One pin, earned.** The placemark marks the project the user chose; it is never a rank, a badge, or decoration.
5. **Every file is a request.** The Documents view is a dispatch ledger of five rows with five real states and a
   visible context rail; failure is per-file, not per-pack.
6. **Nothing is lost when you leave.** The workspace snapshot lives in `sessionStorage` and the interface says so —
   where it is saved, what it holds, and how to clear it.

**What keeps it distinct.** The compositor’s console (phase lamps + mono reasoning) is a *workbench* object that
belongs to the ledger world (ruled bars, square lamps, tabular counters), not a chat bubble. The three mounting
genres are structural, not skinned: dossier reads one measure, ledger counts features in two ruled columns, build
sheet draws a spine and a title block. The placemark is the only map sign in a product that otherwise never looks
like a map. The request ledger is a **dispatch sheet**, not a progress list: each row names the file it produced and
how much context it carried.

---

## 3. Atelier v3 — the brief, the composition, the engine, the logic

### 3.1 Section cut and page map

Automatic/Customized is gone (A1). Four sections always:

| # | Section | Purpose | Contents |
|---|---|---|---|
| 01 | **BRIEF** | Write the project and bound it | Project description (textarea, first control) → interests → scope presets → difficulty + weeks |
| 02 | **STACK** | Compose the build | Languages (12) → Layers (8, vertical ladder) → optional *Specific tools* disclosure (54 catalogue, filtered) |
| 03 | **ENGINE** | Unchanged v2 engine | engine plate → KeyVault → ModelDeck → Parameters → contract line |
| 04 | **LOGIC** | Unchanged v2 logic | folded by default on first visit, 5 steps + formula/JSON + receipt |

At 1440 (frame from `11` A1: main 924 / rail 292; inner 6-col: margin 292 / content 608):

```
rail 84 │ view 1240 · pad 48
┌─────────────────────────────────────────── main 924 ────────────────────────────────────────┬─ rail 292 ─┐
│ HERO (1–9)                                                                                  │  RUN CARD  │
│  h1 72/2 lines · lead 56ch                                                                   │  sticky,   │
│  AtelierIndex: 01 BRIEF · 02 STACK · 03 ENGINE · 04 LOGIC (sticky, 44 px)                     │  paper edge│
├─ [01] ──────────────────────────────────────────────────────────────────────────────────────┤            │
│ MARGIN 292                    │ CONTENT 608                                                  │            │
│ BriefIndex (4 rows)          │ Project description (140 px) → interests → 3 presets         │            │
│                              │ → difficulty segmented + weeks field                          │            │
├─ [02] ──────────────────────────────────────────────────────────────────────────────────────┤            │
│ CompositionSummary (sticky)  │ lead · LANGUAGES (5 group rows, 12 chips)                    │            │
│ 4 rows + chosen lists        │ LAYERS (vertical ladder: BUILD / SPECIALISE / OPERATE, 8 rows)│            │
│                              │ › Specific tools (optional, collapsed 44 px)                  │            │
├─ [03] ENGINE ────────────────┤ unchanged from v2 (plate, key vault, model deck, parameters)  │            │
├─ [04] LOGIC ─────────────────┤ unchanged from v2 (fold row + pipeline + blocks + receipt)    │            │
└──────────────────────────────────────────────────────────────────────────────────────────────┴────────────┘
  GENERATE BAR (sticky, 74 px desktop / 66 px mobile)   “3 sheets · Medium · 12 weeks · Ultra 550B”   [Generate]
```

Predicted rest heights at 1440 (measured v2: 3,544 px; Customized 4,802 px): **≈ 4,100–4,400 px** — e.g.
hero 300 + §01 ≈ 1,020 (description +200) + §02 ≈ 820 (languages + ladder + tools) + §03 1,550 (unchanged) +
§04 90 (folded) + section gaps/bottom/bar ≈ 250. The delta vs v2 is description (+200), §02 selectors (+820),
mode switch / auto-stack row (−140), palette removed (only present in Customized: −958), tools disclosure (+44).
Check against §12.1.

### 3.2 `ProjectDescription` — the field (`if-describe`)

**Anatomy:** `<div class="if-describe">` → label row (`<label for="if-description">Project description</label>`
+ counter `<span id="if-description-count">0 / 1,000</span>` right) → `<textarea id="if-description">` →
hint line (`id="if-description-hint"`).

**Geometry:** textarea `min-height: 140px` desktop, `120px` at 1024, `104px` at <768; `max-height: 320px`;
`resize: vertical`; `--fs-body` 16 px/1.5; `--r-xs`; border 1 px `--border-control`; padding `12px var(--pad-control-x)`;
`maxlength="1000"`; `aria-describedby="if-description-hint if-description-count"`. Label row: label
`--fs-support`/500 `--forest`; counter `--fs-micro`/600 tabular `--muted-forest`, `--warning-ink` at ≥900.

**Copy:** label `Project description`; placeholder `Describe the project you want to build — the problem, who it is
for, what you will build, and what you will leave out.`; hint `Passed verbatim into every request: the three ideas,
the research and all five documents read this text.` Counter threshold announcement: a visually hidden
`role="status"` announces only at 900 and 1,000 (not per keystroke).

**Rules:** the description **is** `Profile.notes` (the request field `notes`, per `14` §3.1) — do not add a second
field. Description may satisfy the brief requirement on its own: validation becomes
*“Write a project description or add at least one interest before generating.”* Presets never write into the
description (the v2 preset-note clobber rule is deleted; presets set weeks + difficulty only and announce
“Preset applied: 16 weeks, medium.”). `BriefIndex` row `Notes` becomes `Description`.

### 3.3 `LanguagePicker` — 12 languages, 5 groups (`if-languages`, `if-langchip`)

**Data (exact; the table is the display order; the request sends the canonical order from `14` §3.1 —
Python, JavaScript, TypeScript, Java, C++, C#, Go, Rust, PHP, Kotlin, Swift, SQL):**

| Group | Values | Count |
|---|---|---|
| WEB | JavaScript, TypeScript, PHP | 3 |
| GENERAL | Python, Java, C#, Go | 4 |
| SYSTEMS | C++, Rust | 2 |
| MOBILE | Kotlin, Swift | 2 |
| DATA | SQL | 1 |

**Anatomy:** `<div class="if-languages" role="group" aria-labelledby="if-languages-label">` → 5
`<div class="if-languages__row" role="group" aria-labelledby="if-languages-<group>">` with a group plate
`<p class="if-languages__label" id=…>WEB</p>` (11/600/0.12em uppercase `--muted-forest`) and a wrapping chip list.
Chip = real `<button type="button" aria-pressed>`.

**Geometry:** row = `grid-template-columns: 96px minmax(0, 1fr)`, `align-items: start`, gap 16, `padding-block: 8px`,
1 px `--rule` between rows (first no top rule). Chip: height 32 px (44 px coarse), padding `0 10px`, gap 6,
`--fs-chip`/500, radius `--r-xs`. Unselected: bg `--warm-white`, 1 px `--border-control`, text `--muted-forest`.
Hover (`@media (hover:hover)`): bg `--pale-sage`, text `--forest`, border `--forest`. Selected: bg `--forest`,
text `--warm-white`, border `--forest`, leading `Check` 14. Focus-visible: 2 px `--forest` ring, offset 2.
Disabled: none (all 12 always available). 390: group label becomes a full-width plate above its chips
(`grid-template-columns: 1fr`), chips wrap two per row.

**Margin summary:** see §3.5.

**Keyboard:** Tab enters the group at the last-focused chip; **no roving tabindex** (chips are independent
toggles — arrow keys are reserved for the layer ladder). Space/Enter toggles `aria-pressed`. No chord shortcuts.
Tab order follows DOM: WEB → GENERAL → SYSTEMS → MOBILE → DATA. A single `role="status"` (debounced 500 ms) says
“3 languages selected”.

### 3.4 `LayerStack` — 8 layers as a vertical stack (`if-layerstack`, `if-layerrow`)

The layer selector is a **vertical cross-section of the stack**, top = surface, bottom = assurance. This is the
section’s signature object and the visual answer to “layers are structure, not chips”.

**Data (exact; request values in this order):**

| Group plate | Rows (ordinal · value) |
|---|---|
| BUILD | `01` Frontend · `02` Backend · `03` Database |
| SPECIALISE | `04` AI/ML · `05` Mobile |
| OPERATE | `06` Cloud · `07` DevOps · `08` Testing & Design |

**Anatomy:** `<div class="if-layerstack" role="group" aria-labelledby="if-layers-label">` → 3 group blocks, each a
`<p class="if-layerstack__grouplabel">BUILD</p>` + 3/2/3 `<button type="button" class="if-layerrow" aria-pressed>`
rows. Row: `grid-template-columns: 28px minmax(0,1fr) 20px`, height 40 px (44 px coarse), padding-inline 8,
1 px `--rule` separators; content = ordinal `01` (11/600 tabular `--muted-forest`), name (`--fs-support`/500 `--ink`),
trailing `Check` 14 `--forest` when selected (empty 20 px slot otherwise — no shift). Group label: 24 px row,
11/600/0.12em uppercase `--muted-forest`, 1 px `--rule` above.

**States:** default transparent; hover `--wash-hover`; selected `background: var(--pale-sage)`, name `--forest`/600,
ordinal `--forest`, `Check` visible, 1 px `--forest` inset on the row (no left strip); focus-visible ring 2 px
`--forest` offset -2 (inset so the row grid does not clip it). Whole row is the hit target (≥44 coarse).

**Keyboard:** `role="group"` with **roving tabindex** across all 8 rows (single tab stop): Up/Down move,
Home/End first/last, Space/Enter toggle. The roving index continues across group boundaries (Build → Specialise →
Operate) because it is one logical control. After toggling, `aria-pressed` changes and the debounced status
announces “2 layers selected”. Tab leaves to the tools disclosure.

**Why vertical:** it reproduces the stack order the prompt uses, keeps “Testing & Design” legible in a 204 px
content column at 1024, and gives the Atelier a second object with a genuine axis (after the engine plate).

### 3.5 `CompositionSummary` — the margin (`if-compsummary`)

Replaces v2 `SkillSummary` in the §02 margin (the chosen-technology list lives inside the tools disclosure).

**Anatomy:** `<aside class="if-compsummary" aria-label="Build composition">` → plate `COMPOSITION` → 3 ruled rows
(`Languages 3 / 12`, `Layers 2 / 8`, `Description 640 / 1,000`, label 12/500 `--muted-forest`, value 12/600
tabular `--ink` right) → 1 px rule → `CHOSEN LANGUAGES` list (specimen labels 28 px with `X` 14 remove, wrap) →
`CHOSEN LAYERS` list (each row: ordinal + name + `X` 14 remove) → `Clear composition` ghost `sm`
(clears languages + layers + tools, keeps description/interests).

**Geometry:** no fill, no border, no radius, no shadow (plain marginalia per `11` §3.5); sticky `top: 24px` at
≥1024, `max-height: calc(100dvh - 48px - 74px)`, `overflow: auto`. At <1024 it is a **horizontal strip** above
§02 content: 3 cells (`Languages N/12` · `Layers N/8` · `Tools N`) separated by hairlines; chosen lists are hidden
(the selectors show selection). At <768 the strip sits above the languages picker.

**A11y:** one `role="status"` (shared with the selectors, debounced) announces the selected counts; remove buttons
carry `aria-label={`Remove ${name}`}`; `Clear composition` is not destructive enough for a dialog (no confirm).

### 3.6 `SpecificTools` — the derived 54-catalogue disclosure (`if-tools`)

The v2 palette is **derived**, not deleted (A2): it only shows the categories implied by the chosen layers and it
only writes `Profile.skills`.

- **Row (collapsed, 44 px):** 1 px top rule; `Button variant="ghost" size="sm"` with `ChevronDown` 16,
  label `Specific tools`; summary text right or after: `N selected · M available` or, when no layer is selected,
  `Choose a layer to narrow the tools` with the button `aria-disabled="true"`.
- **Mapping (layer → catalogue category):** Frontend → `frontend`; Backend → `backend`; Database → `data`;
  AI/ML → `aiml`; Mobile → `mobile`; Cloud → `cloud`; DevOps → `devops`; Testing & Design → `testing-design`.
  The `languages` catalogue row is never shown (the language picker owns those names — no duplicate control).
- **Expanded:** only mapped categories, each a ruled row with category plate + `if-techchip` chips (v2 component,
  30/44 px, `aria-pressed`, roving arrows inside a category). Count copy is real (`N of M tools`). If a mapped
  category has no chips selected it still renders (honest catalogue).
- **Copy rule:** this list is what the **fit chips** match (the server ranks on `skills`); languages/layers are
  prompt constraints. The section lead states exactly that, so the UI never over-claims.
- **Keyboard:** disclosure button → categories/chips (v2 roving) → `Clear tools` ghost. Collapsed content is
  `hidden`; opening is instant (no height animation), content opacity 140 ms.

### 3.7 Other Atelier deltas

| Component | Delta |
|---|---|
| `AtelierHero` | h1 **“Describe it. Watch it think.”**; lead **“One description, twelve languages, eight layers. Three ranked sheets composed live — then filed as five documents.”** No ModeSwitch (removed). `AtelierIndex` always four cells `01 BRIEF · 02 STACK · 03 ENGINE · 04 LOGIC` (sticky, 44 px; static text, not links). |
| `BriefIndex` (margin) | 4 rows: `Description N/1,000`, `Interests N`, `Languages N/12`, `Layers N/8`; at <768 a 4-cell horizontal strip (labels above values). |
| `RunCard` (rail) | 6 rows: `Description N/1,000`, `Stack “3 lang · 2 layers”`, `Horizon`, `Difficulty`, `Engine`, `Sheets “3 requested”`; readiness copy: `Add a description or an interest` / `Ready to compose` / `Composing…` / `Run failed — see bar`; contract line unchanged (`Ultra 550B · temp 1.00 · top-p 0.95 · thinking on`). |
| `ScopePresets` | unchanged rows, but now always visible in §01 and **never writes the description**; selection is still derived from weeks+difficulty; announced via the §01 status. |
| `PreferenceControls` | unchanged, always visible in §01 after presets. |
| `GenerateBar` | summary keeps `3 sheets · {difficulty} · {weeks} · {model}`; hint becomes **“Exactly three, ranked by fit. Your description and stack are sent verbatim.”**; while streaming the bar shows `Composing three sheets… (Ns)` and a secondary `Button ghost sm` **“View live stream →”** that routes to `#/ideas` (the stream itself lives there, §4). |
| `AtelierView` | state additions: `profile.languages: string[]`, `profile.layers: string[]`, `profile.notes` = description; `mode` removed (`GenMode`, `effectiveProfile` deleted; `profilesEqual` compares description + languages + layers + skills). React state for the tools disclosure only. |
| `GenerationReceipt` / `LogicPipeline` | unchanged; live values already include request counts. Add `languages N · layers N` to step 01’s live line. |

### 3.8 Atelier responsive

| Width | BRIEF | STACK | Summary |
|---|---|---|---|
| **1440** | main 1–9 (924); margin 292 / content 608; description 140 px | languages 5 rows (96 px label + chips); layer ladder 8 × 40; tools 44 collapsed | sticky margin 292, 4 rows + lists |
| **1280** | main 819; margin 257 / content 538 | same, chips wrap to 2–3 | sticky margin 257 |
| **1024** | main 652; margin 204 / content 428; description 120 px | languages label 80 px; ladder 8 × 40 (fits 428); tools 44 | strip above §02 (3 cells), rail hidden; RunStrip under §04 |
| **768** | 8-col grid, margin dissolves; content 524; section padding 32 | languages group label above chips; ladder rows 44; tools 44 | strip (3 cells) under the §02 lead |
| **390** | single column 350; description 104 px; presets 48 rows; difficulty full width; weeks full width | languages 2 chips per row, group plate above; ladder rows 44; tools 44 | strip (3 cells) under the §02 lead; sticky bar above nav (`bottom: calc(64px + 12px + safe)`) |
| **360** | as 390 (328 usable) | as 390 | as 390 |

No horizontal page scroll at any width; long language names never truncate (chips wrap); the layer row’s name
wraps to two lines rather than clipping.

## 4. Streaming workspace — Ideas (`14` R3, A3)

### 4.1 Where it lives and how it starts

Pressing **Generate** immediately routes to `#/ideas` and the Ideas view becomes the **composing workspace**; the
stream is owned by `App` (a `stream` slice in the workspace reducer), so it keeps running if the user navigates
away and resumes on return. The Atelier GenerateBar shows `Composing three sheets… (Ns)` plus a secondary
`View live stream →` ghost link while `generation.status === "loading"`.

Client contract (matches the shipped server, verified in `server/index.mjs` §`/api/generate/stream`):

```ts
const res = await fetch("/api/generate/stream", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ ...profileBody(profile), ...engineBody(engine, key), session_id }),
  signal: controller.signal,
});
// Parse the ReadableStream: split on "\n\n"; each block has `event: <name>` and `data: <json>`.
// EventSource cannot be used (POST). Ignore unknown events/keep-alive comments.
```

| SSE event (named) | Payload | UI effect |
|---|---|---|
| `phase` | `{ stage: "profile"\|"engine"\|"stream"\|"guard"\|"rank"\|"fallback", label }` | sets that rail lamp `running`; appends the server’s own `label` to the console as a `› label` line; `fallback` is **not** a sixth lamp — it puts a `TEMPLATE FALLBACK` warning plate at the rail’s right and marks Stream `done` with a warning lamp |
| `reasoning` | `{ text }` | append to the console (mono), increment the reasoning counter, auto-follow |
| `content` | `{ text }` | increment the content counter only (never displayed as JSON) |
| `slot` | `{ index, state: "waiting"\|"composing"\|"ready" }` | sets the slot state word/lamp; the server sends `composing` for all three on the first chunk and `ready` per available idea at the end — the UI must never imply sequential slot progress |
| `done` | `{ ok, source, provider, requested_count, returned_count, discarded_count, engine, ideas }` | identical payload to `/api/generate`: commit the generation, fill the slots, collapse the band (§4.8) |
| `error` | `{ message, code }` | terminal failure: slots `Failed`, band collapses to an error `Notice`, never a fake result |

**No fake sequencing:** lamps change only on real events; a phase may complete instantly; nothing advances on a
timer; the elapsed timer is the only timer in the view.

### 4.2 Layout — 1440

```
VIEW HEADER (12 cols, padding-block 56/32)
  margin 1–3   “02 / IDEAS”
  content 4–9  h1 “Composing three sheets”  (becomes “Three sheets” / honest “N sheets” on done)
               lead: “Three sheets are being composed from your description and stack. The full reasoning streams below.”
  ledger 10–12 ELAPSED 00:12 (fs-micro/600 tabular) · [Cancel]  (composing)
               StatusPill(source) + count plate                (done)
  ── 2px --rule-strong ──
COMPOSER BAND (1–12, height 232 px: rail 44 + console 188)
  PHASE RAIL (44 px, 1px top/bottom rule, 5 equal cells, vertical hairlines)
    [01 BRIEF · lamp · Waiting] [02 ENGINE · · ] [03 STREAM · · ] [04 GUARD · · ] [05 RANK · · ]
  THINKING CONSOLE (188 px: header 32 + body 156)
    header: plate THINKING · “streaming” word · “reasoning 4,210 chars · content 1,204 chars” · [Follow output]
    body:   --font-code 12px/1.6, --ink on --pale-sage, pre-wrap, internal scroll, auto-follow
IDEA BOARD (1–12)  — the three real sheet frames, skeleton content
  ┌ 01 · Composing                                        Narrative dossier ─────────────────────┐
  │ (margin 1–3 skeleton) │ (narrative 4–9 skeleton) │ (ledger 10–12 skeleton)                 │
  └──────────────────────────────────────────────────────────────────────────────────────────────┘
  ┌ 02 · Waiting                                          Feature ledger ──────────────────────┐
  ┌ 03 · Waiting                                          Build sheet ────────────────────────┐
```

`if-composer { position: relative; }` sits between the view header rule and the board; it is **not sticky** (the
view keeps one sticky element at most — none on Ideas). The band is in normal flow, so the first slot begins below
it and is visible in the first 1000 px viewport (header ≈ 244 + band 232 + caption 28 → first sheet at ≈ 504).

### 4.3 Phase rail (`if-phaserail`)

**Anatomy:** `<ol class="if-phaserail" aria-label="Generation phases">` with five
`<li class="if-phaserail__cell">`; each cell = `<span class="if-lamp">` + numeral (`01`) + label (`BRIEF`) +
state word (`Waiting`/`Running`/`Done`).

**Geometry:** height 44 px (44 at all widths — no second row); `grid-template-columns: repeat(5, minmax(0,1fr))`;
cells separated by 1 px `--rule`; cell padding-inline 12; content row = `8px 20px 1fr auto`, gap 8. Numeral
`--fs-micro`/600 tabular `--muted-forest`; label `--fs-micro`/600/0.12em uppercase `--muted-forest`; state word
`--fs-micro`/500 `--muted-forest` right-aligned. At <1024 hide the state word (lamp + numeral + label remain);
at <480 hide the label too and keep lamp + numeral with a visually hidden full label. Active cell:
`background: var(--pale-sage)`, numeral/label/word `--forest`; no other emphasis.

**Lamps (8 × 8 px, square, radius 2):** `idle` = transparent + 1 px `--border-control`; `running` = `--forest` fill,
functional pulse (opacity 1 → .45, 1200 ms — the only allowed loop) disabled under reduced motion; `done` =
`--forest` fill; `warning` (fallback) = `--warning` fill; `error` = `--error` fill. The lamp is `aria-hidden`;
the state word is the accessible signal.

### 4.4 Thinking console (`if-console`)

**Anatomy:** `<section class="if-console" aria-labelledby="if-console-title">` → header row (`<p class="if-plate"
id="if-console-title">THINKING</p>`, state word, counters, Follow button) → `<div class="if-console__body"
role="log" aria-live="off" tabindex="0" aria-label="Model reasoning stream">` with `<pre>`-like text.

**Geometry:** band 188 px = header 32 + body 156; total width 1–12; ground `--pale-sage`; 1 px `--rule`;
radius `--r-xs` (2 px — a code ground, not a panel); padding 12/16; body `--font-code` 12 px/1.6 `--ink`,
`white-space: pre-wrap; overflow-wrap: anywhere; overflow-y: auto; scrollbar-color: var(--soft-sage) transparent`.
Header: plate `THINKING` (11/600/0.14em), state word 12/500 `--forest` (`streaming` / `complete` / `no reasoning`),
counters `reasoning 12,044 chars · content 1,204 chars` (11/500 tabular `--muted-forest`), `Follow output` ghost
`sm` only when auto-follow is paused. Empty state: `Waiting for the model’s first reasoning token…` 12/500
`--muted-ink`; when the run has `enable_thinking: false` and no reasoning arrives: `Reasoning is off for this run —
the answer streams directly into the sheets.` (visually hidden completion announcement still fires).

**Auto-follow:** stick to the bottom while the user is within 24 px of it; any scroll-up beyond 24 px pauses and
shows the button; clicking resumes. Scrolling is `scrollTop` assignment — **no smooth scroll**, no animation
(`prefers-reduced-motion` identical). Text appends are never animated (no typewriter, no per-line fade).

**Cap:** keep the last 24,000 characters of reasoning in memory; header shows the true total. Body never grows
beyond its box; the page never grows while streaming.

### 4.5 Slots — three labelled sheet frames (`if-slot`, `if-sheet__caption`)

The board during composing is the **same three frames as the finished result**, one per genre (§5): skeleton
content sits inside the real grid, so completion is a fill, not a re-layout.

**Caption bar (shared by slot and final sheet), 28 px:**
`<div class="if-sheet__caption">` → **left** = `{numeral} · {state | genre}` — while composing
`01 · Waiting` / `01 · Composing` / `01 · Ready` / `03 · Not returned`, after `done`
`01 · Narrative dossier` / `02 · Feature ledger` / `03 · Build sheet` (numeral 12/600 tabular `--forest`;
word `--fs-meta`/600/0.12em uppercase `--muted-forest`, `--forest` when composing/ready) + a leading 8 px state
lamp while composing; **right** = the genre name while composing (`Narrative dossier` / `Feature ledger` /
`Build sheet`, 12/500 `--muted-forest`) replaced by `Fit · {band}` 12/500 `--muted-forest` on `done`. **Same
height, same rule, same parts in both states — no vertical shift, no duplicate rank numeral in the margin.** The
caption’s numeral *is* the rank (a filing numeral attached to the caption rule, `tabular-nums`). If an idea was not
returned, the caption reads `03 · Not returned` and the frame shows a single honest line instead of fake content.

**Slot labels copy (verbatim):** `01 · Composing`, `02 · Waiting`, `03 · Waiting`; a11y text includes the genre:
`Sheet 01, narrative dossier, composing`.

**Skeleton shapes (per genre, no shimmer):** static `--pale-sage` blocks with 1 px `--border-stone`:
- 01: title bar 62 %, 3 prose lines (100/94/88 %), note block 96 × 72, meter ticks 12.
- 02: title bar 48 %, 6 feature rows in 2 columns (each 11 px numeral gutter + bar), aside 3 bars.
- 03: title bar 56 %, 5 roadmap rows with 6 px square nodes, title-block box 4 rows.
Skeletons use the two-step opacity pulse from `02` §10.5 (1600 ms) disabled under reduced motion. Heights are
deterministic from the same grid + row counts so the frame does not jump between skeleton and content states.

### 4.6 Elapsed timer and Cancel

**Elapsed:** `if-elapsed` in the header ledger zone: `ELAPSED` plate (11/600/0.12em) + `00:12` (`--fs-support`/600
`tabular-nums`, `mm:ss`, hours roll to `01:04:12`). Starts at the click, updates every 1 s from a stored
`startedAt` (recompute on `visibilitychange`), freezes on `done`/`error`/`cancel`. `role="timer"` is **not** used;
the value is exposed as text inside the ledger cell and re-announced only by the completion status, never per second.

**Cancel:** `Button variant="secondary" size="sm"` with `X` 14, label **“Cancel”**, in the header ledger zone
(DOM order: after the h1, before the composer). Calls `AbortController.abort()`, dispatches `stream/cancel`; the
server aborts upstream on `res.close`. No confirmation dialog (non-destructive). Outcome:
- previous generation exists → board returns to the previous sheets; status line
  `Generation cancelled — the previous three sheets are kept.`
- no previous generation → gated empty state; status line `Generation cancelled — nothing was saved.`
- while cancelling, the button shows `aria-busy` and the label `Cancelling…`; restore is immediate.

### 4.7 What appears when (timeline)

| Moment | UI state |
|---|---|
| t0 — Generate | route `#/ideas`; h1 `Composing three sheets`; all five lamps `idle`; console empty state; three captions `01/02/03 · Waiting`; elapsed `00:00`; Cancel enabled; `aria-busy` on the board |
| `phase profile` | lamp 01 `Running`; console line `› Brief locked` |
| `phase engine` | lamp 01 `Done`, lamp 02 `Running`; console `› Calling NVIDIA` |
| first `reasoning` | console text streams; reasoning counter increments; auto-follow on |
| first `slot composing` | all three captions `Composing` (the server announces all three together; do not stagger) |
| `phase stream` | lamp 03 `Running`; console `› Model is composing` |
| `content` | content counter increments only |
| `phase guard` | lamp 03 `Done`, lamp 04 `Running`; console `› Extracting and sanitising JSON` |
| `phase rank` | lamp 04 `Done`, lamp 05 `Running`; console `› Ranking by fit` |
| `slot ready` (0…n) | captions become `i · Ready`; slot skeletons stay in place |
| `done` | captions become `01 · Narrative dossier` etc.; skeletons fill (140 ms opacity cross-fade, no transform); band collapses to `IdeaReceiptStrip` (§4.8); h1 `Three sheets`; Cancel/elapsed removed; receipt shows real `elapsed_ms`; completion announced once |
| `phase fallback` | warning plate `TEMPLATE FALLBACK` at the rail’s right; `FallbackNotice` above the board on done; console line `› Provider unavailable — deterministic templates` |
| `error` | captions `i · Failed`; band collapses to an error `Notice` (“Generation failed” + server message + `Try again` + `Back to brief`); no ideas fabricated |
| Cancel | as §4.6 |

### 4.8 Completion — collapsing into the final ideas without layout shift

1. The three sheet frames **are already in place** during composing with the final grid (`grid-template-columns`
   identical per genre at every width); completion replaces skeleton blocks with content inside the same boxes.
2. The composer band (rail 44 + console 188 = **232 px**) is replaced by the existing **`IdeaReceiptStrip`**
   (44 px) in exactly the same column span (1–12). The board below therefore shifts up 188 px **once**; to keep
   the user’s place, record `const top = board.getBoundingClientRect().top` before the state commit and run
   `window.scrollBy(0, board.getBoundingClientRect().top - top)` after it. Scroll compensation is instant and is
   the **only** movement at completion.
3. Nothing inside a sheet moves: captions keep their 28 px height, the margin/content/ledger columns keep their
   widths, the action row keeps its position. Real content may make a sheet taller (no clamping of required
   fields) — growth is downward from a fixed top edge, never upward.
4. No entrance animation is played on the three sheets at completion (they were already on screen); only the
   skeleton → content cross-fade (140 ms opacity) and the band swap. The single authored reveal belongs to the
   route into Ideas (`--dur-reveal`), not to the completion.

### 4.9 States summary

| State | Board | Band | Status |
|---|---|---|---|
| composing | 3 slots (waiting/composing/ready), honest count | rail + console | ELAPSED + Cancel |
| done (LLM) | 3 distinct sheets, captions genre + fit | receipt strip | count plate + source pill |
| done (fallback) | 3 distinct sheets, honest count | receipt strip | `TEMPLATE FALLBACK` plate + `FallbackNotice` |
| fewer than 3 | n sheets + `Not returned` captions + existing info Notice | receipt strip | real count (`02 sheets`) |
| error | 3 `Failed` frames (no fake content) | error `Notice` | `role="alert"` once |
| cancelled | previous board or gated empty state | removed | status line |
| no reasoning (`thinking:false`) | slots compose as normal | rail + console (“Reasoning is off…”) | ELAPSED + Cancel |

### 4.10 A11y and keyboard

- One `<h1>` (`Composing three sheets` / `Three sheets`), focused on route change (`tabIndex={-1}`).
- **One** live region per concern: completion/error announcements via a visually hidden `role="status"`/`role="alert"`
  in the view header; the console is `role="log" aria-live="off"` (no per-token speech) and tab-focusable for
  keyboard scrolling (`PageUp/PageDown/Home/End` work natively).
- Tab order: skip → nav → h1 → Cancel → console (one stop) → board actions (three placemark buttons).
- Phase transitions are announced once each (“Stream phase — running”, “Guard phase — done”), not per lamp.
- Cancel does not trap focus; after completion focus stays where it was (no focus theft).
- Reduced motion: lamps static (word carries state), no pulse on slots, no cross-fade, no scroll compensation
  animation (it is an instant `scrollBy` either way).

### 4.11 Responsive

| Width | Header | Band | Slots |
|---|---|---|---|
| **1440** | h1 `--fs-view`; ledger elapsed + Cancel on one row | rail 44 + console 188 = 232 | 3 genre frames, margin/content/ledger zones |
| **1280** | same, narrower ledger | same | same |
| **1024** | h1 `--fs-view`, lead 2 lines; ledger 204 | rail 44 + console 160 = 204 | sheets at 1024 grids (§5.7) |
| **768** | h1 mid clamp; ledger actions below lead (2 rows) | rail 44 + console 140 = 184 | single-column genre frames |
| **390** | h1 2.9rem; `ELAPSED` + `Cancel` in a 2-cell strip under the lead | rail 44 (one row, 5 cells, state word hidden) + console 120 (header 32 + body 88) = 164 | single column, captions full width |
| **360** | as 390 (328 usable) | as 390 | as 390 |

No horizontal page scroll at any width; the console scrolls inside itself only.

## 5. Ideas — three distinct layouts, equal weight (`14` R4, A9)

### 5.1 The shared frame every sheet must honour

The three layouts are three **genres**, not three skins. The frame below is identical in all three; only the
composition inside it differs. This is what makes them equal, and it is checkable:

| Part | Rule (identical on 01/02/03) |
|---|---|
| Caption bar | 28 px, 1 px bottom rule: left = `{numeral} · {state}` while composing and `{numeral} · {genre}` when done (`Narrative dossier` / `Feature ledger` / `Build sheet`); right = the genre while composing, then `Fit · {band}`. **The numeral in the caption is the rank** — `01`–`03`, 12/600 tabular `--forest`; it is not repeated in the margin. |
| Title | `--fs-sheet` (clamp 1.25–1.5 rem) · 600 · `-0.012em` · 1.28 · `--ink`; `overflow-wrap:anywhere`; clamp 3 lines at <768, display full at ≥768. **Identical size/weight in all three** — hierarchy may not differ. |
| Metadata | domain + difficulty as a `--fs-meta`/600/0.12em uppercase plate `--muted-forest` (max 2 lines); duration `12 weeks` 13/500 `--muted-ink`. Present in all three (position differs). |
| Why it fits | always rendered in full (no clamp at ≥768; at <768 wraps freely); the only difference is *where* and at what role (dossier: 14/1.55 note; ledger: 13/1.5 aside note; build sheet: 13/1.5 aside note). |
| Fit | `FitMeter` (12 ticks + band word) present in all three. |
| Stack | specimen labels, first 6 + `+N more` (real count); present in all three. |
| Action row | one row, full sheet width, 1 px top rule, `padding-top:16px`, min-height 56 px: **one** `Button variant="secondary" size="md"` with `MapPin` 16 + label `Placemark this project` + hint `Opens the project sheet.` right-aligned 13/500 `--muted-ink`. Identical in all three. |
| Frame | no card, no shadow, no paper-stack edge, no forest ground; `padding-block: 40px` desktop / 32 / 28 / 24; sheets separated by 1 px `--rule`; `IdeaBoard` is a bare ledger spread (`03` §4.2). |
| Placed state | the placed sheet’s caption right shows a **text plate** `PLACEMARKED` (forest fill, warm-white, `--fs-micro`/600) — no icon (the action icons carry the placemark affordance). No placed sheet is enlarged, bordered or elevated. |

**No “top pick”.** No sheet is first in a stronger treatment, none is bigger, none has a different title size, none
carries an extra primary button. The only ordering signal is the rank numeral.

### 5.2 `01 — Narrative dossier` (the *why*)

```
┌ 01 · Narrative dossier                                        Fit · Moderate ┐
│ MARGIN 1–3 (292)      │ NARRATIVE 4–9 (608)                     │ LEDGER 10–12 (292) │
│ EDUCATION · MEDIUM    │ Title (fs-sheet, 3 lines max)           │ FitMeter + band    │
│ 12 weeks              │ Summary as LEDE (fs-lead, 56ch,         │ INTERESTS MATCHED  │
│ 12 weeks              │   --muted-forest, 1.55)                 │  chips             │
│                       │ ┌ WHY IT FITS ─────────────────────┐   │ SKILLS MATCHED     │
│                       │ │ pale-sage note, 1 px rule, r2,   │   │  chips             │
│                       │ │ padding 16, plate + 14/1.55 text │   │ STACK              │
│                       │ └──────────────────────────────────┘   │  chips (6 + more)  │
└ 01 ──────────────────── [MapPin] Placemark this project      Opens the project sheet. ┘
```

- **Grid:** `grid-template-columns: 292px minmax(0,1fr) 292px` at 1440 (12-col: margin 1–3, narrative 4–9,
  ledger 10–12), `column-gap: var(--gap-grid)`.
- **Emphasis:** the *lede* is the only place on the Ideas view where `--fs-lead` is used; the specimen note is the
  only pale-sage block. This sheet reads as an argument.
- **Aside:** fit meter + matched signals + stack (evidence ledger).
- **Predicted height:** 314–360 px at 1440 (measured v2 sheet: 314 px; the note adds ~40, the action row ~56).

### 5.3 `02 — Feature ledger` (the *what*)

```
┌ 02 · Feature ledger                                            Fit · Strong ┐
│ MARGIN 1–2 (208) │ FEATURES 3–8 (608)                                   │ ASIDE 9–12 (292) │
│ 12 weeks         │ Title (fs-sheet)                                      │ FitMeter + band  │
│ 12 weeks         │ EDUCATION · MEDIUM                                    │ FIT NOTE plate   │
│                  │ ┌ 01 Feature one            │ 05 Feature five      ┐  │ why_fits 13/1.5  │
│                  │ │ 02 Feature two            │ 06 Feature six       │  │ INTERESTS MATCHED│
│                  │ │ 03 Feature three          │ 07 Feature seven     │  │ SKILLS MATCHED   │
│                  │ │ 04 Feature four           │ +2 more features     │  │ STACK chips      │
│                  │ └───────────────────────────┴──────────────────────┘  │                  │
└ 02 ──────────────── [MapPin] Placemark this project            Opens the project sheet. ┘
```

- **Grid:** `grid-template-columns: 208px minmax(0,1fr) 292px` at 1440 (margin 1–2; features 3–8; aside 9–12).
  The feature area is **2 columns** at ≥1200 (`grid-template-columns: 1fr 1fr; column-gap:32px` with a 1 px
  `--rule` between columns via `column-rule`), 1 column at 768–1199.
- **Feature row:** `grid-template-columns: 24px minmax(0,1fr)`; ordinal 11/600 tabular `--muted-forest`; text
  15 px/1.5 `--ink`; 1 px `--rule` between rows; 8 px block padding. Show up to **10** features; if more, the
  last visible row is `+N more features` in `--muted-ink` (real count, no fake truncation).
- **Emphasis:** the feature inventory; the title is smaller in role than the dossier’s lede because the *list* is
  the argument. Why-fits moves to the aside as a compact note under a `FIT NOTE` plate.
- **Aside:** fit meter, fit note, matched signals, stack. Title/meta sit in the main column.
- **Predicted height:** 320–430 px.

### 5.4 `03 — Build sheet` (the *how*)

```
┌ 03 · Build sheet                                               Fit · Moderate ┐
│ MARGIN 1–2 │ MAIN 3–8 (608)                                          │ TITLE BLOCK 9–12 (292) │
│ 12 weeks   │ Title (fs-sheet)                                        │ ┌ DIFFICULTY  Medium ┐ │
│ 12 weeks   │ EDUCATION · MEDIUM                                      │ │ DURATION    12 weeks│ │
│            │ Summary 15/1.5, 60ch                                    │ │ FIT BAND    Moderate│ │
│            │ BUILD ORDER                                             │ └─────────────────────┘ │
│            │ ● Week 1–2 — step verbatim                              │ STACK (chips)           │
│            │ │ ● Week 3–4 — step verbatim                            │ SKILLS USED (quiet)     │
│            │ │ ● …  (6 nodes shown, +N more)                         │ WHY IT FITS plate       │
│            │                                                          │ 13/1.5 note            │
└ 03 ───────── [MapPin] Placemark this project                       Opens the project sheet. ┘
```

- **Grid:** margin 1–2 (208), main 3–8 (608), aside 9–12 (292) at 1440.
- **Roadmap spine:** 1 px `--rule-strong` vertical line at the content’s left edge; each step = 6 px square
  `--forest` node + string **verbatim** (never parse/invent week numbers); `padding-left:24px`; row gap 16;
  up to **8** nodes + `+N more steps` honest line. Plate `BUILD ORDER` (metadata) above the spine.
- **Title block:** 1 px `--rule` box, label/value rows separated by 1 px rules (the architectural device from
  `03` §4.3): `Difficulty`, `Duration`, `Fit band` — only real fields.
- **Aside:** title block → `STACK` chips → `SKILLS USED` quiet labels → `WHY IT FITS` 13/1.5 note.
- **Emphasis:** the drawing: an order of work and a stamped title block. It is the only sheet with a vertical spine.
- **Predicted height:** 380–480 px.

### 5.5 Why these are three genres and not three skins

| | 01 Dossier | 02 Feature ledger | 03 Build sheet |
|---|---|---|---|
| Question answered | *Why should this exist?* | *What will I build?* | *How will I build it, in what order?* |
| Lead object | the lede + why note | the two-column feature inventory | the roadmap spine + title block |
| Where `why_fits` lives | main column, 14 px note | aside, 13 px note | aside, 13 px note |
| Where the stack lives | ledger chips | aside chips | aside chips |
| Where metadata lives | margin | under the title | title block |
| Scan rhythm | prose | counted rows | vertical spine |
| What a skimmer gets in 3 s | the pitch | the scope | the schedule |

Each keeps every required datum (§5.1), so all three are equally **usable** even though they are not
interchangeable **readings**. The user picks the reading they want; the placemark then opens the same Project view.

### 5.6 Placemark action (`if-sheet__actions`)

- One `MapPin` (16, `--forest`) inside a `Button variant="secondary" size="md"` (40 px, padding 0 16) labelled
  **`Placemark this project`**; the accessible name is
  `Placemark this project: {title}` (`aria-label`), so three identical visible labels are distinguishable.
- Click → `dispatch idea/select(id)` + `navigate("project")`. The current idea is selected with the same action
  (idempotent). No hover on the sheet itself; hover belongs to the button only.
- If the sheet is the placed one, the caption shows the text plate `PLACEMARKED`; the button label stays the same
  (it opens the placed project). No second action, no title link (A6).
- Touch: button 40 px tall, ≥44 px on coarse pointers; full width at <768.

### 5.7 Responsive — 1440 / 1024 / 768 / 390

| | **1440 / 1280** | **1024** | **768** | **390 / 360** |
|---|---|---|---|---|
| 01 dossier | 292 / 608 / 292 | 204 / 428 / 204 (ledger 10–12) | single column; lede → note → evidence strip | single column; note full width; evidence strip wraps |
| 02 ledger | 208 / 608 / 292; features 2 cols | 204 / 428 / 204; features **1 col**; aside 204 | single column; features 1 col; fit note after features; evidence strip | single column; 1 col; ordinals inline |
| 03 build sheet | 208 / 608 / 292; spine in main | 204 / 428 / 204; spine in main; title block 204 | single column; spine; title block as 3-cell horizontal strip; stack strip | single column; spine with 24 px indent; title block 3-cell; stack + skills wrap |
| Title | `--fs-sheet`, full | same | clamp ≤3 lines | clamp ≤3 lines |
| Action row | right hint visible | right hint hidden | button full width, hint below | button full width 44 px |
| Caption bar | genre + fit | genre + fit | genre only (fit moves to evidence) | genre only |
| Minimum sheet separation | 40 px padding + 1 px rule | 32 | 28 | 24 |

No horizontal page scroll at any width; long titles and stack values wrap (`overflow-wrap:anywhere`); long
features wrap instead of clipping; the roadmap never scrolls horizontally.

### 5.8 Forbidden on Ideas

- A `top pick` / `recommended` / enlarged first sheet, or any different title size between sheets.
- Shadows, cards, paper-stack edges, forest grounds, hover tint on a non-interactive sheet.
- A second action (title link, “Open sheet”, chevron row) — one placemark action per sheet.
- Hiding a required datum on any of the three (rank, title, domain, difficulty, duration, why-fits, fit, stack,
  action) — that would make one genre weaker than another.
- A placemark icon as a state marker on an unplaced sheet.

## 6. Project — the placed project (`14` R2/R5)

### 6.1 Header placemark treatment (`if-placemark`)

The Project header keeps the v2 title-block sheet and paper-stack edge. The placemark is added **above the h1**,
inside the header’s main column:

```
┌ TITLE BLOCK SHEET (1–12, paper-stack edge) ───────────────────────────────────────────────┐
│ margin 1–3: 01            │ [MapPin] PLACEMARKED  ·  Chosen from three sheets             │
│  EDUCATION · 12 WEEKS     │ h1 title (--fs-view, 4–8)                                      │
│                           │ domain · Medium · 12 weeks                                     │
│                           │                                                TITLE BLOCK 9–12│
│                           │                                                Difficulty …    │
│                           │                                                [Save to workspace]│
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Anatomy:** `<p class="if-placemark">` → `MapPin` 18 `--forest` (`aria-hidden`) + `PLACEMARKED` (forest fill
  plate, 24 px tall, 2 px radius, warm-white 11/600/0.14em, padding 0 8) + a quiet note `Chosen from three sheets`
  (13/500 `--muted-forest`). Placed **above** the h1 with `margin-bottom: var(--sp-3)`; the h1 and lead keep their
  v2 position.
- **Why above the title:** the pin is the first fact about this page (this is the project you placed), and it
  aligns with the margin rank numeral on the same optical line. It is a plate, not a badge: no pill, no icon-only.
- **1024 and below:** stays on one line above the h1 (it is 260 px wide, fits 428/652 columns).
- **768/390:** the plate stays; the note drops below the plate (`display:block; margin-top:8px`) or is hidden at
  <480 (the plate alone carries the fact); no wrapping inside the plate.
- **The title block is unchanged** (Difficulty / Duration / Fit / Status + Save) — the marker is not repeated there.
- **A11y:** the visible word `PLACEMARKED` is the accessible text; the icon is decorative; the paragraph is real
  text (not `title`/tooltip), so it is discoverable by screen readers and text search.
- **Colour:** forest plate + warm-white ink (10.78:1) on paper; no other surface variant.

### 6.2 §01 Brief — the project description (`if-briefnote`)

The section keeps `idea.summary` verbatim as the first paragraph, then adds the user’s own description from the
**generation snapshot** (`generation.data.profile.notes`), never the live form state:

```
01  [rule] ──────────────────────────────────────────────────────────────
     Brief
     <summary prose, 66ch>

     ── YOUR BRIEF · PASSED VERBATIM ──────────────────────────────────────
     <description text, 15/1.6, 66ch, --ink>
```

- **Anatomy:** `<div class="if-briefnote">` → plate `YOUR BRIEF · PASSED VERBATIM` (`--fs-micro`/600/0.14em
  `--muted-forest`) → `<p>` description 15/1.6 `--ink` within 66 ch → 1 px top rule above the plate,
  `margin-top: var(--sp-5)`, `padding-top: var(--sp-3)`.
- **Empty:** honest line `No project description was provided — these sheets were composed from interests and
  stack.` (`--muted-ink` 14/1.5). Never a fake placeholder.
- **Why it matters:** this is what the user actually typed and what every request carried; showing it verbatim
  makes the project page explain *what the project is* in the user’s own terms (`14` R5).
- **Responsive:** full content width at all sizes; measure capped 66 ch; at <768 the plate and text stack (already
  stacked) and the description keeps 1 rem/1.6.

### 6.3 §04 — “What we’re building with” (`if-stackpanel` v3)

Section `04` is retitled **What we’re building with** (renumbering unchanged: 01 Brief, 02 Why it fits,
03 What you build, 04 Stack, 05 Feasibility, 06 Build journey, 07 Research, 08 Mentor).

**Composition (spans content 4–12 at ≥1024; full width <1024):** a warm-white sheet (1 px `--rule`, padding 24)
containing a **2 × 2 ruled sub-table grid**, each cell a real table, not a chip cloud:

| Cell | Content | Source |
|---|---|---|
| **Your languages** | grouped ruled rows — `WEB`, `GENERAL`, `SYSTEMS`, `MOBILE`, `DATA` group plates; only the **selected** languages render as rows (`TypeScript`), with a count plate `3 / 12`; unselected are absent (not greyed). Empty → honest line. | generation snapshot `profile.languages[]` |
| **Your layers** | the 8-row ladder order, only selected rows, each `01 Frontend` with the ordinal; grouped `BUILD / SPECIALISE / OPERATE`; count plate `2 / 8`. | snapshot `profile.layers[]` |
| **Model stack** | `idea.stack` specimen labels (the technologies the model committed to), first 10 + `+N more`; empty → honest line (already shipped copy). | payload `idea.stack` |
| **Skills used** | `idea.skills_used` quiet labels; empty → honest line. | payload `idea.skills_used` |

- **Geometry at 1440:** panel 4–12 (876); grid `1fr 1fr`, `column-gap: 32px`, `row-gap: 24px`; each cell has a
  header plate (`--fs-micro`/600/0.14em uppercase `--muted-forest`) + 1 px top rule + rows 32 px separated by
  1 px `--rule`. Languages cell rows: group plate row (20 px) + selected rows; layers: 3 group plates + rows.
- **Why this is not a chip wall:** selected-only lists inside ruled rows with ordinals/group plates and counts read
  as a **specification**; chips are reserved for the model’s `stack` list (which is a set, not a composition).
- **Snapshot honesty:** if the user edited the brief after generating, the panel shows the snapshot that produced
  these sheets (the same rule as research/files) and the existing stale notice already explains it; the panel does
  not mix live selections with generated content.
- **Responsive:** 1440/1280 2×2; 1024 2 columns (panel 4–12 = 652); 768 2 columns (704); 390/360 single column,
  four stacked tables, rows 36 px, count plate right of the plate; no horizontal scroll.

### 6.4 Rest of the view

§02 Why it fits, §03 What you build, §05 Feasibility, §06 Build journey, §07 Research, §08 Mentor are **unchanged**
from v2 (`03` §4.3 states and `11` components). Two small copy/marker deltas:

- `ProjectHeader` lead keeps `domain · difficulty · duration`; the Status row reads `Placemarked · not saved` /
  `Placemarked · saved` once the placemark exists (real save state still owns “Saved”).
- The research station and mentor stay gated exactly as v2; forgetting the placemark is not possible (one project
  is placed at a time; placing another replaces it — see §8.3).

### 6.5 Project responsive summary

| Width | Header | §01 | §04 |
|---|---|---|---|
| **1440/1280** | title block 9–12 right, marker above h1 | summary + description 66 ch | 2×2 composition panel 4–12 |
| **1024** | title block 9–12 narrows to 204 (rows stack label above value), marker above h1 | 428 content | panel 4–12 (652) 2 columns |
| **768** | title block becomes a horizontal 3-row strip under the title; marker above h1 | full width | 2 columns, full width |
| **390/360** | title block 2-col (`label | value`) strip; marker plate full row, note hidden | full width | single column, four tables stacked |

---

## 7. Documents — five requests, five rows, visible context (`14` R7)

### 7.1 State model (the engineer implements exactly this)

```ts
type DocStatus = "queued" | "generating" | "done" | "failed";

interface DocQueueEntry {
  file: DocFile;                 // canonical file name from src/lib/docs.ts
  key: DocKey;                   // "prd" | "architecture" | "brain" | "plan" | "plan-day"
  label: string; title: string; purpose: string;   // from GET /api/project-files/plan, fallback DOC_PLAN
  status: DocStatus;
  content: string | null;        // kept after a failed re-run (stale), replaced only on success
  source: "llm" | "fallback" | null;
  provider: string | null;
  error: string | null;
  startedAt: number | null;
  elapsedMs: number | null;
  generatedAt: number | null;
  carriedFiles: string[];        // earlier docs actually sent in context.docs for this request
}

interface DocsState {
  status: "idle" | "running" | "done" | "partial";
  ideaId: string;
  entries: DocQueueEntry[];      // canonical order: PRD → ARCHITECTURE → BRAIN → PLAN → PLAN-DAY
  activeFile: DocFile | null;    // the row the preview is showing (auto-follow rule §7.5)
  userSelected: boolean;         // true once the user clicks a row; disables auto-follow
  planSource: "server" | "shared";
}
```

- **Order is server truth.** `GET /api/project-files/plan` returns `documents[]` in request order
  `[prd, architecture, brain, plan, plan-day]` plus `sibling_context_limit`. Render the queue from that order; if the
  fetch fails, fall back to the shared `DOC_PLAN` from `src/lib/docs.ts` and show the quiet line
  `Using the shared document plan.` (never invent an order).
- **Do not use the old `DOC_KEYS` order** (`PRD, BRAIN, ARCHITECTURE, PLAN, PLAN-DAY`) from `src/lib/format.ts` for
  the queue: the request order is `PRD → ARCHITECTURE → BRAIN → PLAN → PLAN-DAY`. `DOC_DISPLAY` remains useful for
  the short names only.
- **One request per file, strictly sequential.** Request i carries
  `{ idea, interests, skills, languages, layers, difficulty, duration_weeks, count, notes (description), research?,
  context: { docs: { [earlierFile]: content } }, nvidia_model, temperature, top_p, max_tokens, enable_thinking,
  nvidia_api_key? }` — `context.docs` contains **only** earlier files that are `done` (in plan order), each already
  truncated by the server to its documented budget. A failure does not block later files; their `carriedFiles`
  excludes the failed sibling and their row says how many earlier files it actually carried.
- **Failure:** the row becomes `failed` with the server’s message (verbatim, truncated to 1 line + tooltip) and a
  `Retry` action; the queue continues with the next row. After the queue ends with any failure the view shows a
  warning `Notice`: `2 of 5 files are ready. Retry the failed files individually — the queue does not block on them.`
- **Retry:** re-sends that file only, carrying every earlier file that is currently `done`. On success the content
  replaces the failed slot. Any **later** file whose `generatedAt` is older than the retried file’s new
  `generatedAt` becomes `STALE` (square plate + tooltip `Generated before PLAN.md was regenerated.` + `Re-run`),
  because its context did not include the new version. This is the only staleness rule.
- **Re-run all five:** `Button variant="secondary"` in the request bar, opens the existing confirm `Dialog`
  (“Re-running replaces all five documents…” Cancel / Re-run). On confirm every row returns to `queued`; existing
  content is kept until its replacement arrives (the row shows `Queued · replacing`), and each success replaces the
  text. A failure keeps the previous content with the `STALE` plate + Retry — no silent data loss.
- **Preview auto-follow:** when a file completes, the preview switches to it **unless** `userSelected` is true
  (set the first time the user clicks a queue row in this run). While a file is generating, the preview shows that
  file’s skeleton with the status line `Generating ARCHITECTURE.md — request 2 of 5 · carries 1 earlier document.`

### 7.2 Layout — 1440

```
VIEW HEADER (04 / DOCUMENTS · h1 “Project documents” · ledger: idea title + source pill)
  ── 2px rule ──
REQUEST BAR (1–12, 56 px, 1 px top/bottom rule)
  REQUEST PLATE │ “5 files · one request each · complete project context”
                │ “2 of 5 done · ARCHITECTURE.md generating (12s)”          [Re-run all five] (secondary)
                │ (before start: “Not started” + [Generate starter pack] (primary))
CONTEXT RAIL (1–12, 64 px, 5 cells, vertical hairlines)
  PROJECT          │ PROFILE                     │ RESEARCH              │ ENGINE                   │ SIBLINGS
  [MapPin] title    │ 640 chars · 3 lang · 2 layers│ Dossier ready / none  │ Ultra 550B · thinking on │ “0–4 earlier files,
  Placemarked       │                             │                       │                          per request”
┌ REQUEST LEDGER 1–3 ┐ ┌ PREVIEW 4–9 ─────────────────────────────────┐ ┌ HANDOFF 10–12 ─────────┐
│ 01 PRD.md      Done│ │ TOOLBAR (sticky 56) PRD.md · Copy Download   │ │ HANDOFF · ASSEMBLED    │
│ 02 ARCHITECTURE … │ │         ZIP (primary when 5/5) · Re-run      │ │ AGENTS.md              │
│ 03 BRAIN.md  Queued│ │ MARKDOWN VIEW (72 ch)                       │ │ [Copy] [Download]      │
│ 04 PLAN.md   Queued│ │                                             │ │ (enabled when 5/5)     │
│ 05 PLAN-DAY  Queued│ │                                             │ │                        │
│ each row: status + │ │                                             │ │                        │
│ “carries N siblings”│ │                                             │ │                        │
└────────────────────┘ └─────────────────────────────────────────────┘ └────────────────────────┘
```

- The view still uses the three-pane logic ≥1200, 2-pane 1024–1199 (handoff below the preview), single column
  <1024 (queue → toolbar → preview → handoff) — `03` §4.4 retained, with the queue replacing the plain nav.
- **One primary per view:** before the run the request bar’s `Generate starter pack` is primary and ZIP is
  disabled; after the run the request bar’s action is secondary and the toolbar’s ZIP is primary (enabled only at
  5/5). No state has two primaries.

### 7.3 Request ledger rows (`if-docqueue`, `if-docrow`)

**Desktop row, 60 px** (mobile 64 px), separated by 1 px `--rule`; active row `--pale-sage` + forest text + 600
(existing nav styling):

```
[01]  PRD.md                                        ● Done · 12,480 chars
      Product requirements · carries 0 earlier docs                    [View]
```

| Part | Spec |
|---|---|
| numeral | `01`–`05`, `--fs-micro`/600 tabular `--muted-forest`; active `--forest` |
| file | `PRD.md` `--fs-support`/600 `--forest`; active 600 |
| purpose | `--fs-chip`/400 `--muted-ink`, one line, `text-overflow: ellipsis`; hidden <1024 |
| status | lamp 8 px + word 12/500: `Queued` (idle lamp), `Generating… 12s` (forest pulse lamp + tabular seconds), `Done · 12,480 chars` (forest lamp), `Failed` (`--error-ink` + error lamp), `Stale` (warning plate) |
| sibling line | `carries 2 earlier docs` 11/500 `--muted-forest` (hidden <1024; the context rail carries the summary) |
| action | `Retry` (`Button ghost sm`, `RotateCw` 14) only when `failed`; `View` chevron/`ArrowRight` 14 when `done`; nothing while `queued/generating` |
| states | `queued`: row not clickable (aria-disabled); `generating`: not clickable, `aria-busy`; `done`: row is a button, opens the preview; `failed`: row is not a button, Retry is; `stale`: `STALE` plate + `Re-run` ghost sm |
| focus | roving tabindex across the five rows (Up/Down/Home/End), like the v2 DocumentNav; Retry buttons are separate tab stops after the row |
| a11y | each row has `aria-label` = `Request 2 of 5: ARCHITECTURE.md, generating` (state included); status changes announce once per file via a single `role="status"` (“ARCHITECTURE.md ready — 4 files to go”) |

**<1024:** the queue is a **vertical list above the preview** (not a horizontal tab strip — status detail matters
more than height here). Rows are full width, 64 px, with the Retry button 44 px on the right; purpose hidden,
sibling line shown under the file name (two lines fit). The toolbar is not sticky below 768 (one sticky element
max: none).

### 7.4 Context rail (`if-contextrail`)

- **Anatomy:** `<section class="if-contextrail" aria-label="Request context">` with 5 cells:
  `PROJECT` (MapPin 14 + idea title truncated to 1 line + word `Placemarked`), `PROFILE`
  (`640 description chars · 3 languages · 2 layers`), `RESEARCH` (`Dossier ready` / `No dossier — idea only`),
  `ENGINE` (`Ultra 550B · thinking on`), `SIBLINGS` (`0–4 earlier files, per request` + `limit 6,000 chars each`).
- **Geometry:** height 64 px (2 × 32) at ≥1024; 1 px top/bottom rules; 5 equal cells with 1 px vertical hairlines;
  cell padding 12/16; label `--fs-micro`/600/0.14em uppercase `--muted-forest`; value 13/500 `--ink` (truncate 1
  line with `title` for the full value); MapPin 14 forest in the PROJECT cell, `aria-hidden`, word `Placemarked`
  visible.
- **Honesty:** the rail reports the snapshot actually attached to the requests (generation profile, research
  presence, engine settings), not live form edits; sibling counts are per request and are repeated on each row.
- **Responsive:** 1440/1280 one row of 5; 1024 two rows (3 + 2); 768 two rows (3 + 2); 390/360 a 2-column grid
  (3 rows: PROJECT + PROFILE / RESEARCH + ENGINE / SIBLINGS spanning 2). No horizontal scroll.

### 7.5 Preview, toolbar, ZIP, handoff (retained, one change each)

- **Toolbar:** filename + `Copy` (secure-context fallback chain unchanged) + `Download MD` + `ZIP` + `Re-run` (opens
  the confirm dialog). `ZIP` is `Button variant="primary"` only when 5/5 done; otherwise disabled with
  `aria-disabled` and tooltip `Available when all five documents are done.` The per-file `Download` and `Copy` are
  enabled only when the active file is `done`.
- **Generating preview:** the active generating file shows a document-shaped skeleton (title line + ruled prose
  lines, no shimmer) + the status line; never the previous file’s text mislabelled as the new one.
- **Handoff:** unchanged forest panel, but enabled only at 5/5 (copy `Assembled in-browser once the five documents
  are ready.` before that). It remains the product’s second and last forest surface.
- **ZIP:** six entries (five docs + `AGENTS.md`) when 5/5; never a partial ZIP (a missing file must not be silently
  absent from a “pack”).
- **Copy failure:** unchanged inline error + adjacent Download (`03` §4.4, audit R9).

### 7.6 Documents responsive

| Width | Request bar | Context rail | Queue | Preview |
|---|---|---|---|---|
| **1440** | one row: plate + copy + status + secondary action | 5 cells, 64 px | 1–3, sticky top 24, rows 60 | 4–9 + toolbar sticky; handoff 10–12 |
| **1280** | same | 5 cells | 1–3 (257) rows 60 | 4–9 (538) |
| **1024** | two lines (copy wraps) | 2 rows | 1–3 (204), purpose hidden, rows 60 | 4–12; handoff below preview |
| **768** | two lines | 2 rows | vertical list above preview, full width, rows 64 with Retry | toolbar action row (2×2 grid), not sticky; handoff full width after preview |
| **390/360** | stacked (copy / status / action) | 2-column grid (3 rows) | full width, rows 64, Retry 44 | actions 2×2 (44 px), body 1 rem/1.68; handoff buttons full width |

No horizontal page scroll; markdown tables and code scroll inside their own wrappers (`03` §7).

### 7.7 Documents copy deck

Plates: `REQUESTS`, `PROJECT`, `PROFILE`, `RESEARCH`, `ENGINE`, `SIBLINGS`, `PLACEMARKED`, `STALE`.
Statuses: `Queued`, `Generating… {n}s`, `Done · {n} chars`, `Failed`, `Retry`, `Re-run`, `View`.
Request bar: `5 files · one request each · complete project context` and `{n} of 5 done · {file} generating ({n}s)`
or `Not started`; `Generate starter pack`; `Re-run all five`.
Context rail: `{n} description chars · {n} languages · {n} layers`; `Dossier ready` / `No dossier — idea only`;
`{model} · thinking on`; `{n}–{n} earlier files, per request`; `limit 6,000 chars each`.
Auto-follow line: `Generating {file} — request {n} of 5 · carries {n} earlier document(s).`
Failure notice: `{n} of 5 files are ready. Retry the failed files individually — the queue does not block on them.`
Fallback: the existing `FallbackNotice` stays on Ideas/Project per payload; in Documents each row shows a small
`TEMPLATE` plate after its status when `source === "fallback"`, and the pack-level `StatusPill` reports the majority
source honestly (`AI · nvidia` / `Template fallback` only when all five are fallback; mixed = `Mixed sources`).

## 8. Placemark icon rules (`14` R2)

### 8.1 The icon

**`MapPin` from `lucide-react`.** Verified present as a named export in the installed package
(`node_modules/lucide-react/dist/esm/icons/map-pin.mjs`; import `{ MapPin }` — no dynamic lookup). `Bookmark` is
**not** used and must not be substituted: a bookmark reads as “saved page” and shares a family with the existing
`FileText`/`FolderArchive` document icons, while a map pin is the only “placed on a map” sign in the product and is
the visual identity of the placed project. Props everywhere: `strokeWidth={1.75}`, `strokeLinecap="round"`,
`strokeLinejoin="round"`, `color="currentColor"`, never filled.

### 8.2 Sizes and colour

| Context | Size | Colour | Container |
|---|---|---|---|
| Idea action button (Ideas, ×3) | **16** | `--forest` (10.78:1 on `--warm-white`) | inside `Button secondary md`; on hover/active the icon follows the text colour (`--forest`, button never turns forest at rest) |
| Project header state marker | **18** | `--ink-on-emphasis` (warm-white, 10.78:1 on forest) | inside the 24 px `PLACEMARKED` plate (forest fill, 2 px radius) |
| Documents context rail (PROJECT cell) | **14** | `--forest` | inline before the word `Placemarked`; `aria-hidden` |
| Anywhere on forest | — | `--ink-on-emphasis` only | never `--soft-sage` for the pin (state must not look disabled) |

### 8.3 Placement — where the pin may appear (and nowhere else)

| # | View | Placement | Role | Label |
|---|---|---|---|---|
| 1 | Ideas — each of the three sheets | action row, left of the label | **affordance** (not a state) | `Placemark this project`; `aria-label="Placemark this project: {idea title}"` |
| 2 | Project — header | above the h1 | **state marker** | visible plate word `PLACEMARKED`; icon `aria-hidden`; paragraph is real text |
| 3 | Documents — context rail | PROJECT cell | **state marker reference** | visible word `Placemarked`; icon `aria-hidden`; the cell also names the project |

Exactly **one state marker per view**. Placing another project replaces the current one (the previous idea is
deselected; no multi-placemark state exists). The action affordance may appear three times on Ideas because it is a
control, not a mark.

### 8.4 Accessible labels (verbatim)

- Action: visible `Placemark this project`; accessible name `Placemark this project: {title}` (adds the sheet title
  so three identical visible labels are distinguishable in a screen-reader list).
- Header: the plate text `PLACEMARKED` is the accessible name source; the pin is `aria-hidden="true"`.
- Rail: visible `Placemarked` plus the idea title in the same cell; pin `aria-hidden="true"`.
- Never an icon-only placemark control; never a `title`-only label; never a tooltip as the only label.

### 8.5 Forbidden uses

1. Decorative pins — in headings, empty states, notices, the Guide, Settings, the nav rail, or the ZIP/handoff.
2. Replacing or decorating the rank numeral/filing tab; the rank is the sheet’s primary identifier.
3. A pin used as a **state marker on an unplaced sheet** (the action icon is allowed; a “chosen” pin is not).
4. More than one state marker in a viewport; the pin never becomes a badge wall.
5. Filled/solid variant, two colours, rotation, mirroring, bounce, float, pulse, or any animation other than the
   button’s 80 ms press `translateY(1px)`.
6. A pin as a list bullet, a progress glyph, a fit indicator or a drag handle.
7. A second marker language (e.g. `Bookmark`) used alongside `MapPin`.
8. Displaying the pin on top of `--stone` as a control (control boundaries never sit on stone; a plate supplies the
   surface when the pin is not inside a button).

---

## 9. Session persistence affordance (`14` R8)

### 9.1 What is saved, where

Stored in **`sessionStorage`** under `ideaforge.workspace.v1` (per tab; a reload or route change preserves it; closing
the tab clears it). The NVIDIA key is **not** in this snapshot — it stays in `localStorage["ideaforge.nvidia.key"]`
exactly as v2 (`lib/nvidia.ts`), and is only ever read into memory.

```jsonc
{
  "version": 1,
  "savedAt": 1764643200000,
  "lastView": "documents",
  "profile": { "interests": [], "skills": [], "notes": "…description…",
               "languages": ["TypeScript"], "layers": ["Frontend"], "difficulty": "medium", "duration_weeks": 12 },
  "engine": { "model": "nvidia/nemotron-3-ultra-550b-a55b", "temperature": 1, "top_p": 0.95,
              "max_tokens": 16384, "enable_thinking": true },
  "generation": { "ideas": [], "source": "llm", "provider": "nvidia", "requestedCount": 3, "returnedCount": 3,
                  "discardedCount": 0, "profile": {}, "engine": {}, "receipt": {} },
  "selectedIdeaId": "idea_01",
  "save": { "status": "idle" },
  "research": { "status": "ready", "ideaId": "idea_01", "dossier": {}, "source": "llm", "provider": "nvidia" },
  "docs": { "status": "done", "ideaId": "idea_01",
            "entries": [ { "file": "PRD.md", "status": "done", "content": "…", "carriedFiles": [],
                           "source": "llm", "generatedAt": 0 } ] },
  "mentor": { "turns": [] }
}
```

**Write policy:** flush on a 400 ms debounce after workspace changes; also flush on `pagehide` and on
`visibilitychange` → hidden. **Never write during streaming** — only on `done` (a partial stream is not a
workspace). Cap the serialised snapshot at ≈ 3.5 MB; when `setItem` throws `QuotaExceededError`, retry without the
mentor turns, then without `files.files` content (keep statuses + `generatedAt`, mark documents “content not
restored”), then without the research dossier, then on failure keep the in-memory workspace and show the Settings
line `Session snapshot too large to save — this session will not survive a reload.` (never silent, never a crash).

**Restore policy:** on mount, parse + shape-check (`version === 1`, required keys); invalid → start fresh with no
error UI. Valid → hydrate the reducer, then honour the URL hash when it names a view (deep link wins); if the hash is
missing/default, restore `lastView` (e.g. reload on `#/documents` stays on Documents with its five rows and preview
state). Gates are recomputed honestly after restore; a gated view renders its gated empty state, never a crash.

### 9.2 How it is shown

1. **Restore line** (first view after a reload only): 44 px, 1 px top/bottom `--rule`, full content width, directly
   under the view header rule:
   `[Save 14 forest] Workspace restored from this tab — 3 sheets · 5 documents · saved 12:41` (13/500
   `--muted-forest`, counters real) + `Session settings` ghost `sm` on the right (navigates to Settings §02; it does
   not clear anything). It is removed on the next navigation, with no fade and no toast.
2. **Settings §02 Session** (source of truth): rows `Saved` (local time from `savedAt`), `Size` (`n KB`),
   `Contains` (`3 sheets · 5 documents · research` or `No workspace yet`), `Where` (`This tab’s sessionStorage`);
   hint: *“The workspace snapshot survives reload and navigation in this tab. Closing the tab clears it. The NVIDIA
   key is stored separately in this browser only if you saved it.”*; `Clear session` danger button + the existing
   confirm dialog.
3. **No toast**, no banner on every view, no “autosaved” blinking; one quiet line and one settings section.

### 9.3 Clear session — exact effect

`Settings → Clear session` (dialog exists; focus on Cancel, Escape closes) on confirm:
1. `sessionStorage.removeItem("ideaforge.workspace.v1")`, `clearSessionId()` (removes `ideaforge_session`);
2. `dispatch workspace/reset` (in-memory profile/generation/selection/research/files/mentor cleared; models catalogue
   kept; **saved key kept** — Forget removes that, per v2 contract);
3. route to `#/atelier`, focus the `<h1>`, toast `Session cleared` (Settings is the only view allowed a toast);
4. the restore line never appears again (nothing to restore).
Dialog copy (replace v2): *“Clears the saved workspace in this tab: profile, project description, languages, layers,
the selected project, its research and the five documents. It also clears the session id. The saved NVIDIA key is
not deleted — Forget removes that. You will return to the Atelier.”*

---

## 10. Motion hand-off — existing tokens only (`02` §9)

| Trigger | Change | Timing / easing | Must not |
|---|---|---|---|
| Slot state change (waiting → composing → ready) | lamp fill / opacity; state word cross-fades (opacity only) | 140 ms `--ease-out` | move, resize, reflow the caption; animate text metrics |
| Slot skeleton → real content (on `done`) | opacity cross-fade 1 → 1 over skeletons; content never starts at `opacity: 0` | 140 ms `--ease-out` | translate/scale/height animation; staggered reveal of lines; typewriter |
| Thinking console appears | the band is already in flow (no height animation); console content fades in | 200 ms `--ease-out` | animate height, scroll-jack, smooth-scroll the page |
| Thinking text append | text appears instantly; counter updates instantly | 0 | per-token/per-line animation, gradients, blinking caret |
| Follow/auto-follow | `scrollTop` assignment | 0 | smooth scrolling |
| Phase lamp change | background/opacity, 140 ms; `running` pulse 1200 ms opacity 1 → .45 (functional loop) | — | sequenced/fake phase animation; >1 pulsing lamp |
| Elapsed counter | text updates once per second | 0 | tween/counting animation |
| Cancel | button state 140 ms; board restore immediate | — | page transition, fade-out of sheets |
| Completion band collapse (232 → 44 px) | instant band swap + `scrollBy` compensation | 0 | height animation, smooth scroll |
| Genre/sheet entrance on first route into Ideas | the single authored reveal: `opacity 0→1`, `translateY(8px)→0` on the board, `--dur-reveal` `--ease-emphasis`; sheets stagger `--stagger-step` ≤ `--stagger-max-ms`, opacity only | 360 ms / 48 ms | repeating the reveal on completion; animating paper edges/tabs |
| Placemark press | button press `translateY(1px)`; no pin animation | `--dur-instant` | bounce, drop/pin animation, map metaphor motion |
| Documents row status change | lamp/word 140 ms; no row movement | `--ease-out` | reordering rows, height animation, progress bars |
| Request bar status | text swaps instantly; 2 px functional loading rule while any request is in flight | 1100 ms loop | fake per-file progress percentages |
| Restore line | appears with the view (no animation), removed instantly on navigation | 0 | slide-in, toast |

**Must stay perfectly still:** the three sheet frames and their column widths, rank numerals, genre captions, all
metadata plates, the action row, the file/status columns of the request ledger, the context-rail cell dividers, the
focused element under a pointer, and any numeral/counter.

**`prefers-reduced-motion: reduce`:** every duration 0 ms; no transform anywhere; the running lamp is static
(the word carries the state); the slot skeleton pulse is off; console auto-follow is instant; the completion band
swap and its `scrollBy` are instant (they are not animations); the single reveal renders at final state
immediately. Content is never opacity-gated by an animation.

---

## 11. Responsive matrix — 1440 / 1280 / 1024 / 768 / 390 / 360

| Surface | **1440** | **1280** | **1024** | **768** | **390** | **360** |
|---|---|---|---|---|---|---|
| Shell | rail 84; pad 48; 12 col / 24 | rail 84; 12/24 | rail 84; pad 32; 12/20 | bottom nav; pad 32; 8/16 | bottom nav; pad 20; 4/12 | pad 16; 4/12 |
| Atelier hero | h1 1–8, rail 9–12 | same | 1–7 + rail | stacked, rail as RunStrip under §04 | single column | single column |
| §01 description | 140 px, content 608 | 140, 538 | 120, 428 | 120, full width | 104, full width | 104 |
| Languages | 5 rows, label 96 + chips | 5 rows | label 80 + chips | label above chips | 2 chips/row, group plate above | same |
| Layers ladder | 8 rows × 40, 3 groups | same | 8 × 40 in 428 | 8 × 44, full width | 8 × 44 | same |
| Composition summary | sticky margin 292 | sticky 257 | strip 3 cells (rail hidden) | strip 3 cells | strip 3 cells | strip 3 cells |
| Streaming band | rail 44 + console 188 | same | 44 + 160 | 44 + 140 | 44 + 120 | 44 + 120 |
| Phase rail | 5 cells + state words | same | 5 cells, state hidden | 5 cells, state hidden | 5 cells, label + numeral | same |
| Idea sheets | 01: 3 zones; 02: 208/608/292; 03: 208/608/292 | same | 204/428/204; 02 features 1 col | single column, 3 genres | single column | single column |
| Sheet action | right hint | right hint | hint hidden | full-width button | full-width 44 | full-width 44 |
| Project header | title block 9–12 | same | block 204 stacked rows | block as 3-row strip | block 2-col strip | same |
| §04 stack panel | 2×2, 4–12 (876) | 2×2 | 2 cols (652) | 2 cols (704) | 1 col, 4 stacked | same |
| Documents | 3-pane + rail + queue rows 60 | 3-pane | 2-pane; queue 204, rows 60 | single col: rail → queue → toolbar → preview → handoff | single col, rows 64, actions 2×2 | same |
| Context rail | 5 cells, 64 px | 5 cells | 2 rows (3+2) | 2 rows (3+2) | 2 cols × 3 rows | same |
| Placemark marker | plate + note above h1 | same | plate + note | plate + note | plate only (note hidden <480) | plate only |
| Touch targets | 32/40 | 32/40 | 32/40 | ≥44 | ≥44 | ≥44 |
| Sticky elements | Atelier: index + rail + bar; Documents: toolbar + queue | same | index + bar; Documents toolbar | bar only; no toolbar sticky | bar above nav | same |

**Hard rules at every width:** no horizontal page scroll (only inside markdown tables/code wrappers); no text
overlap; no clipped focus ring; no fixed element covering content; measure ≤ 72 ch; hero copy ≤ 3 lines at 360;
long descriptions/titles/stack values wrap with `overflow-wrap:anywhere`; the console scrolls inside itself; the
three sheet grids stay within their columns at 360.

---

## 12. Acceptance checklist (QA; each item pass/fail)

### 12.1 Atelier
- [ ] Four numbered sections always: `01 BRIEF · 02 STACK · 03 ENGINE · 04 LOGIC`; tabs on the rules; headings at the content column.
- [ ] Project description is the first control in §01, 140/120/104 px tall, counter `n / 1,000`, hint names “passed verbatim”; ≥900 chars uses `--warning-ink`; counter does not announce per keystroke.
- [ ] Languages: 12 buttons in 5 groups (`WEB · GENERAL · SYSTEMS · MOBILE · DATA`), `aria-pressed`, selected = forest + `Check`, 32/44 px, keyboard operable; request order is the canonical order.
- [ ] Layers: 8-row vertical ladder in 3 groups (`BUILD · SPECIALISE · OPERATE`) with ordinals 01–08, roving tabindex, `aria-pressed`, selected pale-sage + `Check`, 40/44 px.
- [ ] Composition summary in the margin at ≥1024 (4 rows + chosen lists + clear) and a 3-cell strip below 1024; counts are real.
- [ ] Specific tools: collapsed 44 px; visible only for categories implied by selected layers; never shows the languages category; writes `skills`; disabled with reason when no layer is selected.
- [ ] Mode switch absent; `Profile.mode`/`effectiveProfile` removed everywhere; handoff no longer prints a mode.
- [ ] Generate validation: description **or** interest sufficient; error in the bar + field `aria-invalid`; Generate never disabled for missing input.
- [ ] RunCard rows: Description, Stack, Horizon, Difficulty, Engine, Sheets; BriefIndex 4 rows; both honest.
- [ ] No horizontal scroll at 1440/1280/1024/768/390/360; description 16 px (no iOS zoom); first input above the sticky bar at 390.

### 12.2 Streaming / Ideas
- [ ] Pressing Generate routes to `#/ideas` immediately; the stream is owned above the view and survives navigation.
- [ ] Three labelled slots visible before the first token: `01 · Composing`, `02 · Waiting`, `03 · Waiting` (or the server’s real order), each shaped like its final genre.
- [ ] Phase rail: five lamps + words real (`BRIEF → ENGINE → STREAM → GUARD → RANK`), driven only by `phase` events; fallback = warning plate, not a sixth lamp.
- [ ] Thinking console: mono 12 px, capped height, auto-follow, `Follow output` appears on scroll-up, `role="log" aria-live="off"`, no per-token announcements; `thinking:false` empty state honest.
- [ ] Elapsed `mm:ss` from the real start; Cancel works, aborts the request, keeps previous sheets or gated state honestly.
- [ ] On `done`: three frames fill in place (no width/column change), captions show genres, band collapses to the 44 px receipt strip, scroll compensation keeps the first sheet in place, completion announced once.
- [ ] Fallback: `TEMPLATE FALLBACK` plate + `FallbackNotice`; fewer than 3 ideas: real count + `Not returned` captions + info Notice; error: three `Failed` frames, no invented ideas.
- [ ] No layout shift of the sheet frames at any width (before/after rects of the three frames share `x`/`width`).

### 12.3 Ideas (three layouts)
- [ ] Three visibly different compositions: narrative dossier / feature ledger / build sheet; a blind screenshot test can name each without reading the copy.
- [ ] Equal weight: identical title role, rank, caption height, padding, action row; no emphasis plate, no shadow, no “top pick”.
- [ ] Each sheet keeps rank, title, domain, difficulty, duration, why-fits, fit band, stack and exactly one `Placemark this project` action with `MapPin` 16 and a title-bearing accessible name.
- [ ] 02 features render in 2 ruled columns ≥1200 and 1 column below; 03 roadmap spine renders steps verbatim; 01 summary uses the lede role.
- [ ] Placemark selects the idea and routes to Project; returning to Ideas shows the text plate `PLACEMARKED` on that sheet only.
- [ ] 1440/1024/768/390: no horizontal scroll; title never clips; action full width on mobile; heights consistent within a genre.

### 12.4 Project
- [ ] Header shows exactly one state marker: `MapPin` 18 + `PLACEMARKED` plate above the h1; no pin in the title block; icon `aria-hidden`, word visible.
- [ ] §01 shows the idea summary and the snapshot description verbatim under `YOUR BRIEF · PASSED VERBATIM`; honest line when empty.
- [ ] §04 “What we’re building with”: 2×2 ruled tables — your languages (grouped, selected only, count), your layers (ordinals, grouped), model stack, skills used; empty states honest; snapshot (not live form) is used.
- [ ] Sections 02/03/05/06/07/08 unchanged in composition and states; gating unchanged.
- [ ] No horizontal scroll at 1440/1024/390; title block collapses correctly; marker fits at 360.

### 12.5 Documents
- [ ] Exactly five sequential `POST /api/project-files/:doc` requests in the order `PRD → ARCHITECTURE → BRAIN → PLAN → PLAN-DAY`; no single-pack request.
- [ ] Each later body contains `context.docs` with every earlier **done** file; `carriedFiles` matches the network payload; per-row line states the count.
- [ ] Five rows with real states `Queued / Generating… ns / Done · n chars / Failed`; no fake completion; only one `generating` at a time.
- [ ] Per-file `Retry` re-sends only that file and does not block the queue; later stale docs get the `STALE` plate + `Re-run`.
- [ ] Context rail shows PROJECT (with `MapPin` 14 + `Placemarked`), PROFILE (description chars, languages, layers), RESEARCH, ENGINE, SIBLINGS (real count).
- [ ] Preview/copy/download/ZIP/handoff retained: ZIP only at 5/5 (primary), handoff only at 5/5, per-file copy/download only on done, copy fallback chain works.
- [ ] Re-run all five confirms, replaces content on success, keeps previous content + `STALE` on failure.
- [ ] 1440/1024/768/390: no horizontal scroll; queue rows readable; retry target ≥44 px on coarse pointers.

### 12.6 Persistence / placemark / system
- [ ] Reload after Ideas → Project → Documents → Atelier restores profile, description, languages/layers, selection, research, documents; restore line shows real counts and time; route restored.
- [ ] `Clear session` clears the snapshot + session id, keeps the saved NVIDIA key, routes to Atelier, copy is truthful.
- [ ] Quota failure path produces the honest Settings line (not a crash, not a false “saved”).
- [ ] `MapPin` appears only in the three placements of §8.3; sizes 14/16/18 as specified; no decorative pin anywhere.
- [ ] `lucide-react` only; no emoji/Unicode; focus rings unclipped; one `<h1>` per view; `aria-busy`/`role="status"`/`role="alert"` wired once per concern.
- [ ] `prefers-reduced-motion`: identical layout, no transforms/pulses/smooth scroll; content never opacity-gated.

---

## 13. Predicted scores (design-director rubric, 0–10)

| Component | Predicted | Why it clears 9.0 |
|---|---|---|
| Project description field | **9.0** | First control, generous measure, honest counter and verbatim hint; replaces a disguised “notes” field. |
| LanguagePicker (12 / 5 groups) | **9.1** | Two distinct decisions instead of a 54-chip wall; grouped, counted, keyboard real, composed in the margin. |
| LayerStack (8 / vertical) | **9.2** | The section signature: a stack cross-section with ordinals, groups and roving keyboard; visibly *structure*, not tags. |
| CompositionSummary + tools disclosure | **9.0** | The palette is derived and honest about what the fit chips match. |
| Streaming workspace | **9.3** | Three labelled slots + real phases + real reasoning + cancel + elapsed; no dead spinner anywhere. |
| Thinking console | **9.2** | Mono machine voice, capped, auto-follow with pause, no fake typing. |
| Phase rail | **9.2** | Five lamps + words driven only by server events; fallback named without a sixth lamp. |
| Slot frames / completion handoff | **9.3** | Slots are the real sheets; completion is a fill with scroll compensation — no shift. |
| 01 Narrative dossier | **9.2** | Lede + specimen note make a real essay; equal frame keeps parity. |
| 02 Feature ledger | **9.2** | Two-column ruled inventory with counted ordinals; the only place features lead. |
| 03 Build sheet | **9.2** | Spine + title block; the only drawing on the board. |
| Three layouts as a system | **9.3** | Three genres, one frame, no top pick — the requirement is structural, not cosmetic. |
| Placemark system | **9.0** | One icon, three placements, strict rules, accessible labels; earned by choice. |
| Project header + brief note | **9.1** | The placed project is marked and explained in the user’s words. |
| §04 stack composition | **9.2** | Grouped, counted, ruled specification; not a chip wall. |
| Documents request ledger | **9.2** | Five real requests, five states, sibling counts, per-file retry, no fake pack. |
| Context rail | **9.1** | Makes “full context + N siblings” visible; honest per request. |
| Persistence affordance | **9.0** | Truthful copy, one restore line, real Settings ledger, safe clear. |
| **Atelier overall** | **9.2** | Replaces the dead spinner and the 54-chip wall; four honest bands; composition is the page. |
| **Ideas / streaming overall** | **9.3** | The strongest surface: a live bench that resolves into three genuinely different sheets. |
| **Project overall** | **9.1** | Placed, explained, specified; the rest of v2 is untouched. |
| **Documents overall** | **9.2** | Per-file truth replaces one opaque request. |
| **System overall (v3)** | **9.2 / 10** | Target ≥ 9.0 met on paper; the risks below are the only paths below 9.0. |

**Why not 10:** (1) the console + phase rail add vertical furniture before the first sheet on small screens — mitigated
by the 44 px rail / 120 px console floor, but it is still 164 px of instrument before the first idea; (2) three
different heights for three sheets are honest but a long feature list can make 02 much taller than 01, so the
equal-weight claim is about treatment, not equal pixel height; (3) per-file sequential generation can take minutes,
and the UI must keep proving it is alive (elapsed, counters, row states) without faking progress.

**Risks that would drop the score below 9.0**
1. **Reintroducing a skeleton layout that differs from the final sheets** (e.g. keeping the v2 `SkeletonCard`) —
   breaks the no-layout-shift promise; the slots must be the real genre frames.
2. **Streaming state stored inside `IdeasView`** — navigating away kills/resets the stream; state must live in `App`.
3. **Copying the mode switch or the 54-chip palette back in** — contradicts R1 and re-creates the v2 wall.
4. **Skipping scroll compensation** at band collapse — the sheet jumps under the reader at the exact moment of success.
5. **Faking per-file progress or completion** in Documents — the one thing `02` §12.24 forbids outright.
6. **SessionStorage quota ignored** — five long documents can approach the 5 MB tab limit; the fallback path is
   required, not optional.

---

## 14. Engineer contract (no questions left)

### 14.1 New components (`src/components/**`, `if-*` BEM)

| File | Component | Notes |
|---|---|---|
| `atelier/ProjectDescription.tsx` | `if-describe` | textarea + counter + hint; uses `Profile.notes` |
| `atelier/LanguagePicker.tsx` | `if-languages`, `if-langchip` | 5 groups × 12 chips; data from a new `LANGUAGES` const in `src/lib/tech.ts` |
| `atelier/LayerStack.tsx` | `if-layerstack`, `if-layerrow` | 3 groups × 8 rows; `LAYERS` const in `src/lib/tech.ts` |
| `atelier/CompositionSummary.tsx` | `if-compsummary` | replaces `SkillSummary` usage in §02 (SkillSummary may stay for the tools list) |
| `atelier/SpecificTools.tsx` | `if-tools` | derives `TECH_GROUPS` rows from selected layers; writes `skills` |
| `ideas/StreamComposer.tsx` | `if-composer`, `if-phaserail`, `if-console` | rail + console band (renders only while composing) |
| `ideas/SlotSheet.tsx` | `if-sheet__caption`, skeleton variants | wraps the three genre sheets in skeleton state |
| `ideas/sheets/DossierSheet.tsx` | `if-sheet--dossier` | layout 01 |
| `ideas/sheets/FeatureLedgerSheet.tsx` | `if-sheet--ledger` | layout 02 |
| `ideas/sheets/BuildSheet.tsx` | `if-sheet--build` | layout 03 |
| `ideas/SheetAction.tsx` | `if-sheet__actions` | single `Placemark this project` button |
| `project/ProjectBriefNote.tsx` | `if-briefnote` | snapshot description |
| `project/StackComposition.tsx` | `if-stackpanel` (extend) | 2×2 grouped tables |
| `project/Placemark.tsx` | `if-placemark` | the state marker (also reused in the Documents rail with size 14) |
| `documents/DocQueue.tsx` | `if-docqueue`, `if-docrow` | five request rows, roving keyboard, retry |
| `documents/ContextRail.tsx` | `if-contextrail` | five cells, placemark cell |
| `documents/RequestBar.tsx` | `if-requestbar` | copy + status + primary/secondary action |
| `shared/RestoreLine.tsx` | `if-restoreline` | one-shot restored status line |
| — | `src/lib/languages.ts` | `LANGUAGES` (12, 5 groups, canonical order), `LAYERS` (8, 3 groups, canonical order) |
| — | `src/lib/persist.ts` | snapshot read/write/validate/clear + quota fallback |
| — | `src/lib/stream.ts` | POST-SSE parser (`fetch` + `ReadableStream`, `AbortController`) |

### 14.2 Modified files

- `src/App.tsx` — stream state/actions, generate via `streamIdeas`, per-file docs runner, persistence hydrate/flush,
  restore-line flag, route-on-generate to Ideas, clear-session path.
- `src/lib/workspace.ts` — remove `GenMode`/`mode`/`effectiveProfile`; `Profile` gains `languages`, `layers`
  (description stays `notes`); `GenerationState` gains the `stream` slice; new `DocsState`/`DocQueueEntry`;
  reducer actions for stream and docs; `profilesEqual` updated.
- `src/lib/api.ts` — `streamIdeas(profile, engine, key, handlers, signal)` and `generateDocFile(idea, profile,
  engine, key, research, contextDocs, file)`; keep `generateIdeas`/`generateProjectFiles` for compatibility.
- `src/lib/docs.ts` — already the shared plan; add `carriedSiblingsFor(index, entries)` helper if useful.
- `src/lib/format.ts` — do not use `DOC_KEYS` order for the queue; keep `DOC_DISPLAY` for short names.
- `src/lib/tech.ts` — add `LANGUAGES`, `LAYERS`, `TOOL_GROUPS_FOR_LAYERS` (mapping in §3.6).
- `src/lib/handoff.ts` — drop the `Generation mode` line; add description, languages and layers to the handoff.
- `src/components/ideas/IdeasView.tsx` — composer band, slot board, genre sheets, state ownership.
- `src/components/ideas/IdeaSheet.tsx` / `IdeaBoard.tsx` / `SkeletonCard.tsx` — replaced by the genre sheets + slots
  (keep files only if reused; `SkeletonCard` retires).
- `src/components/project/ProjectView.tsx`, `ProjectHeader.tsx`, `StackPanel.tsx` — placemark, brief note,
  composition panel.
- `src/components/documents/DocumentsView.tsx`, `DocumentWorkspace.tsx`, `DocumentNav.tsx`, `DocumentToolbar.tsx`
  — queue + context rail + per-file states; `AgentHandoff` gains an enabled state.
- `src/components/settings/SettingsView.tsx` — session ledger + truthful copy + clear path.
- `src/styles/atelier-v2.css` (or a new `atelier-v3.css` imported after it) — all new classes; **no inline styles
  except the existing `--range-fill` precedent**.

### 14.3 Implementation order

1. `src/lib/languages.ts` + `workspace.ts` type changes (mode removal, languages/layers, stream/docs state).
2. `src/lib/stream.ts` + `App.tsx` stream wiring; verify real events by `curl`/network with the shipped endpoint.
3. Atelier §01 (`ProjectDescription`, validation) and §02 (`LanguagePicker`, `LayerStack`, `CompositionSummary`,
   `SpecificTools`); update RunCard/BriefIndex/hero/bar.
4. Ideas composer (phase rail, console, slots) and completion handoff; then the three genre sheets and the placemark
   action.
5. Project placemark + brief note + §04 composition.
6. Documents request bar, queue, context rail, per-file runner, retry/stale, ZIP/handoff gating.
7. Persistence (`persist.ts`, restore line, Settings).
8. Responsive passes 1440 → 360 in order; reduced-motion and keyboard pass; acceptance checklist.

### 14.4 Copy deck (verbatim unless a grammar fix is unavoidable)

Hero h1 `Describe it. Watch it think.` · lead `One description, twelve languages, eight layers. Three ranked sheets
composed live — then filed as five documents.` · description label `Project description` · placeholder/describe copy
(§3.2) · §02 lead `Languages are the material; layers are the structure. Both shape every idea; the optional tools
list is what the fit chips match.` · languages label `Languages` · layers label `Full-stack layers` · tool disclosure
`Specific tools` · bar hint `Exactly three, ranked by fit. Your description and stack are sent verbatim.` ·
streaming h1 `Composing three sheets` · completed h1 `Three sheets` · console plate `THINKING` · phase labels
`BRIEF · ENGINE · STREAM · GUARD · RANK` · state words `Waiting / Running / Done / Composing / Ready / Not returned
/ Failed` · slot captions `01 · Composing`, `02 · Waiting`, `03 · Waiting`; genres `Narrative dossier`, `Feature
ledger`, `Build sheet` · action `Placemark this project` + hint `Opens the project sheet.` · marker `PLACEMARKED` ·
project §04 title `What we’re building with` · brief plate `YOUR BRIEF · PASSED VERBATIM` · documents plates per
§7.7 · persistence copy per §9.2/§9.3.

---

## 15. Evidence index

| File | Content |
|---|---|
| `.design-review/design7/capture7.mjs` | baseline capture script (read-only): Atelier rest/customized at 1440/1024/390, first in-flight loading, Ideas skeleton, viewport captures |
| `.design-review/design7/capture7c.mjs`, `capture7d.mjs` | fixture-driven captures (real fallback payload / synthetic five-document fixture) for Ideas/Project/Documents geometry |
| `.design-review/design7/measure7.json` | Atelier 1440/1024/390 measurements, palette 958/1,131 px, loading probe, skeleton heights 157 px, Ideas identical-structure proof |
| `.design-review/design7/measure7c.json`, `measure7d.json` | Ideas sheets (identical zones 292/608/292; heights 314/308/308), Project sections (no placemark/description), Documents one request, reload reset |
| `v3base-01/02/02b/03/04/05` | Atelier rest and Customized at 1440/1024/390 (current UI) |
| `v3base-06/06b/34` | in-flight loading at 1440: bar-only status, no slots/thinking/cancel |
| `v3base-07/35/46/48` | Ideas composing state: 3 identical unlabelled skeletons at 1440/1024/390 |
| `v3base-08/36/47/49` | Ideas result: three identical sheets (08 is the in-flight skeleton file; 36/47/49 are the fixture-ready result at 1440/1024/390) |
| `v3base-37/38/39` (design7) + `a2b-13` | Project view: title block, no placemark, no description |
| `v3base-40/41/50/51/52/53` + `a2b-14` | Documents: one intro card → one generic skeleton → one request → 3-pane |
| `v3base-45` | post-reload reset (sessionStorage only `ideaforge_session`) |
| `capture7b.mjs` (timed out) | live-provider probe: no first result after 360 s while the UI showed only the bar status — the G3 evidence |
| `design5/a2b-11` | same baseline with a real LLM run (Ideas receipt + three sheets) |
| `design6/fixture-generate.json` | real captured fallback payload used for the fixture-driven captures |

**Limits of this evidence.** Chromium only; no Firefox/Safari pass. The live NVIDIA path did not answer inside the
review window (the UI showed only `Composing three sheets… (1s)` for 6+ minutes and the capture timed out), so
Ideas/Project/Documents geometry uses the fixtures named above; streaming states (§4) are **specification**, not yet
observable in the shipped UI. Full-page screenshots paint fixed/sticky elements at the first-viewport offset; every
overlap/height claim above was re-measured with viewport captures and computed styles.

