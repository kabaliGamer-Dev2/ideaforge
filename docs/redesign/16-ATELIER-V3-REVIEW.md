# 16 — Atelier v3: Independent Visual Review

**Reviewer:** Agent 2 (Design Director) · **Date:** 2026-12-02 · **Mode:** independent, read-only
**Inputs:** `14-ATELIER-V3.md`, `15-ATELIER-V3-VISUAL.md` (intent, predicted 9.2), `12-ATELIER-V2-REVIEW.md`,
shipped v3 source (`AtelierView`, `StreamComposer`, `IdeaSheet`/`IdeaBoard`, `ProjectHeader`, `DocumentsView`,
`persistence.ts`, `api.ts`, `atelier-v3.css`).
**Evidence:** `.design-review/design8/` — **54 screenshots** + `measure8.json`, `measure8b.json`,
`probe8.json`, `probe8c.json`. Base `:5199` → deterministic API `:5099` (blank key); real-stream captures
against `:5173` (real key); six widths 1440/1280/1024/768/390/360. No source edited; **zero console/page errors**;
no horizontal scroll at any width.

**Fixture provenance (disclosed).** Streaming *layout states* (slot 01→ready progression, timed reasoning)
were rendered with an in-page `fetch` SSE stub; **live-stream evidence is real** — `:5173` with the real key,
captured at 8 s and 25 s (real `reasoning_content`: 39 → 1,872 chars), then cancelled. Completion, genres,
Project, Documents and persistence use the deterministic `:5099` API (honest `source: fallback`, 3/3, 1 ms);
Documents mid-flight used a 900 ms per-request route delay, and the failed file a stubbed 500 (retry then
recovered for real). The key was never printed, logged or screenshotted.

---

## 1. Verdict

**The streaming experience genuinely feels alive, the three genres are real genres, and the per-file queue
reads as logic — not a progress toy. Atelier v3: 8.9/10.** The predicted 9.2 is **not met** (gap −0.3), and the
gap is entirely in *state completeness and density*, not in the new interaction craft: the specified Documents
`stale` state is dead code and never renders, cancel-with-no-previous-run is framed as a failure, and the
Atelier grew to 4,948 px at 1440 before the engine. Fix those three and the page clears 9.2.

---

## 2. Scorecard (0–10)

| Surface | Predicted | **Actual** | Why |
|---|---|---|---|
| **Atelier overall** | 9.2 | **8.9** | Description/languages/ladder/tools are real inputs with live marginalia; held back by length (4,948 px), a misleading zero-selection tools label and one dead empty-stack state on Project. |
| Atelier §01–§02 (description, languages, layers ladder, tools, composition margin) | — | **8.8** | Languages grouped 5 ways (12 chips), 8-row ladder with ordinals/groups/checks, margin COMPOSITION live (chars/languages/layers/tools), derived-tools disclosure. Loses for page length and the "54 implied" copy. |
| Streaming workspace (phase rail + thinking console + three labelled slots + elapsed + cancel) | — | **9.3** | The best object of the round: 5-cell phase rail with lamps+words, mono console with real reasoning and char counters, follow toggle, three genre-labelled slot frames with skeletons and honest foot lines, `ELAPSED 00:08`, cancel, **no layout shift** (header top 96 px before/during/after). |
| Ideas — three genres | — | **9.1** | Narrative dossier / feature ledger / build sheet are genuinely different compositions sharing one frame (caption, title size, metadata, why-fits, fit meter, stack, one action row). Equal title weight, no "top pick". Loses for height variance (+34 % build sheet) and repetitive fallback copy. |
| Project (placemark, brief, stack composition) | — | **8.9** | Pin + `PLACEMARKED` plate + "Chosen from three sheets", verbatim brief, 8 sections. Loses for three dead rows when the visitor skipped the stack. |
| Documents — five-request ledger | — | **9.2** | Five rows with numeral/file/purpose/status/sibling line, "1 OF 5 DONE · ARCHITECTURE.MD GENERATING", "request 2 of 5 · carries 1 earlier document(s)", per-row Regenerate/Retry, failure notice that doesn't block, context rail (project/profile/research/engine/siblings/limit), ZIP and AGENTS handoff gating. Loses because **stale never renders** and READY/DONE wording diverges. |
| Persistence | — | **9.2** | Reload restored description, 3 languages, 2 layers, engine, selection, research and all five docs; `sessionStorage` keys only (`ideaforge.workspace.v3`). |
| Placemark system | — | **9.1** | Three affordances on Ideas (one per sheet), plate on the placed sheet with no icon, Project header, Documents rail; consistent semantics, accessible labels. |
| Mobile (390/360) | — | **8.8** | Index fits 4 cells at 82–88 px with no overflow, genres stack cleanly, stream band 166 px console + 5-cell rail, 44 px actions, bar 66 + nav 12 px gap. Loses for 3,503 px length and the ladder. |
| Consistency / craft floor | — | **9.0** | Botanical/ledger identity intact across the new surfaces; no gradients, no fake progress bars, no console errors. |

