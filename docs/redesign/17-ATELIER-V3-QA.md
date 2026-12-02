# 17 — Atelier v3 QA report (streaming, genres, per-file dispatch, persistence)

Independent QA for **Atelier v3 — The Field Kit**, after the v3 implementation landed.
Read: `14-ATELIER-V3.md`, `15-ATELIER-V3-VISUAL.md` §12 acceptance, `engineering-notes.md` §10, shipped source.

- **Date:** 2026-12-02 (12:50 IST)
- **Author:** Agent 5 (QA / Accessibility / Design Critic)
- **Writes:** `scripts/frontend-test.mjs` (rewritten for v3), `docs/redesign/17-ATELIER-V3-QA.md`,
  `.design-review/qa3/**`. No app source edited.
- **Backend authorisation:** `lib/llm.ts`, `lib/prompt.ts`, `server/index.mjs`, `src/lib/docs.ts` (verified:
  those are the only changed backend/lib files; `.env*` untouched; only synthetic QA keys present).

## 1. Method

The suite never depends on live NVIDIA latency: the lead-provided API on `:5099` runs with an empty key
(`llm_configured:false`, fast deterministic fallback stream and fallback documents) and I started the
isolated Vite proxy myself:

```powershell
$env:VITE_API_PROXY="http://localhost:5099"; npx vite --port 5199 --strictPort
node scripts/frontend-test.mjs            # BASE=http://localhost:5199, deterministic
```

The preflight hard-fails if `/api/health` reports `llm_configured:true`. `:5173`/`:4000` were left untouched
and never driven this round. Only the Vite I started was killed afterwards; `:5099` stays as the lead left it.

**Streaming composer mechanics** are proven against a **labelled synthetic SSE fixture** (Playwright
`addInitScript` fetch mock) because the deterministic fallback stream legitimately finishes before the
composer can paint (engineering §10.9). The fixture emits real named `phase`/`reasoning`/`content`/`slot`/`done`
frames; the report marks it as synthetic everywhere. The real fallback path was exercised end to end on the
actual API (request body capture, done payload, three genre frames, honest fallback labels).

## 2. Commands and exact outcomes

| Command | Result |
|---|---|
| `node scripts/frontend-test.mjs` | **NOT GREEN — 177 functional PASS / 0 FAIL; 2/3 audits PASS; 6 warnings; exit 1** — the single audit failure is a real WCAG contrast defect (A1 below). `qa3/suite-v3-final2.log` |
| `node node_modules/typescript/bin/tsc --noEmit` | clean, **exit 0** |
| `npm run check` | **29 passed / 0 failed, exit 0** |
| `npm run build` | success, **exit 0** — CSS **119.29 kB** (gzip 17.91), JS **362.59 kB** (gzip 108.54) |
| `git status -- server lib src/lib/docs.ts` | only the four authorised files (+ pre-existing untracked `api/`) |
| `.env*` / secrets | untouched; `nvapi-` grep finds only the synthetic QA keys in the suite |

### 2.1 Suite result by section

| Section | Functional | Audits |
|---|---|---|
| preflight — stack + v3 API contract (plan, description-only, 422) | 11 / 0 | – |
| 1. Atelier — four bands, description field, 12 languages, 8 layers | 32 / 0 | – |
| 2. streaming — real fallback request + synthetic SSE mechanics/cancel | 24 / 0 | – |
| 3. Ideas — three distinct genres, equal weight, placemark | 11 / 0 | – |
| 4. Project — verbatim brief + real stack composition | 5 / 0 | – |
| 5. Documents — five ordered per-file requests, growing context | 19 / 0 | – |
| 6. Documents — failure, per-file retry, later STALE, ZIP gating | 6 / 0 | – |
| 7. persistence — reload/navigation, restore line, Clear session | 15 / 0 | – |
| 8. placemark semantics + a11y (contrast, focus, 44px) | 8 / 0 | 2 / 1 |
| 9. reduced motion | 4 / 0 | – |
| 10. six-width responsive matrix | 42 / 0 | – |
| **Total** | **177 / 0** | **2 / 1** |

## 3. Independently verified (beyond the engineer's 61/61)

- **Brief/selection payloads.** The real `POST /api/generate/stream` body carried the verbatim description,
  `languages:["TypeScript","Python"]`, `layers:["Interface","Data"]`, 14 derived skills, count 3 and the full
  engine contract. **Description-only briefs are now accepted by the backend** (`/api/generate/stream` and
  `/api/generate` both 200 with a `done` event; only notes ≥10 chars, no interests/skills), verified directly.
