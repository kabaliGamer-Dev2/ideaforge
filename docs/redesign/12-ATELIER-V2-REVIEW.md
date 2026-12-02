# 12 — Atelier v2: Independent Visual Review

**Reviewer:** Agent 2 (Design Director) · **Date:** 2026-12-02 · **Mode:** independent, read-only
**Inputs read:** `10-ATELIER-V2-SPEC.md`, `11-ATELIER-V2-VISUAL.md` (intent + predicted 9.2), `02`/`03`, the
shipped Atelier source (`AtelierView`, `KeyVault`, `ModelDeck`, `EngineControls`, `EngineStatusBand`,
`LogicPipeline`, `GenerationReceipt`, `RunCard`, `IdeaReceiptStrip`, `atelier-v2.css`).
**Evidence:** `.design-review/design5/` — **50 screenshots** + `measure.json`, `measure2.json`, `probe3.json`,
`probe-mobile.txt` (Playwright/Chromium at 1440/1280/1024/768/390/360, live `:5173`). No source edited; servers
not restarted; zero console/page errors across the sweep.

**Key handling (security).** The temporary NVIDIA key was read from `.env.local` only to type it into the
password field for one armed-state capture. It was never printed, logged, written to disk, or included in a
screenshot (field stayed `type=password`, never revealed). The reveal-state capture and the DOM-leak probe use
a synthetic marker (`nvapi-SYNTHETICLEAKMARKER-0000`). One real generation was run with the user key and it
**succeeded**: `source:"llm"`, `provider:"nvidia"`, `engine.key_source:"user"`,
`nvidia/nemotron-3-ultra-550b-a55b`, thinking on, temp 1, top-p 0.95, max 16,384, **33,513 ms**, 3 returned,
0 discarded; key verify returned **valid — 30 models, model present**.

---

## 1. Verdict

**This is a real instrument now — the v1 "form" is gone.** Four numbered bands, a persistent live Run card, a
margin that finally works (contract/pipeline marginalia), an earned forest engine plate, an explicit key vault,
parameter controls with real readouts, and a visible logic chain with a live receipt. It reads as a machine you
can audit, not a page you fill. **Atelier overall: 8.6/10.**

**The predicted 9.2 is NOT met** (gap −0.6). Three reasons, in order: one contract-level security defect in the
KeyVault, one visible control-collision (reveal button outside the field), and four medium composition/craft
defects (stub Practice band, 5,045 px default length, clipped formula/unframed logic blocks, invisible stepper
affordances). Fix the first two and it is a 9.0 page; fix the next three and it clears 9.2.

---

## 2. Scorecard (0–10; predicted values from `11 §6`)