---

## 3. What is genuinely working (do not regress)

1. **The streaming workspace is honest and alive.** Real reasoning streams into a mono console with a phase
   rail that names each stage; three labelled slot frames carry genre captions and states
   (`Composing` / `Waiting` / `Ready`); elapsed timer; cancel. `v3-09/10`, `v3-38/39`.
2. **No layout shift at completion.** Header top stayed at 96 px through the in-flight → completed transition;
   the band collapses to the receipt strip and the same three genre frames fill in order.
3. **Three genres, not three skins.** Dossier leads with the *why*, ledger with a two-column feature inventory,
   build sheet with a six-phase spine and definition-of-done; the shared frame keeps them equal.
4. **The request ledger reads as logic.** Each row names what it carries (`carries 2 earlier file(s)`), the
   queue head names the active request and its siblings, and the context rail makes the payload visible.
5. **Failure is honest and local.** A failed file shows `Failed`, a scoped notice, and a per-row Retry that
   recovers without blocking the others; ZIP and the AGENTS handoff gate at 5/5.
6. **Persistence actually persists.** Reload after generation + five docs restored everything (verified).

---

## 4. Defects by severity

### MEDIUM

**D1 — The Documents `stale` state is dead code and never renders.**
Evidence: after generating the pack, changing the engine temperature, and returning to Documents, the queue
still read "5 OF 5 DONE · PACK READY" with **0 stale rows, 0 STALE plates, 0 notices**
(`probe8.json › docsStale`); source confirms `docs/stale-all` exists as a reducer case (`workspace.ts:681`) but
**nothing dispatches it** — `profile/changed` and `engine/changed` only update state, and stale is set only when
research re-runs or an existing doc fails a retry. The result: documents generated from an old brief/engine are
presented as current.
**Fix:** in App's `handleProfileChange`/`handleEngineChange`, dispatch `docs/stale-all` when any entry has
content; render the queue head as "Pack generated from an earlier brief/engine" + per-row `STALE` plates and a
"Re-run stale" action (the row markup and plate already exist). One dispatch + one banner.

**D2 — Cancelling with no previous run is framed as a failure.**
Evidence: cancel mid-stream in a fresh session leaves `h1 = "Composition failed"` and a red notice titled
**"Generation failed"** whose body reads "Generation cancelled. Nothing was replaced." (`v3-40`, `afterCancel`).
The spec (§4.6) requires a neutral outcome: gated empty state + "Generation cancelled — nothing was saved."
The with-previous-run path is correct (board returns to the three sheets, no error — verified, `v3-47`).
**Fix:** add a `cancelled` terminal stream state distinct from `error`; Ideas title "Composition cancelled";
info-toned notice "Generation cancelled — nothing was saved." with Try again / Edit the brief; never the error tone.

**D3 — The Atelier default page is 4,948 px at 1440 (5 screens; v2 was 3,584).**
Evidence: `measure8.json` — §01 Brief 1,108, §02 Stack 1,280, §03 Engine 1,601, §04 Logic 387; widths 1,280 →
4,973, 1,024 → 5,223, 768 → 5,110, 390 → 3,503. The description + interests + presets + difficulty + weeks all
sit in §01; languages + the 8-row ladder in §02.
**Fix:** collapse the ladder behind "Show all 8 layers" (summary "3/8 chosen") below 1200 px, keep it open at
≥1200; move Difficulty/Weeks into §02 beside the layers; that removes ~500–700 px without losing an input.