- **Streaming mechanics (synthetic fixture, labelled).** Three labelled slots naming the real genres
  (`01 Narrative dossier`, `02 Feature ledger`, `03 Build sheet`), five-phase rail words driven by `phase`
  events, incremental reasoning in the mono console, elapsed `00:01`, Cancel visible. **Cancel aborted the
  request** (`window.__ifStream.aborted === true`) and left an honest recoverable state with zero invented
  sheets. On `done` the same three genre frames filled and the slot board's `x`/width were preserved (±2px,
  no layout shift) and the band collapsed to the receipt strip.
- **Per-file dispatch (real).** Network capture shows **exactly five POST `/api/project-files/<doc>`** in the
  order `prd → architecture → brain → plan → plan-day`, no legacy single-pack POST. Every body carried
  idea + description + languages + layers + engine fields; `context.docs` grew `[] → [prd] → [prd,architecture]
  → … → 4 siblings`; rows showed `Done · n chars · carried i` and only one `.if-docrow--generating` at a time.
- **Failure/retry/stale.** A forced 500 on PRD left 4/5 done, PRD `Failed` + `Retry`, ZIP locked and handoff
  gated; Retry of just PRD completed 5/5 and unlocked ZIP; regenerating PLAN marked PLAN-DAY `STALE`.
- **Persistence.** Reload restored route + five done rows; navigation/reload restored description, languages,
  layers, selection and documents from `sessionStorage["ideaforge.workspace.v3"]` (never the key). Reload on
  Atelier with a placemarked project restores the Project route. Settings shows the real saved time/project/
  counts. **Clear session** (dialog, Cancel focused, Escape safe) wipes snapshot + session id, keeps
  `localStorage["ideaforge.nvidia.key"]`, returns to Atelier, and Settings then says “Not saved yet”.
- **Placemark semantics.** 18px `MapPin` (aria-hidden) + text `PLACEMARKED` in the Project header (exactly one
  state marker), 16px pin per Ideas action with `aria-label="Placemark this project: {title}"`, 14px pin in the
  Documents context rail; no decorative pin elsewhere; only the placed sheet shows `PLACEMARKED`.
- **Responsive/keyboard/motion/console.** Six widths (1440/1280/1024/768/390/360) → no horizontal scroll, four
  sections, 16px description, sticky 66/74px bar, first input above the bar at 390; the streaming composer has
  no overflow at 390; keyboard-only description + language + layer + Generate + Placemark journey passes;
  reduced motion removes composer animations while keeping content visible; console clean in every context;
  no NVIDIA key in DOM, URLs, console or sessionStorage.

## 4. Defect register (severity · evidence · fix)

### A1 — BLOCKER (accessibility) · v3 small text fails WCAG AA contrast
- **Evidence:** `span.if-describe__count` (“0 / 1,000”, 11px), `p.if-compsummary__foot` (12px) and
  `span.if-layerrow__desc` (13px, all eight rows) render `rgb(104,112,100)` (`--muted-forest`) on the stone
  surface `rgb(215,210,200)`: **3.41:1** (required 4.5:1). The rest of the rendered audit is clean; the
  description body/key vault/model deck/genres/documents all pass.
- **Fix:** use a darker token for <=13px text on stone — e.g. `--muted-ink` or `#4f5850`
  (≈4.9:1) — for `.if-describe__count`, `.if-compsummary__foot` and `.if-layerrow__desc`. One token change;
  re-run the audit (suite §8) to confirm 0 violations.

### A2 — MAJOR (requirement fidelity) · the “full-stack layers” are not the requested layers
- **Evidence:** `14` §3.1 / `15` §3.4 ask for **Frontend · Backend · Database · AI/ML · Mobile · Cloud ·
  DevOps · Testing & Design**. The shipped `LAYER_SPECS` instead expose architecture tiers:
  **Interface · Client · API · Domain · Data · Intelligence · Platform · Quality** (groups
  Experience/Services/Platform). Actual requests send `layers:["Interface","Data"]`. Also the language list
  replaces the spec's **PHP** with **HTML/CSS** (12 items still) and the group labels are
  Frontend/Backend/Mobile/Data/Systems rather than WEB/GENERAL/SYSTEMS/MOBILE/DATA.
