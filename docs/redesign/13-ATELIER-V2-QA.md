# 13 — Atelier v2 QA report (key vault, model deck, engine controls, visible logic)

Independent QA for **Atelier v2 — The Commission Ledger**, written after the shipped implementation.
Baseline for this round: repo `main`, `server/`, `lib/` and `api/` changes are authorised by
`10-ATELIER-V2-SPEC.md`; `.env*` remains untouchable and untouched.

- **Date:** 2026-12-02 (05:40 IST)
- **Author:** Agent 5 (QA / Accessibility / Design Critic)
- **Specs read:** `10-ATELIER-V2-SPEC.md`, `11-ATELIER-V2-VISUAL.md` §8 acceptance, `engineering-notes.md` §8.
- **Artifacts:** `scripts/frontend-test.mjs` (rewritten for v2), `.design-review/qa2/` (25 screenshots,
  run logs, probes), this report.
- **My writes only:** `scripts/frontend-test.mjs`, `docs/redesign/13-ATELIER-V2-QA.md`,
  `.design-review/qa2/**`. No app source was edited in this pass.

## 1. Method — deterministic stack, one live smoke

Live NVIDIA Ultra generation takes 38–90 s per call, so the functional suite never depends on it.
Two isolated servers were started (and killed afterwards); the main `:5173`/`:4000` stack was left
alone:

```powershell
# terminal 1 — deterministic API (empty env key must be set from Node, not PowerShell, because
# `$env:NVIDIA_API_KEY=""` deletes the variable and dotenv then restores .env.local):
node -e "process.env.PORT='5099'; process.env.NVIDIA_API_KEY=''; import('./server/index.mjs')"
# terminal 2 — Vite pointed at it (VITE_API_PROXY override added by root):
$env:VITE_API_PROXY="http://localhost:5099"; npx vite --port 5199 --strictPort
# terminal 3 — the suite:
node scripts/frontend-test.mjs            # BASE defaults to http://localhost:5199
```

The suite preflight hard-fails if `/api/health` reports `llm_configured:true` (i.e. someone pointed it
at the live stack), so a non-deterministic environment can never masquerade as a pass. Verified
deterministic shape: `llm_configured:false`, `nvidia_key_present:false`, `/api/generate` → 200
`source:"fallback"`, 3 ideas, engine receipt, 28 ms.

**One live smoke against the real managed-key dev stack `:5173` was run exactly once** (§6).

## 2. Commands run and exact outcomes

| Command | Outcome |
|---|---|
| `node scripts/frontend-test.mjs` (against `:5199`) | **GREEN — 242 functional PASS / 0 FAIL; 4/4 design-system audits PASS; 3 warnings; exit 0** (`.design-review/qa2/suite-v2-run7.log`) |
| `node node_modules/typescript/bin/tsc --noEmit` | clean, **exit 0** |
| `npm run check` | **29 passed / 0 failed, exit 0** |
| `npm run build` | **success, exit 0** — `dist/index.html 0.95 kB`, CSS **94.89 kB** (gzip 14.56), JS **333.41 kB** (gzip 100.48) |
| `git status --porcelain -- .env .env.local .env.example` | **empty — `.env*` untouched** |
| `git check-ignore .env.local` | ignored via `.gitignore:34` (`.env*`) |
| secret grep (`nvapi-…` across source/docs/config) | only the two obviously synthetic QA keys in `scripts/frontend-test.mjs`; **no real key anywhere** |
| backend diff | `lib/llm.ts` + `server/index.mjs` modified (authorised this round); `api/index.mjs` pre-existing untracked; no secrets |

### 2.1 Suite result by section (242 functional + 4 audits)

| Section | Functional | Audits |
|---|---|---|
| preflight — deterministic stack, models contract | 7 / 0 | – |
| 1. load/shell/Atelier v2 frame + visible logic (idle) | 27 / 0 | – |
| 2. key vault (typing, Save, reload, reveal/remask, Forget, Test, leak-free) | 29 / 0 | – |
| 3. model deck (Ultra default, Super, custom validation) | 15 / 0 | – |
| 4. engine controls (ranges, clamps, switch, contract line) | 13 / 0 | – |
| 5. presets + notes counter + payload brief | 10 / 0 | – |
| 6. generation payload, fallback honesty, receipt vs API, stale + regenerate | 27 / 0 | – |
| 7. cross-view engine payloads (research / project-files / mentor) | 12 / 0 | – |
| 8. cross-view regression, gated routes, view-scoped toasts | 11 / 0 | – |
| 9. accessibility & design-system audits (landmarks, focus ring, contrast, 44 px) | 1 / 0 | 4 / 0 |
| 10. keyboard-only path: save key, test, forget, generate | 10 / 0 | – |
| 11. reduced motion | 4 / 0 | – |
| 12. mobile 390/360 (folds, bar clearance, overflow) | 16 / 0 | – |
| 13. responsive matrix, six widths with real fallback generation | 48 / 0 | – |
| 14. API contract (models, verify, clamps, 422, fallback with fake user key) | 8 / 0 | – |
| 15. secret-leak audit + desktop console | 4 / 0 | – |
| **Total** | **242 / 0** | **4 / 0** |