### LOW

- **D4 — "Specific tools · 54 implied by this stack" at zero selections** (`probe8c`): nothing is chosen, so no
  tools are implied. Fix: when `languages.length + layers.length === 0`, label "Specific tools · all 54 catalogue
  tools" and hint "Choose languages or layers to narrow this list."
- **D5 — Genre heights are unequal:** 452 / 417 / 587 px desktop, 711 / 717 / 951 px at 390 (build sheet +34 %).
  Fix: shared `min-height` (≈520 / 780 mobile) or tighten build-spine rows to 36 px so all three land within 15 %.
- **D6 — Copy inconsistencies:** header says "1 OF 5 READY" while the queue says "1 OF 5 DONE"; instant fallback
  rows read "Done · 0.9s" and the receipt "TIME 1 ms" (reads like a glitch). Fix: one word everywhere; format
  <100 ms as "instant".
- **D7 — Real-provider slot differentiation:** the live stream lights all three slots `Composing` from ~8 s
  (truthful — one JSON request), so the per-slot progress is mostly carried by the phase rail. Fix (optional):
  emit slot 0 composing first during parsing, or caption the board "one request · three genres".
- **D8 — Project stack panel with no stack chosen** renders three dead rows ("No languages were chosen…",
  "No layers…", "No tools are implied…"). Fix: one line + "Choose languages at the Atelier" link.
- **D9 — Mobile ladder rows are ~56–60 px** (spec 44) because the description wraps; Atelier is 3,503 px at 390.
  Fix: hide the per-layer description ≤639 px (name + group remain) → 44 px rows, ~120 px saved.
- **D10 — Documents queue action while running** is a solid forest button with a spinner and no readable label
  (`v3-27`). Fix: keep a text label ("Generating 2 of 5…") or use a disabled secondary.

---

## 5. Is 9.2 met? Is it shippable?

**No — 8.9/10.** The interaction craft clears the bar (streaming 9.3, queue 9.2, genres 9.1); the misses are
state completeness (D1), state framing (D2) and density (D3). Closing D1–D3 should reach **9.2–9.3**; D4–D10
are polish.

**Top five highest-leverage fixes**
1. **Dispatch and render Documents stale (D1)** — the one specified state that never appears.
2. **Give cancel its own neutral state (D2)** — a user action must not read as a failure.
3. **Trim the Atelier to ~4,200 px (D3)** — ladder disclosure + regroup controls.
4. **Fix the zero-selection tools label and READY/DONE wording (D4, D6)** — two-line copy fixes with real trust value.
5. **Equalise genre weight (D5)** — shared min-height so the build sheet does not out-weigh the other two.

**Ship recommendation: NO-SHIP for sign-off until D1 and D2 land** (both are small state-model fixes and both
are honesty defects the v3 claims depend on). After D1+D2 the app is demo-ready; D3–D5 should follow before the
final design score is claimed.

---

## 6. Regressions

Ideas/Project/Documents/Guide/Settings all render with the v3 identity intact; no horizontal scroll at any of the
six widths; the generate bar stays 74 px desktop / 66 px mobile with a 12 px nav gap; no console or page errors
in any captured state. The v2 fixes (key-DOM clean, reveal contained, sticky index, framed logic, stone MANAGED
plate) all still hold.

## 7. Limits

- Streaming slot-progress states were exercised with a timed SSE fixture; the live provider (real key) emits
  phase/reasoning/slot events that were captured at 8 s and 25 s but the run was cancelled before completion
  (real completion takes ~2 min and was verified on the deterministic path instead).
- Documents mid-flight and failure were produced with a route delay and a stubbed 500; retry recovery was real.
- Chromium only; keyboard roving-tabindex of the queue was checked in markup, not traversed exhaustively.

---

## 8. Fix pass 4 — targeted re-review (2026-12-02, 07:55) · **FINAL: SHIP YES**