- **Impact:** the selection works, is accessible and reaches the prompts, but it is a different conceptual
  axis from what the user/design spec asked for, and the prompts/tools now constrain by architecture tier.
- **Fix:** either replace `tech-v3.ts` layer vocabulary with the eight requested full-stack layers
  (and restore PHP / re-group labels), or explicitly re-baseline the design spec and record the deviation.

### M1 — MINOR · description-first briefs still inject a neutral `software` interest
`src/lib/api.ts` `effectiveInterests()` still fabricates `["software"]` when the description matches no
canonical interest, although the parser now accepts notes ≥10 chars. Result: the captured stream body had
`interests:["software"]` and fallback titles read “software-powered …”. Remove the adapter now (or send
`notes` only) so the brief is the brief.

### M2 — MINOR · validation does not mark the description field `aria-invalid`
Acceptance §12.1 requires the error in the bar **and** field `aria-invalid`. The bar error appears and Generate
is never disabled (verified), but `#if-description` has no `aria-invalid="true"` after a failed submit
(`ProjectDescription` has no error prop). Add the prop/attribute.

### M3 — MINOR · thinking console is not a log region
`15` §12.2 asks for `role="log" aria-live="off"` on the console body; the shipped `<pre>` has only
`aria-label`. No per-token announcement risk today (no live region), but the acceptance attribute is missing.

### M4 — MINOR · Clear session has no “Session cleared” toast
`15` §9.3 step 3 requires the toast. The flow clears correctly, routes to Atelier and keeps the key, but shows
no toast (only the state reset). Add the toast (Settings is the allowed toast view).

### M5 — MINOR · visual-spec copy/affordance deviations
Hero h1/lead are still the v2 copy (“Set the brief. Read the engine.” / “One brief. Three ranked sheets…”)
instead of `15` §3.7’s “Describe it. Watch it think.”; GenerateBar hint omits “Your description and stack are
sent verbatim.”; RunCard rows are `Brief/Scope/…` instead of `Description/Stack/…`; BriefIndex has 3 rows
instead of 4 (`Description/Interests/Languages/Layers`); CompositionSummary has 4 static rows but is missing
the specified chosen-language/layer lists and `Clear composition`; SpecificTools is enabled with no layer
selected and lists language-implied tools (spec wants “Choose a layer to narrow the tools”, `aria-disabled`);
Documents h1 is “Document dispatch” instead of “Project documents”; stale row action reads `Regenerate`
instead of `Re-run`; description height is 148px at 1024/768 (spec 120/104); coarse language chips are
44px tall but 40–42px wide (spec chip height 32/44 — passes the 44px height floor).

### I1 — INFO · the deterministic fallback finishes before the composer paints
Documented in `engineering-notes` §10.9 and observed repeatedly: a fallback stream can complete in <1s, so a
user sees the completed genres rather than the 1–2s of live thinking. Only real `phase`/`slot` events move the
UI; no artificial delay was added. Live reasoning can only be observed with a working provider — this round it
was not (managed stack previously returned fallback in 573ms), so “live thinking” rendering was verified
against the synthetic SSE fixture only, as labelled.

## 5. Scorecard deltas (0–10; v2 baseline from `13-ATELIER-V2-QA.md`)

| Component | v2 | **v3** | Why |
|---|---|---|---|
| Atelier composition | 9.5 | **9.0** | strong four-band field kit, but hero/copy, layer vocabulary and summary affordances diverge from the spec |
| Streaming composer | – | **9.5** | labelled slots, real phase rail, thinking console, elapsed, cancel; strong craft (see screenshot) |
| Three idea genres | – | **9.5** | genuinely distinct dossier/ledger/build, equal weight, no top pick |
| Project placemark + brief/stack | 9.0 | **9.0** | placemark and verbatim brief work; stack tables are honest |
| Documents dispatch | 9.0 | **9.5** | five sequential per-file rows, growing context, honest states, retry/stale/ZIP gating all real |
| Persistence / restore | – | **9.0** | snapshot restore and Clear session behave exactly as specified (minus toast) |
| Accessibility floor | 9.0 | **7.5** | **A1 contrast blocker** on three v3 text styles; rest of a11y audits pass |
| Product overall | 9.1 | **9.0** | functionality and craft are high; one blocking a11y defect + one major vocabulary mismatch |

## 6. Release recommendation