Warnings (non-blocking, §4): desktop GenerateBar height 76 px vs 74 px acceptance (×2 widths);
borderline fallback-warning contrast 4.49:1 vs 4.50:1.

## 3. What was verified (highlights, not check names)

- **Key vault security contract:** typing/draft editing produced **0 extra requests and 0 storage
  writes**; Enter in the field does not save; Save is disabled until a valid changed key; Save
  persists **only** `ideaforge.nvidia.key` (`{key, savedAt}`); reload restores the value **masked**
  with the saved-at chip; Show/Hide + Escape re-mask; Forget requires the shared Dialog (Cancel
  focused) and clears storage; the inline status line is the single live region; **no toast on the
  Atelier**. Test uses exactly one `/api/nvidia/verify` request with the draft key and reports the
  real `invalid_key` result. Raw key never appears in page text, DOM attributes, sessionStorage,
  request URLs, or console; it is only in the password input value and the authorised POST bodies.
- **Payloads:** generation/research/project-files/mentor carry `nvidia_model`, `temperature`,
  `top_p`, `max_tokens`, `enable_thinking`; generation carries `notes`; no `nvidia_api_key` when no
  key is stored; with a saved key the key is in the POST body only. Values match the on-screen
  contract (`temp 1.35 · top-p 0.80 · max 4,096 · thinking off`); after the stale change/regenerate
  the new run sends `temperature 1.7`.
- **Logic pipeline:** five steps `Profile/Prompt/Engine/Guard/Rank` with lamps + words
  (WAITING → DONE / ANSWERED / LAST RESORT), the real scoring formula and JSON shape, the
  key → server pool → fallback chain, and a receipt whose Source/Provider/Model/Thinking/Elapsed/
  Requested/Returned/Discarded values match the `/api/generate` response byte-for-byte
  (`TEMPLATE FALLBACK`, `—`, `—`, `Off`, `<elapsed> ms`, `3/3/0`). Ideas strip mirrors it.
- **Stale behaviour:** engine edit marks the finished run STALE with a real Regenerate action;
  regenerating sends the new contract and clears the stale state.
- **Model deck:** cards come from `GET /api/models` (Ultra default + DEFAULT plate, Super selectable,
  real ids/params/blurbs, mono ids); custom-id validation rejects non-`vendor/model` values with
  `aria-invalid`, selects Custom on valid input, clears the built-ins, announces selection, and
  Clear returns to Ultra.
- **Controls:** temperature 0–2 / top-p 0–1 / max tokens 256–16384 step 256 / thinking `role=switch`;
  keyboard Home/End and stepper floors/ceilings clamp; contract line tracks all four values.
- **Presets/notes:** three `role=radiogroup` presets write real weeks/difficulty, announce via
  `role=status`, insert their suggested note only when notes are empty/preset-authored, never clobber
  user notes; notes counter + `maxlength=1000` + verbatim hint.
- **Responsive:** 1440/1280/1024 show the main instrument + sticky RunCard; 768/390/360 show the
  RunStrip and collapse §03/§04 by default (`aria-expanded=false`, instant open, engine/logic content
  stays in viewport); no horizontal scroll at any width; the interests field is fully above the
  66 px sticky bar at 390/360 at scroll 0; bar is sticky (74 px at 768; 76 px at 1024/1440 — see D1).
- **A11y:** one main/header/h1 per view, labelled Views nav, 2 px forest/warm-white focus rings,
  no coarse-pointer target under 44 px across the opened engine+logic deck, reduced motion removes
  animations while content stays visible, keyboard-only save → test → forget → generate completes.
- **Console:** deterministic journey console is **clean**; fake-key/validation probes add only the
  expected 422 `Failed to load resource` lines (allowed in the audit); no key in any console line.
- **Cross-view regression:** all six views and the three gated routes still render with one h1 and no
  overflow; view-scoped toasts still dismiss on route change.

## 4. Defect register (severity · evidence · exact fix)

**None critical or major.** Two minor deviations and one accepted limitation:

### D1 — MINOR · Desktop GenerateBar is 76 px outer, acceptance says 74 px
- **Evidence:** measured `getBoundingClientRect().height` = **76 px at 1440 and 1024**; 74 px at 768;
  66 px at 390/360 (matches acceptance). `--genbar-h` is 74 px at ≥1024 and `.if-generatebar` adds
  1 px top + 1 px bottom border, so the outer height is 76 px. The suite records this as a WARN at
  both widths, not a failure.
- **Fix (CSS, 1 line):** set `--genbar-h: 72px` for the ≥1024 block in `src/index.css` (border then
  makes the outer height exactly 74 px), or state in the acceptance that 74 px is the inner height.
  No layout regression expected; re-run suite §13 to confirm 74 px.

### D2 — MINOR · Fallback-warning text misses 4.5:1 by 0.01
- **Evidence:** `dd.if-receipt__warn` “Template fallback” on the Atelier and
  `span.if-receiptstrip__value--warn` “TEMPLATE FALLBACK” on Ideas measure **4.49:1** (12 px,
  required 4.5:1). Root cause: `--warning-ink: #77551f` on the stone app surface (`#d7d2c8`).
  The rest of the rendered contrast audit is clean (0 clear violations; 4/4 audits pass).
- **Fix:** darken `--warning-ink` to **`#73521d`** (≈4.6:1 on stone, still ≥5.9:1 on warm-white/tint)
  or introduce a `--warning-ink-on-stone` token for the receipt rows. Borderline value, but it is an
  AA-adjacent miss and a one-line fix.

### D3 — LIMITATION · Live “Test → Valid” not executed by QA
- **Evidence:** the valid branch requires a real user NVIDIA key in the browser vault. The only
  real key available is server-side in `.env.local`; QA deliberately did **not** read or copy it
  (secret-handling rule). The invalid/unreachable Test branches and the entire vault lifecycle were
  exercised against the deterministic stack; the engineer’s §8 record logs the live
  `Valid — 30 models available · Ultra 550B present` result.
- **Live smoke actually run once on `:5173`** (managed key present): model deck shows Ultra 550B
  DEFAULT + Super 120B from `/api/models`; one real generation → **`source:"llm"`, provider
  `nvidia`, model `nvidia/nemotron-3-ultra-550b-a55b`, thinking true, temp 1 / top-p 0.95 / max
  16,384, `elapsed_ms 41,141` (wall 41.25 s)**, 3 ideas, Ideas strip
  `ENGINE nvidia/nemotron-3-ultra-550b-a55b thinking on · SHEETS 3/3 returned · 0 discarded ·
  TIME 41,141 ms`, notice “Generated with the managed model”, console clean. Not repeated.
  Screenshot: `.design-review/qa2/live-5173-ideas-receipt-viewport.png`.

No other defects were found — in particular, no fabricated models, no key persistence outside the
single documented storage key, no stale-after-key-save/forget behaviour, no request carrying a draft
key, no console errors, no horizontal overflow, no missing states.

## 5. Scorecard deltas (0–10; previous score from `08-QA-REPORT.md` §11)

| Component | Previous (v1) | **Atelier v2** | Notes |
|---|---|---|---|
| **Atelier composition / hierarchy** | 8.5 | **9.5** | instrument frame, four-band index, margin brief/pipeline, persistent run rail |
| **Key vault** | – (n/a) | **9.5** | explicit Save, honest Test, visible handling ledger, no leakage |
| **Model deck** | – (n/a) | **9.5** | real catalogue payload, DEFAULT plate, custom path, honest error state |
| **Engine controls** | – (n/a) | **9.0** | explained sliders/stepper/switch + contract line; small type on the rail |
| **Visible logic + receipt** | – (n/a) | **9.5** | live five-step machine, formula/JSON, receipt matches the API |
| **Run rail / RunStrip** | – (n/a) | **9.0** | six real readouts + readiness; strip keeps mobile honest |
| **Ideas receipt strip** | 9.0 | **9.0** | mirrors engine/model/time/counts, fallback named |
| **Atelier mobile 390/360** | 8.5 | **8.5** | folds are instant and untrapped; engine deck remains dense on a phone |
| **Accessibility floor** | 8.5 | **9.0** | audits 4/4, 0 undersized targets, focus rings, reduced motion; D2 borderline only |
| **Cross-view consistency** | 8.5 | **9.0** | no regression to Ideas/Project/Documents/Guide/Settings |
| **Product overall** | 8.9 | **9.1** | Atelier now reads as a professional instrument; design-director ≥9 target met |

## 6. Release recommendation