| Component | Predicted | **Actual** | Justification |
|---|---|---|---|
| **Atelier overall** | 9.2 | **8.6** | World-class instrument character and state honesty; held back by the key-DOM leak, the reveal-button collision, an empty Practice band and a 5,045 px default page. |
| Composition / page architecture | — | **8.5** | Four bands + rail + margin + band index is the right architecture; Practice is a 363 px stub with **0 margin children**, and Engine+Logic are 63 % of the page. |
| Hero | — | **9.0** | "Set the brief. Read the engine." 72 px, three lines, mechanism-named; compact and commanding. |
| `RunCard` (rail card) | 9.2 | **9.2** | Persistent paper-stacked spec sheet, six real readouts, readiness line, stale→Regenerate; the best object on the page. Cramped at 1024 (rail 201 px). |
| `EngineStatusBand` | 9.5 | **9.2** | Earned forest in PRIMED with NVIDIA tile, KEY/MODEL/STATE cells, word+subline; five honest states. MANAGED is quiet by contrast (most users never see the forest). |
| `KeyVault` | 9.2 | **8.0** | Save-only is genuinely correct (verified: storage null after typing, present+savedAt after Save), 10 real states, visible storage/send/keep/remove explanation, honest test results. Loses 1.2 for the DOM attribute leak + reveal-button collision (D1, D2). |
| `ModelDeck` | 9.1 | **8.8** | Real ids in mono, 550B/55B + 120B/12B params, DEFAULT plate not pill, working custom-model disclosure with `vendor/model` hint. Loses for data-row misalignment between the two cards (D7). |
| `EngineControls` | 9.0 | **8.7** | Custom ticked square-thumb sliders, tabular readouts, two-line explanations, real switch, CONTRACT plate. Loses for the near-invisible −/+ stepper (D6). |
| `LogicPipeline` | 9.4 | **8.9** | Five real steps with live values, lamps+words, engine chain (Your key ANSWERED / Server pool STANDBY / Deterministic fallback LAST RESORT), formula + JSON. Loses for formula clipping and unframed blocks (D5). |
| `GenerationReceipt` | 9.0 | **8.9** | Real source/provider/model/thinking/elapsed/requested/returned/discarded, honest loading and idle states, ruled sheet not a card. |
| `IdeaReceiptStrip` (Ideas) | 8.9 | **8.6** | Three honest cells with mono model id and elapsed; integrates cleanly. Loses for the mobile 2-column orphan (D9). |
| `BriefIndex` (margin) | 8.8 | **9.0** | Live Interests/Skills/Notes counts in the margin — exactly the marginalia the page needed. |
| `ScopePresets` | 9.0 | **8.7** | Three ruled radio rows with real weeks/difficulty and a leading number. Structurally right; not fully exercised (note-clobber/announcement not re-tested). |
| `NotesBrief` | 8.8 | **8.8** | Counter, verbatim-prompt hint, no fake validation. |
| Mobile composition | — | **8.5** | Collapsed engine+logic by default, disclosures with aria-expanded/controls, bar 66 px + nav 64 px, 12 px gap, no overlap, focus clearance 338 px. Long when expanded (5,996 px), stepper cramped, vertical NVIDIA tile awkward. |
| Consistency with other five views | — | **8.9** | Ideas receipt strip integrates; Ideas/Project/Documents/Guide/Settings render unchanged, no h-scroll at any width. |
| Typography / mono voice | — | **8.8** | 72/40/27/15 hierarchy, mono only for machine values (11 elements, 11–12 px), tabular numerals. Two h3 sizes in one page (D8); zero small-text contrast failures. |
| Craft floor | — | **8.5** | 0 gradients, pills only on radio dots, one paper-stacked sheet, earned forest, no low-contrast text. Loses for D2, D6, D7, D9. |

---

## 3. What is genuinely working (do not regress)

1. **The engine plate moment.** PRIMED turns forest and prints NVIDIA / Stored·tested / model id / PRIMED /
   "Your key verified." — it is unmistakable, it is earned by a real verify response, and the five states each
   carry a word and a lamp. `a2-08-engineplate-primed-1440.png`.
2. **Live state while running.** Loading shows bar "Composing three sheets… (1s)", pipeline lamps
   Done/Done/RUNNING/WAITING/WAITING, and a receipt with "Composing…" values — nothing pretends to be finished.
   `a2b-01-loading-1440.png`.
3. **The Run card.** Six real readouts, readiness sentence, params line, and a stale state that puts
   "Regenerate" where the user is looking. `a2b-08-runcard-stale-1440.png`.
4. **Save-only key semantics.** Verified: typing leaves `localStorage` empty; only Save writes it with a
   timestamp; Forget removes it after a confirm dialog. Honest error path for storage failure.
5. **The margin finally has a job.** BRIEF (live counts), CONTRACT (model/params), PIPELINE (step lamps) — the
   old inert third is now functional marginalia in 3 of 4 bands.
6. **The logic chain is readable and honest.** Five steps, live values, extraction/guard explanation, formula,
   expected JSON, and a receipt that names fallback when fallback happens.

---

## 4. Defects by severity (evidence → symptom → exact fix)

### HIGH