**NO-SHIP as-is.** The functional gate is clean (177/177 functional checks; tsc, 29/29 and build all green;
streaming, per-file dispatch, persistence, placemark and six-width behaviour verified independently), but the
suite is **NOT GREEN** because of a real WCAG AA contrast failure on v3 text (A1), and the layer selector does
not implement the requested full-stack layers (A2).

Minimum to ship: **A1** token fix (one line) **+** decide **A2** — implement the requested eight layers (with
PHP/group labels) or explicitly re-baseline `15` and the user requirement. Then clear **M1–M4** as a fast
follow-up (all small) and re-run `node scripts/frontend-test.mjs` plus the engine’s live probe. Everything else
can ship unchanged: the streaming composer, three genres, five-request document dispatch with growing context,
failure/retry/stale honesty, sessionStorage persistence, placemark semantics and responsive/keyboard/reduced-
motion behaviour all passed independent verification.

## 7. Evidence index

- `.design-review/qa3/suite-v3-final2.log` — final suite (177 functional, 2/3 audits, 6 warnings; A1 is the gate).
- `.design-review/qa3/suite-v3-run1…4.log` — iteration history (suite/selector fixes only, not product changes).
- Screenshots: `v3-1440-atelier-idle-full.png`, `v3-1440-atelier-stack-viewport.png`,
  `v3-1440-composer-viewport.png` (synthetic SSE), `v3-1440-ideas-full.png`, `v3-1024-ideas-full.png`,
  `v3-390-ideas-full.png`, `v3-1440-project-full.png`, `v3-390-project-full.png`,
  `v3-1440-documents-before-full.png`, `v3-1440-documents-done-full.png`,
  `v3-1440-settings-restore-viewport.png`, `v3-390-atelier-idle-viewport.png`,
  `v3-390-atelier-stack-viewport.png`.
- Probe scripts: `probe-v3b.mjs` (structure/flow), `probe-colors.mjs` (contrast colours), `shots-v3.mjs`.

## 8. Honest limitations

- No live NVIDIA reasoning could be confirmed: the provider was unavailable in the engineer’s live probe and I
  did not run a live generation this round (the main stack was explicitly off-limits). Composer mechanics were
  proven against the labelled synthetic SSE fixture; the real fallback stream and done payload were real.
- The `:5099` API has DB off; save/mentor gating was not re-exercised this round (documents do not require it).
- No screen reader or physical touch device; a11y measured via DOM/roles/computed colours/coarse-pointer
  emulation. 200% zoom not emulated (360px overflow proxy).
- The suite includes a synthetic SSE fetch mock by design; every other assertion runs against real HTTP.

## Fix pass 4 re-validation — 2026-12-02 (13:45 IST)

Re-ran the full deterministic gate against the isolated stack (`:5099` blank-key API + my `:5199` Vite).
Only assertions coupled to the renamed layers/labels/wording/state were updated; the design-system audit was
not weakened (disabled controls are excluded from the contrast scan per WCAG 1.4.3, which previously produced
one false positive on the new disabled “Specific tools” label).

### 11. Gate results

| Command | Result |
|---|---|
| `node scripts/frontend-test.mjs` | **NOT GREEN — 200 functional PASS / 0 FAIL; 2/3 audits PASS; 3 warnings; exit 1** — the only red is the coarse-pointer target floor (R1 below). `qa3/suite-v4-final.log` |
| `node node_modules/typescript/bin/tsc --noEmit` | clean, **exit 0** |
| `npm run check` | **29 passed / 0 failed, exit 0** |
| `npm run build` | success — CSS **125.05 kB** (gzip 18.75), JS **366.54 kB** (gzip 109.41) |
| contrast audit | **PASS — 0 violations** (was the A1 blocker in v3) |

### 12. Engineer claims — independently verified