**Scope:** only the blocked items re-shot independently at 1440/1024/390. Evidence: `.design-review/design9/`
(**20 screenshots** + `measure9.json`, `probe9.json`–`probe9d.json`), base `:5199` → deterministic `:5099`
(blank key); cancel/stale flows used timed SSE and route stubs (disclosed); no source edited; **zero console
errors**; no h-scroll at any width.

### 8.1 Blocking items — closed, verified on the rendered UI

| Item | Status | Measured evidence |
|---|---|---|
| **D1 Documents stale** | **CLOSED** | Engine 1.00 → 1.40: queue head **"5 of 5 done · 5 stale"**, 5 `--stale` rows, 7 STALE plates, per-row "Re-run", "Re-run stale", stale notice "Pack generated from an earlier brief or engine…", ZIP relabelled **"Download all (ZIP) · includes stale files"**, handoff STALE plates, bottom notice "ZIP and the handoff retain the old files and are labelled honestly". Recovery verified: "Re-run stale" → 5 requests → **"5 of 5 done · pack ready", 0 stale**; "Re-run all five" opens a confirm dialog → fires exactly `prd, architecture, brain, plan, plan-day` → stale cleared. |
| **D2 Cancel framing** | **CLOSED** | Fresh cancel: h1 **"Composition cancelled"**, **info** notice "Generation cancelled — nothing was saved. Your brief and stack are untouched.", no error tone, 0 sheets. With a previous run: h1 "Three sheets", **3 sheets preserved**, no error notice. |
| **D3 Atelier length** | **CLOSED** | **3,937 px** at 1440 (target ≤4,000; was 4,948; claim 3,977), 4,263 at 1024, **3,230** at 390. Sections: Brief 978 / Stack 559 / Engine 1,535 / Logic 337. Bar 74 px desktop / 66 mobile, nav gap 12 px, no overflow. |
| **D4 Genre equal weight** | **CLOSED** | 1440: **520 / 520 / 539 px** (shared min-height; claim 520/520/560); 390: **840 / 840 / 840 px**; action rows 40 px desktop / **44 px** mobile; same frame, same title size. |
| **D5 Copy / labels** | **CLOSED** | Zero-selection tools label now "Specific tools · choose a layer to narrow the tools"; layers renamed to **Frontend, Backend, Database, AI/ML, Mobile, Cloud, DevOps, Testing & Design**; **PHP restored** (12 languages); Project dead stack rows replaced by one line + "Choose languages at the Atelier"; header and queue both say **"1 of 5 done"** (READY/DONE unified); Documents h1 now "Project documents". |

### 8.2 Still open (non-blocking polish, accepted)

- **N1** Cancel notice repeats itself: title "Generation cancelled" + body "Generation cancelled — nothing was
  saved." Drop the body's first clause.
- **N2** The cancelled state keeps the default Ideas lead ("Ranked by fit. Three genres, equal weight…") although
  no sheets exist. Swap to "Nothing was composed — try again or edit the brief."
- **N3** Previously accepted: real-provider streams light all three slots `Composing` together (truthful, one
  JSON request; the phase rail carries progress); mobile Atelier remains long (3,230 px) with the layer ladder.

### 8.3 Re-score

| Surface | v3 | **v4** |
|---|---|---|
| Documents queue | 9.2 | **9.4** |
| Streaming workspace | 9.3 | **9.3** |
| Ideas genres | 9.1 | **9.2** |
| Atelier §01–§02 | 8.8 | **9.1** |
| Persistence / placemark | 9.1 | **9.2** |
| Mobile | 8.8 | **8.9** |
| Craft / consistency | 9.0 | **9.1** |
| **Atelier overall** | 8.9 | **9.2 / 10** |

**9.2 target: MET.** All three blockers are closed with measured evidence, the five claimed fixes are verified
on the rendered UI, and the honesty story is now complete: stale packs are labelled in the queue, the ZIP and the
handoff, and recovery is one confirm away; cancel is neutral in both directions; the page fits four screens at
1440 with equal-weight genres.

**FINAL SHIP: YES.** No blocking defects; N1–N2 are one-line copy polish, N3 is accepted. This section
supersedes §5's no-ship.