**D1 — The raw key is serialised into the DOM (violates the vault's own security contract).**
Evidence: `probe3.json › keyAttr` — after typing, `document.querySelector('#if-nvidia-key').getAttribute('value')`
equals the full key (32-char synthetic marker; confirmed again with the real key: `bodyLeaksKey: true`),
`document.body.innerHTML` contains it, and `attrHit: true`. `src/lib/nvidia.ts` states the contract: "no
sessionStorage, URL, cookie, console, DOM attribute, toast or title." The same React behaviour also serialises
`#if-interests` and other controlled inputs, so it is framework-level — but for the key it defeats masking:
DevTools Elements, "save page", DOM snapshots and error-reporting tools capture the plaintext. Local risk only
(the key is already in localStorage by design) but a trust-contract violation.
**Fix:** make the key field **uncontrolled** (`ref` + `defaultValue`, state kept in React from `onChange`), or
strip the attribute after every render:
`useEffect(() => { fieldRef.current?.removeAttribute("value"); }, [draft]);` (plus on unmount). Verify with a
synthetic-key probe that `document.body.innerHTML` never contains the entered value. Note: API endpoints accept
the key from the request body as designed — only the DOM attribute must go.

**D2 — The reveal (eye) button sits outside the field and collides with adjacent controls.**
Evidence: `probe3.json › eye1440` input 1965–2009 px, eye 1998–2030 px → **21 px below** the field; `eye390`
input 1943–1987, eye 1976–2020 → **33 px below**; in the revealed state its "Hide key" tooltip overlaps the
"Save key" button and the "No key stored" status row (`a2b-10-keyvault-revealed-synthetic-1440.png`).
**Fix:** place the IconButton **inside** the field: `position:absolute; right:8px; top:50%;
transform:translateY(-50%); 32×32 (40 on coarse)`, tooltip placement `top`, and reserve `padding-right:44px` on
the input. Re-verify at 1440/390 that the button's rect is fully inside the input's rect.

### MEDIUM

**D3 — Practice is a 363 px stub with an empty margin in Automatic (the only dead ledger zone left).**
Evidence: `probe3.json › layout.practice` (h 363, `marginKids: 0`, `marginRect: null`), `layout.sections`
(Brief 822 / Practice 363 / Engine 1,552 / Logic 1,625); the band index advertises "02 PRACTICE" and scrolls to
one line plus a button. This is the exact failure mode v2 claimed to fix ("0 dead ledger zones").
**Fix:** in Automatic, remove the Practice band and render a single ruled "Stack · Automatic — the engine
chooses from all 54 technologies; medium, 12 weeks" row inside Brief; keep Practice only in Customized (renumber
Engine→02, Logic→03, or keep the numerals with the row inside 01). Saves 363 px and one promised-but-empty
destination.