| Claim | Verdict |
|---|---|
| Stale-all on profile **and** engine change; queue “5 of 5 done · 5 stale”; per-row STALE; re-run | **VERIFIED.** Engine `End` after 5/5 → progress exactly `5 of 5 done · 5 stale`, 5 `.if-docrow--stale` rows each with a `STALE` plate, banner `role=status` “5 files no longer match…”, `Re-run stale` re-dispatched exactly 5 requests and cleared to `5 of 5 done · pack ready`. A description-only edit also marked all 5 stale. |
| Cancel is a neutral terminal state; previous-run cancel preserves sheets | **VERIFIED.** Cancel aborts the request, header becomes `Composition cancelled`, info Notice `Generation cancelled — nothing was saved. Your brief and stack are untouched.`, no error tone, zero invented sheets. Cancelling a re-run keeps the previous three sheets and shows no error. |
| Contrast fixed (`--ink-on-stone-muted: #4f5850`, 162 elements min 4.9:1) | **VERIFIED for the audit:** token exists/used in four atelier-v3 rules; full rendered scan on Atelier (idle + filled states) reports **0 real violations**. |
| Layers renamed to Frontend/Backend/Database/AI-ML/Mobile/Cloud/DevOps/Testing & Design; PHP restored | **VERIFIED.** 8 rows in that exact order with groups `BUILD/SPECIALISE/OPERATE`; languages are the 12 spec items incl. PHP in groups `WEB/GENERAL/SYSTEMS/MOBILE/DATA`; requests send `layers:["Frontend","Database"]`. |
| Atelier height 4,948 → 3,977 px | **VERIFIED:** measured **3,977 px** at 1440 (idle, logic collapsed). |
| Synthetic interest injection removed (`interests: []`) | **VERIFIED:** captured description-only stream body now has `interests: []`, no `software` token. |
| aria-invalid / console `role=log` / “Session cleared” toast / genre height equalisation | **VERIFIED:** empty-brief validation sets `aria-invalid="true"`; console body has `role="log" aria-live="off"`; confirm-Clear shows the `Session cleared` toast; all three `.if-genre` share the equalised 520 px floor (rendered heights still differ with content: 520/520/560 — “equal weight”, not pixel-equal content; not a defect). |
| No regressions in per-file/persistence/placemark/streaming/key vault | **VERIFIED:** five sequential `POST /api/project-files/<doc>` in plan order with growing `context.docs` 0→4; failure→Retry→5/5; reload restores route/rows/profile/selection; placemark header/sheets/rail intact; fixture streaming (slots/console/phases/no-layout-shift) and the key-vault lifecycle all pass; console clean in every context. |

### 13. Remaining defects

- **R1 — MINOR (new regression, audit red): phone language chips are 40 px tall, below the 44 px floor.**
  At 390/360 the `.if-langchip` buttons measure **40 px** high (CSS `@media (max-width: 767.98px) { .if-langchip { min-height: 40px } }`),
  while `15` §11 requires **≥44 px touch targets at 390/360** and §3.3 says “32 px (44 px coarse)”. This is the
  fix-pass-4 compacting side-effect and the only failing audit. Fix: `min-height: 44px` (or `@media (pointer:coarse) { 44px }`)
  for `.if-langchip` at <768 px; re-run §8.
- **R2 — MINOR (new regression): GenerateBar grows to 92 px at 768 px.** It measures 74 px at 1024/1200/1280/1440
  and 66 px at 390/360, but **92 px at 768** because the v4 summary/hint wraps in the single-column tablet bar.
  Not in the v3 acceptance table, but v2/v3 shipped 74 px at 768; either widen the meta column at 768 or allow
  the hint to truncate to keep the 74 px bar. Registered as a warning in the suite, not a gate failure.
- **R3 — MINOR (carried): description heights** are **148 px** at 1024/768 instead of the spec’s 120/104 px
  (1440 is 148 vs 140, 8 px over). Not new; still a visual-spec deviation (warned in the suite).
- **R4 — MINOR (carried): spec copy/pixel deviations** not covered by this pass (all previously listed):
  Layers are now correct, hero/lead/hint/RunCard/BriefIndex/CompositionSummary/stale-re-run/console/toast are
  now correct; remaining small gaps are the description heights above (and the 920–1199 composition strip is
  implementation-consistent). No behavioural defects remain in the register.

### 14. Release recommendation

**Blockers closed — A1 is fixed (0 contrast violations) and A2 is fixed (requested layer vocabulary + PHP).**
Functional gate is fully green (200/200) and all six engineer claims are verified, including the stale-all
flow. The gate is still **NOT GREEN** only because of one new 4 px touch-target regression (R1) plus the
768 px bar wrap (R2) — both one-line CSS fixes with no behavioural risk.

**Recommendation: NO-SHIP as the gate stands; after the R1 `min-height: 44px` fix (and ideally R2), the build
is ready to ship.** R3/R4 are cosmetic follow-ups. Evidence added: `qa3/suite-v4-final.log`, `qa3/probe-fix4.mjs`.