**SHIP — gate GREEN.** All functional checks pass (242/242), all four audits pass, typecheck/29-29
logic checks/build are clean, secrets stay out of the browser and repo, and the live smoke produced a
real Ultra 550B receipt (41,141 ms) in the managed-key stack. Ship with the two one-line polish fixes
**D1** (bar outer height 76→74 px) and **D2** (warning ink #77551f→#73521d) in the next small commit;
neither blocks the demo. **D3** is a documented limitation, not a defect: a human with a real key
should press Test once to see the `Valid — N models available · Ultra 550B present` state before a
public demo.

## 7. Evidence index

- `.design-review/qa2/suite-v2-run7.log` — final green suite run (242 functional, 4 audits, 3 warnings).
- `.design-review/qa2/suite-v2-run1…6.log` — iteration history (test-suite fixes only, not product bugs).
- `.design-review/qa2/1440-atelier-idle-full.png`, `1440-atelier-idle-viewport.png`,
  `1440-atelier-engine-viewport.png`, `1440-atelier-key-invalid-viewport.png`,
  `1440-atelier-receipt-viewport.png`, `1440-atelier-stale-viewport.png`,
  `1440-ideas-receipt-full.png`, `1440-guide-full.png`, `1440-settings-full.png`.
- `.design-review/qa2/1024-atelier-viewport.png`, `768-atelier-viewport.png`.
- `.design-review/qa2/390-atelier-idle-full.png`, `390-atelier-engine-open-viewport.png`,
  `390-atelier-logic-open-viewport.png`, `390-ideas-receipt-full.png`, and the same set at 360.
- `.design-review/qa2/live-5173-ideas-receipt-viewport.png` — the single live smoke.
- Probes: `probe-v2-dom.mjs`, `probe-vault.mjs`, `probe-ui2.mjs`, `probe-audit.mjs`, `probe-bar.mjs`,
  `probe-chain.mjs`, `live-smoke.mjs`.

## 8. Honest limitations

- Functional suite runs only against the deterministic `:5099/:5199` stack by design; live-model
  latency/paths are covered by exactly one smoke run (recorded above), not by the suite.
- No user key was available to QA for the live Test-valid branch (D3); QA did not read `.env.local`.
- No real screen reader or physical touch device; a11y is judged from DOM/roles/computed
  colours/coarse-pointer emulation and keyboard-only runs.
- 200% browser zoom was not emulated; 360 px + no-overflow is the proxy.
- Only the Vite dev build was exercised in-browser; production `dist/` served by `npm start` was not
  smoke-tested (build succeeds).
- The suite mocks `POST /api/ideas`/`/api/mentor` only in §7 to reach the mentor payload with DB off;
  all other requests are real against the isolated API.

## Fix pass 3 re-validation — 2026-12-02 (06:35 IST)

Re-ran the full deterministic gate after the fix-pass-3 commit (all design D1–D12 + QA D1/D2).
Only the assertions the engineer identified as legitimately obsolete were changed; no check was
deleted or weakened. Two new checks were added for the HIGH fixes below.

### 11. Changed assertions (coupled to intended fix-pass-3 behaviour)

| # | Old expectation (v2) | New expectation (fix pass 3) |
|---|---|---|
| 1 | Automatic showed 4 sections incl. Practice | **3 sections** — Brief / Engine / Logic; Practice returns only in Customized (now asserted in §5) |
| 2 | Hero index carried 4 band labels | **3 Automatic bands** (BRIEF / ENGINE / LOGIC); Customized asserts the 4-label version |
| 3 | Keyboard Save focused the stored chip → Shift+Tab to Test | Save no longer force-focuses the chip → **Tab forward reaches Test key** |
| 4 | Responsive `sections === 4` at every width | **`sections === 3`** (Automatic) at every width |
| 5 | RunCard rail ≥1024 | **RunCard rail ≥1200**; 1024–1199 use the in-flow RunStrip (verified at 1199/1200) |
| 6 | 74 px bar was a warning (outer 76) | **`--genbar-h: 72px` → outer 74 px** at 768/1024/1200/1440, 66 px at 360/390 — now a plain PASS, warning removed |
| 7 | Logic content readable on load | **Logic is a disclosure at every width** (`Show logic`), opened before every logic assertion; margin PipelineIndex still previews 5 steps |
| 8 | Mobile folds | Unchanged — both folded at 390/360 (`Show engine` / `Show logic`), instant open |

### 12. Gate results (authoritative, this pass)

| Command | Result |
|---|---|
| `node scripts/frontend-test.mjs` (`:5199` → deterministic `:5099`) | **GREEN — 256 functional PASS / 0 FAIL; 4/4 audits PASS; 0 warnings; exit 0** (`.design-review/qa2/suite-v3-run2.log`) |
| `node node_modules/typescript/bin/tsc --noEmit` | clean, **exit 0** |
| `npm run check` | **29 passed / 0 failed, exit 0** |
| `npm run build` | **success, exit 0** — CSS **98.50 kB** (gzip 15.00), JS **335.20 kB** (gzip 100.92) |
| `.env*` / secrets | untouched; only synthetic QA keys in the suite; no real key in any file or browser surface |

### 13. HIGH fixes — independently verified (not taken from the engineer's word)

**(a) Key field DOM leak fixed.** With a synthetic marker key typed into the vault, these surfaces
never contain the key in **masked, revealed, saved and reload** states (1440):
`document.body.innerHTML`, the input's `value` **attribute** (stays `null`; React holds the value as
a property only), page text, request URLs, `sessionStorage`, and console output. The only persistence
is `localStorage["ideaforge.nvidia.key"]`, as specified. Suite checks:
`masked/revealed/reload never appears in body markup or the value attribute` — all PASS.