**D4 — The default page is 5,045 px at 1440 (6,360 px Customized) and the band index scrolls away.**
Evidence: `probe3.json` pageHeight 5,045; sections engine 1,552 + logic 1,625 = 63 % of the page; widths 1,280 →
5,157, 1,024 → 5,559, 768 → 5,347; mobile 2,407 collapsed / 5,996 both open. The four-band index under the mode
switch is **not sticky** (`bandIndex: null` in probe — it is a plain row).
**Fix:** open Logic **collapsed by default on first visit** (its fold row already summarises "5 steps · no run
yet") and remember expansion per session — removes ~1,600 px without hiding the feature; and make the four-band
index sticky under the header (or fold it into the Run card as a mini-index) so a 5 k page stays navigable.

**D5 — The scoring formula is clipped mid-token, and both logic code blocks are unframed and unlabelled.**
Evidence: `a2b-05-logic-with-receipt-1440.png` — formula line cut at the block's right edge
("+ (0.8 × matched_skills" truncated), no scroll cue; the formula and JSON blocks render as borderless
pale-sage bands with no caption.
**Fix:** `.if-formula { white-space: pre-wrap; overflow-wrap: anywhere; }` (it is reference text, not code to
copy); give both blocks a 1 px `--rule` border, 2 px radius, a small mono caption plate ("SCORING FORMULA",
"EXPECTED JSON SHAPE"), and cap JSON at 12 lines with a "show full" disclosure. Shorten the Rank prose from 201
chars to ≤120.

**D6 — Max-tokens stepper affordances are nearly invisible.**
Evidence: `a2-11-enginecontrols-1440.png` — the −/+ controls are tiny light glyphs with no border around them;
the control reads as a plain input with two stray marks.
**Fix:** 32 px square bordered buttons (44 px on coarse) with `--border-control`, hover `--wash-hover`, pressed
`--wash-active`, disabled at clamps, `aria-label` "Decrease/Increase maximum tokens"; keep the tabular readout.

**D7 — Model cards' data rows do not align across the pair.**
Evidence: `a2-09-modeldeck-1440.png` — "Nemotron 3 Ultra 550B" wraps to two lines while "Nemotron 3 Super 120B"
is one line, so TOTAL/ACTIVE sit ~15 px lower in the selected card. Parallel numeric cells must align.
**Fix:** reserve a two-line title zone in both cards (`min-height: calc(2 * var(--lh-title))` on the title) or
shorten the labels to one line ("Ultra 550B" / "Super 120B") and put the full name in a `title`/mono line.

### LOW

- **D8 — Two h3 sizes in one page** (KeyVault/Model 27.36 px vs logic steps 15 px) and **the controls block has
  no heading** (sliders begin directly under the model deck). Fix: add an h3 "Parameters" above the sliders;
  make logic step titles h4 (they are list items, not sections).
- **D9 — Mobile receipt strip leaves an orphan cell**: 3 cells collapse to 2 columns, so TIME occupies half a
  row with an empty neighbour and the ENGINE value wraps to three lines (`a2b-21-…-390.png`). Fix: ≤640 px
  single-column list (label/value rows) or 3 equal cells with `font-size: --fs-micro` and no wrap.
- **D10 — 1024 Run card is cramped** in a 201 px rail (readiness wraps to three lines, params to three).
  Fix: at 1024–1199 use the in-flow RunStrip below Logic (as at 768) and hide the rail card.
- **D11 — Run card repeats the stale sentence** ("Profile or engine changed" appears as both the readiness line
  and the STALE explanation). Keep one.
- **D12 — MANAGED engine plate is much quieter than PRIMED**, so the memorable moment almost never appears for
  users who never arm a key (the normal path). Mitigate: give MANAGED a stone-toned plate and the same STATE
  weight so the object always has presence; keep forest strictly earned.

---

## 5. Is 9.2 met?

**No — 8.6/10.** The gap is not about taste; it is four measurable things:
(1) a contract violation in the key field (D1), (2) a control that visually collides at every width (D2),
(3) a 363 px advertised-but-empty band and a 5,045 px default page (D3/D4), (4) two code blocks that clip and
float unframed at the centre of the "logic made visible" pitch (D5).
Closing D1–D5 in a focused pass should reach **9.1–9.3**; the remaining lows are 9.3+ polish.

---

## 6. Top five highest-leverage fixes (in order)

1. **Remove the key from the DOM** (D1) — uncontrolled input or attribute strip; re-verify with the synthetic
   probe. One component, no UX change, closes the only security-class defect.
2. **Put the reveal button inside the field** (D2) — fixes a visible collision at 1440/768/390 and restores the
   masking story.
3. **Delete the Practice stub in Automatic** (D3) — kills the last dead ledger zone and 363 px; makes the band
   index tell the truth.
4. **Default-collapse Logic + sticky band index** (D4) — turns a 5,045 px wall into a ~3,450 px page with the
   depth still one click away.
5. **Frame and unclip the logic blocks** (D5) — the page's central claim is "the logic is visible"; a formula cut
   mid-token undermines it more than any other single pixel.

---

## 7. Regression check (other five views)

Captured at 1440 after a real generation: Ideas (receipt strip + three sheets + managed-source notice), Project
(8 sections, title block intact), Documents (3-pane + sticky handoff + toolbar), Guide, Settings — all render
unchanged, no horizontal scroll at 1440/1280/1024/768/390/360, no console errors. The only cross-view additions
are the Ideas receipt strip and the shared `--genbar-h`/scroll-padding tokens; neither disturbed existing
layouts. No regression found.

---

## 8. Ship recommendation

**NO-SHIP for sign-off until D1 is fixed; ship after D1+D2** (D1 is a trust-contract defect, D2 is visible at
every width). D3–D5 are the quality gap to 9.2 and should be scheduled immediately after; D6–D12 are polish and
can be a follow-up. Everything else — the engine plate, save-only vault flow, live logic, receipt honesty,
mobile disclosures, two-bar stack, contrast, and the other five views — is verified good.

---

## 9. Limits of this review

- One armed-state capture with the real key (never revealed); all other key states use synthetic values.
- Chromium only; no Firefox/Safari pass. Keyboard/screen-reader behaviour of the new disclosures was checked for
  `aria-expanded`/`aria-controls` and focus clearance, not exhaustively traversed.
- `pointer: coarse` emulation did not register in this Chromium session (`matchMedia` reported fine), so touch
  target closure is asserted from CSS + measured 44 px controls, not from full coarse emulation.
- Generation latency observed 28.9–41.2 s with the user key (real LLM); loading/elapsed states were captured at
  1.6 s in-flight. No streaming; fallback path not re-triggered in this pass (it is unchanged from v1).
- Full-page screenshots paint fixed/sticky elements at the first-viewport offset (bar and nav appear mid-page);
  every overlap/bar-height claim above was re-measured with viewport captures and computed styles.

---

## 10. Fix pass 3 — targeted re-review (2026-12-02, 05:40) · **FINAL: SHIP YES**

**Scope:** targeted re-shoot of every item in §4 at 1440/1024/390, not a full re-audit. Evidence:
`.design-review/design6/` (19 shots + `measure6.json`, `measure6b.json`, `probe6.json`, `probe-warn.mjs`) plus
source confirmation. No source edited; zero console/page errors; no h-scroll at any width.

**Environment note (honest):** during this window NVIDIA answered **503 for this model** on the real key.
The real path therefore rendered the honest *unreachable* state (band `UNTESTED`, statusline "NVIDIA answered
503 for this model.", `role=alert`) — not a defect. `PRIMED` and receipt/Ideas states were re-rendered with a
stubbed verify success and a **real captured fallback generate response** (`source: fallback`, 16,114 ms,
3/3 returned, 0 discarded, `provider: —`) strictly for layout verification; provenance of the live path was
verified earlier with real responses (valid, 30 models, 33,513 ms LLM run — §1/design5).

### 10.1 Closed items (before → after, measured)

| Item | Status | Evidence after fix pass 3 |
|---|---|---|
| **D1** key in DOM | **CLOSED** | Synthetic probe: `getAttribute('value')` length **0**, `body.innerHTML` hit **false**, innerText hit **false**, input still holds the value, `type=password`. Real key: same, `attrHas:false`, `htmlHas:false`. |
| **D2** eye button collision | **CLOSED** | Fully contained in the field at 1440 (44 px input / 32 px eye) and at 390 (44 / 44, coarse media true), unarmed **and** after Save; no tooltip over Save/status. |
| **D3** Practice stub / index honesty | **CLOSED** | Automatic: index = `01 BRIEF · 02 ENGINE · 03 LOGIC` (3 cells), **no PRACTICE**, all targets exist; Practice section absent; ruled **STACK** row (68 px) inside Brief: "Automatic — the engine chooses from all 54 technologies; medium, 12 weeks." + Choose stack & constraints. Customized: index = 4 cells incl. PRACTICE, Practice present (1,358 px). |
| **D4** length / navigation | **CLOSED** | Default page **3,584 px** at 1440 (was 5,045, −29 %), 3,652 at 1280, 3,891 at 1024, 2,286 at 390 collapsed. Logic collapsed default (`aria-expanded=false`); expanded = 4,879. Per-session memory: expanded state survives route change **and** reload. Sticky index: `top:0`, `z:20`, hit-test at scrollY 1,600 returns the index itself. |
| **D5** clipped/unframed logic blocks | **CLOSED** | Formula `scrollWidth = clientWidth = 574`, `white-space: pre-wrap`, `overflow-wrap: anywhere`, 1 px border, caption **SCORING FORMULA**; JSON 12 lines, 1 px border, caption **EXPECTED JSON SHAPE**, "Show full shape" (`aria-expanded=false`). Rank prose 104 chars (was 201). |
| **D6** invisible stepper | **CLOSED** | 32×32 bordered buttons at desktop; **44×44** at coarse pointer (390, `matchMedia` true); aria-labels; "+" disabled at the 16,384 clamp. |
| **D7** misaligned model rows | **CLOSED** | Params-block tops equal (2,236 / 2,236) despite the 2-line title. |
| **D8** heading levels | **CLOSED** | "Parameters" h3 (27.36 px) above the controls; all five logic step titles are **H4**. |
| **D9** mobile receipt orphan | **CLOSED** | At 390 the strip is **1 column** (3 × 350 px stacked): ENGINE / SHEETS / TIME. |
| **D10** 1024 crammed rail | **CLOSED** | 1024: rail hidden, in-flow strip visible, page 3,891, bar 74 px clean. |
| **D11** duplicate stale copy | **CLOSED** | 1 "Profile or engine changed", 1 STALE plate, Regenerate present. |
| **D12** quiet MANAGED plate | **CLOSED** | MANAGED plate background `rgb(215,210,200)` (stone) — the object has presence in the normal state; PRIMED still forest `rgb(31,61,40)` with "Your key verified." |
| Token fixes | **CLOSED** | Bar **74 px** desktop (was 76) / 66 px mobile, 12 px nav gap; `--warning-ink` measured **4.72:1** on the receipt fallback value (STALE plate 5.52:1, warning pill 5.61:1). |

### 10.2 Still open (non-blocking, accepted)

- **N1** Live `PRIMED` could not be re-produced this session (NVIDIA 503 upstream). The honest unreachable state
  renders correctly; re-run one live verify + generate smoke test when NVIDIA recovers. Not a code defect.
- **N2** Band index is intentionally hidden ≤767 px (folds + RunStrip carry navigation). Accepted.
- **N3** Mobile fully-expanded page remains long (≈4.4 k px with engine open); folds are the mitigation. Accepted.
- **N4** Customized mode at 1440 is 4,842 px (palette + all bands) — expected density, no dead band. Accepted.

### 10.3 Re-score (touched components, before → after)

| Component | Before | **After** |
|---|---|---|
| KeyVault | 8.0 | **9.2** |
| Composition / architecture | 8.5 | **9.2** |
| EngineControls | 8.7 | **9.0** |
| ModelDeck | 8.8 | **9.2** |
| LogicPipeline | 8.9 | **9.4** |
| RunCard | 9.2 | **9.4** |
| IdeaReceiptStrip | 8.6 | **9.0** |
| EngineStatusBand | 9.2 | **9.3** |
| Typography / mono voice | 8.8 | **9.2** |
| Craft floor | 8.5 | **9.2** |
| **Atelier overall** | 8.6 | **9.3 / 10** |

**9.2 target: MET** (9.3 measured; the predicted 9.2 is now achieved and no component sits below 9.0).
The composition holds: three honest bands in Automatic, four in Customized, sticky index, persistent Run card,
earned forest plate, framed logic, live-or-honest receipts, and a 3,584 px default page that reads tight rather
than long.

**FINAL SHIP: YES.** All twelve fix-pass items are closed on the rendered UI; no regressions found; the only
residual is the environmental NVIDIA 503 preventing a live PRIMED smoke test in this window (previously verified
live), plus three accepted, non-blocking niceties (N2–N4). This section supersedes §8.