**(b) Eye button fully inside the input rect.** Measured via `getBoundingClientRect`:
- 1440: eye **32×32** inside input **484×44** (x 902 → 934 within 458 → 942).
- 390/360: eye **44×44** inside input **350×44** (x 318 → 362 within 20 → 370), flush to the
  44 px field edges, no clipping, no overflow. Screenshot: `v3-390-keyvault-eye-viewport.png`.
- Suite checks `eye button sits fully inside the key input rect` at 1440/390/360 — PASS.

### 14. Page heights, overflow and vault behaviour (re-checked)

- Full-page heights (Automatic, Logic collapsed): **1440 → 3,584 px; 1200 → 3,752; 1024 → 3,891;
  768 → 3,972; 390 → 2,234 px**. No horizontal overflow at any of the six widths
  (`scrollWidth === innerWidth`); folds/disclosures do not introduce overflow when opened.
- Key vault lifecycle unchanged and green (29 checks): typing = 0 requests / 0 storage, explicit Save
  persists only `ideaforge.nvidia.key`, reload masked, Show/Hide + Escape, Forget dialog clears,
  Test with synthetic key reports honest `invalid_key`, no toast on the Atelier.
- D1 (bar 76 vs 74) and D2 (4.49:1 warning ink) are **fixed**: 74 px outer height passes at the
  three desktop/tablet widths; the contrast audit now reports zero violations and zero warnings.

### 15. Live smoke (one, managed stack `:5173`)

Model deck still lists **Ultra 550B (DEFAULT) + Super 120B**, Automatic 3 sections, console clean.
The single real generation **fell back after 150,006 ms** (`elapsed_ms` at the server's
`NVIDIA_TIMEOUT_MS` budget; `source:"fallback"`, provider/model `null`, receipt
`TEMPLATE FALLBACK · 3/3 · 0 discarded · TIME 150,006 ms`) — i.e. the managed NVIDIA call timed out
on this attempt. The previous pass produced a live Ultra receipt in 41,141 ms; this looks like
provider/network latency rather than a code regression (deterministic gate is fully green and the
UI disclosed the fallback honestly). **Do not** count this as a live-model confirmation; retest once
on the managed stack shortly before the demo. Not repeated per instruction.

### 16. Remaining defects / limitations

- **No open defects** from the QA register — D1 and D2 are verified fixed and no new defect was found.
- **Limitation (carried):** the live `Test → Valid` branch was not executed because no real user key
  is available to QA and `.env.local` was not read; invalid/unreachable Test paths are verified.
- **Observation:** one live managed run timed out at 150 s and fell back (see §15). External to the
  fix pass; watch it before a public demo.

### 17. Release recommendation

**SHIP.** Deterministic gate is fully green (256/256 functional, 4/4 audits, 0 warnings; tsc,
29/29 logic checks and build clean), the two HIGH fixes are independently confirmed, both QA defects
are closed, and changed UI behaviour matches the fix-pass-3 intent. One caveat for the demo script:
confirm the managed NVIDIA provider responds before relying on a live model receipt.

**Added evidence:** `suite-v3-run2.log`, `probe-v3.mjs` (structure/eye/leak probe),
`v3-1440-atelier-automatic-full.png`, `v3-1440-atelier-customized-viewport.png`,
`v3-1440-atelier-logic-open-viewport.png`, `v3-390-atelier-automatic-viewport.png`,
`v3-390-keyvault-eye-viewport.png`, `live-5173-v3-receipt-viewport.png`.
