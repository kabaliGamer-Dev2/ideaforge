# 07 — Post-Implementation Architecture & Ownership Review

Reviewer: Agent 1 (Frontend Architect & Auditor) · Status: complete · Read-only pass (no app code edited).
Authority: `00-BRIEF.md` > `02-DESIGN-SYSTEM.md` > `03-LAYOUT-SPEC.md` > `05-OWNERSHIP.md` > this review.
Scope: the shipped implementation described in `engineering-notes.md` and `06-MOTION.md`.

## Verdict

**PASS WITH REQUIRED FIXES — 8 / 10.**
The redesign is architecturally sound: the component tree, state root, routing/gates, API discipline, token-only styling and
document pipeline match `05-OWNERSHIP.md` closely, and the backend was not touched. One **HIGH** functional defect (the
Markdown renderer corrupts snake_case identifiers in generated documents), one **MEDIUM** accessibility defect (unnamed
`meter`), one **MEDIUM** gate decision that deviates from the brief (Documents route), and several MEDIUM/LOW state-coherence
and cleanup items must be resolved or explicitly accepted. No critical security, data-fabrication or ownership violation found.
Recommended: fix D1, D2, D8, D9 and decide D3 before the final report; the remaining items are cleanup.

| Dimension | Score | Note |
|---|---|---|
| Architecture / component contract | 9/10 | 40 §6 components present, clean layering, one state root |
| Ownership & single-writer discipline | 9/10 | Write scopes respected; motion edits consistent with 06; no backend edits |
| API contract fidelity | 9/10 | Runtime-captured payloads exact; save/fallback honesty verified |
| State machine & invalidation | 7/10 | Core resets correct; D4/D5/D6/D7 |
| Documents / Markdown / ZIP | 7/10 | ZIP verified 6 entries; safe renderer; D1 corrupts identifiers |
| Styling & tokens | 9/10 | Zero inline styles/hex outside `:root`; `if-*` BEM; dead CSS only |
| Accessibility | 8/10 | One h1/view, no skips, all controls named; D2/D9 |
| Maintainability | 8/10 | Strict TS, no `any`; D10/D11 duplication/dead code |
| **Overall** | **8/10** | Conditional on D1–D3 |

---

## 1. Method and independent evidence

Read: `00-BRIEF.md`, `05-OWNERSHIP.md`, `engineering-notes.md`, `06-MOTION.md`, all of `src/**` (70 TS/TSX, 5 CSS), `index.html`,
`vite.config.ts`, `package.json`; read-only `server/**`, `lib/**` to re-verify the contract.

Executed (not claimed from other agents):

| Check | Command / probe | Result |
|---|---|---|
| Typecheck | `node node_modules/typescript/bin/tsc --noEmit` | **exit 0** |
| Logic checks | `npm run check` | **29 passed, 0 failed** |
| Production build | `npm run build` | **success** — 2,262 modules; CSS 61.03 kB (gzip 10.20), JS 284.72 kB (gzip 86.89) |
| Backend diff | `git diff --stat -- server lib api vercel.json .env.example scripts/check-logic.mjs` | **empty** |
| Shared contracts | `git diff --stat -- src/lib/types.ts src/main.tsx` | **empty** (both untouched) |
| Repo diff | `git status --short` / `git diff --stat` | only allowed frontend/root-config files (8 modified tracked — 4 frontend + 4 root config, 12 deleted, 69 new src files) + pre-existing `?? api/`, `?? docs/redesign/` |
| Config diff | `git diff -- package.json package-lock.json vite.config.ts .gitignore` | only `lucide-react` (+ lock), the root's Vite `watch.ignored`, and `.design-review/` ignore — all allowed |
| Runtime flow (Playwright, live :5173): generate → ideas → project → research → save → documents → ZIP, plus deep links, back/forward, settings | 43 checks; 41 first-pass + 2 timing artifacts retested to PASS | payloads captured, 3 sheets, fallback notice, save 500 UI, 5-doc nav, ZIP download, gated deep links, unknown-hash normalisation, one h1/view |
| Width sweep | 6 widths × 6 routes (gated) + populated Documents at 1440/768/390/360 | **0 page-level horizontal overflow**; 390/360 doc tab strip scrolls inside its own container (intentional) |
| Heading / naming / link audit | DOM scan on all six views | **one h1/view, no heading skips, 0 unnamed buttons, 0 `javascript:` links, `lang="en"`** |
| Reduced motion | Chromium `prefers-reduced-motion: reduce` | `transition-duration: 0s`, no animations, content `opacity: 1` |
| ZIP correctness | Node import of `zip.ts` + real `Expand-Archive` | **6 entries** extracted with correct contents (`PRD, BRAIN, ARCHITECTURE, PLAN, PLAN-DAY, AGENTS.md`) |
| Markdown safety | Node import of `markdown.ts` with XSS/malformed corpus | raw HTML stays **text**; `javascript:` link rendered as text; safe links get `rel="noreferrer noopener"`; malformed inputs never throw |
| Markdown fidelity on real API docs | Rendered real `/api/project-files` ARCHITECTURE.md | **FAIL — snake_case identifiers corrupted** (D1) |
| Tech pool invariant | Node import of `tech.ts` + `pools.ts` | 9 groups, **54/54** names, 0 missing, 0 invented, 0 duplicate |
| Greps over **all files including untracked** | provider/key/unicode/inline-style/hex/fake-data greps | clean (see §3, §7) |

All new source files are untracked; `git grep` without `--untracked` searches nothing new. This review re-ran every grep over
the filesystem. *Process note for QA:* use `git grep --untracked` or filesystem `Select-String`.

## 2. Component architecture & ownership compliance

**Tree vs `05-OWNERSHIP.md` §3: PASS.** All §6 components exist with the contracted responsibilities:
`AppShell, NavRail, MobileNav, BrandMark, ViewHeader, StatusPill`; `AtelierHero, ModeSwitch, InterestComposer, TechPalette,
TechChip, SkillSummary, PreferenceControls, GenerateBar`; `IdeaBoard, IdeaSheet, FitMeter, SignalChips, EmptyState,
FallbackNotice, SkeletonCard`; `ProjectHeader, ProjectNarrative, FeatureLedger, StackPanel, FeasibilitySpec, RoadmapSpine,
ResearchStation, MentorStation`; `DocumentsView, DocumentWorkspace, DocumentNav, MarkdownView, DocumentToolbar, AgentHandoff,
DocSkeleton`; `Button, IconButton, Field, SegmentedControl, Notice, Tooltip, Dialog, Sheet, SectionRule, Skeleton, SkipLink,
GatedView, Toast`. Views match §3.7/§3.8.

- **Additions (accepted, recorded here):** `SessionLedger` (03 §4.1 parameter ledger), `download.ts` (single-gesture download),
  `handoff.ts` (AGENTS.md assembly), `FeasibilitySpec` (03 §4.3 §05), plus the shared primitives. No unrecorded duplicate component.
- **Missing from contract:** shell `StatusLine` (§3.2/§4.12) — replaced by inline `role="status"` regions (engineer deviation
  #6, reasonable; record in `05` as accepted).
- **Orphans/dead components: none.** Every TSX file is imported; only `main.tsx` has no importer (entry). No duplicate
  implementations of a component, but see D10 (composition grammar duplicated as `SectionShell`/hand-rolled rules).
- **Ownership:** `git status` shows source edits only under engineer scope (`index.html`, `src/**`) and the documented motion
  additions (`AtelierView.tsx`, `DocumentWorkspace.tsx`, `Tooltip.tsx` + `motion.css`) — consistent with `06-MOTION.md` §1.
  Timing of that hand-off cannot be proven from an uncommitted tree; no conflicting edits found. `src/lib/types.ts` and
  `src/main.tsx` untouched; `package.json` untouched by the engineer; backend untouched.
- **Obsolete provider UI/provider plumbing: fully removed.** Deleted `ApiKeyField, ModelPicker, SkillPicker, InterestField,
  IdeaCard, FitGauge, ResultsList, ResearchPanel, IdeaForm, MentorChat, apikey.ts, model.ts`; filesystem greps find no
  `user_api_key`, `apikey`, `ModelPicker`, `featured`, `top pick`, Gemini UI, or unicode icon glyphs. `gemini` survives only as a
  value inside backend-shared `src/lib/types.ts` (`ModelChoice`, unchanged file; no frontend reference) — correct call.

## 3. API contract fidelity — PASS (runtime-verified)

Payloads captured from the live app during the independent run:

- `POST /api/generate`: `{interests:["healthcare"], skills:[], difficulty:"medium", duration_weeks:12, count:3,
  user_model:"nvidia", session_id:"s_…"}` — **`count:3` always, `user_model:"nvidia"`, no `user_api_key`, session id present**,
  Automatic-mode contract values exactly as specified. `/api/research` and `/api/project-files` reuse the same profile body +
  `idea` (+ `research` only when available) with `user_model:"nvidia"` and no key. `/api/ideas` sends `{session_id, idea}`;
  `/api/mentor` sends `{idea_id, session_id, message, history}` (static read; mentor unreachable here — DB off).
- **Save → DB-off path verified live:** HTTP 500 with body message rendered verbatim in the title block, mentor stays locked,
  Retry affordance present; never a faked saved state.
- **Fallback honesty verified live:** `source:"fallback"` → "Template mode" notice on Ideas + research dossier; provider is never
  named on fallback; no padded third sheet. `returned_count < 3` path is implemented honestly (`IdeasView` info notice + real count).
- Response mapping (`api.ts:80-157`) matches `GeneratedResult`/`ProjectFiles` shapes; errors are typed (`ApiError`) and
  network/HTTP failures surface with retryable semantics. Defensive gap: payload shapes are trusted (D19).

## 4. State machine, gates and deep links

State root is `App.tsx` + `useReducer(workspaceReducer)`; no component duplicates workspace state; gates are derived
(`gatesFor`, `workspace.ts:132-140`); route gating lives in `routes.ts`. Deep links to `#/project` / `#/documents` without state
render `GatedView` inside the real frame (verified live), unknown hashes normalise to `#/atelier` via `replaceState` (verified),
back/forward works, route change resets scroll and focuses `#view-title` (verified). Invalidations on new generation and on
idea selection reset save/research/files/mentor and are race-guarded by `ideaId`/`clientId` on success. **Remaining state
defects:** D3 (documents gate), D4 (Automatic destroys hidden selections), D5 (profile/mode change does not invalidate/stale-bind
downstream payloads), D6/D7 (save/mentor races).

## 5. Data honesty — PASS

No fabricated product data: filesystem grep finds no fake/mock/hardcoded idea or document content; every rendered field is
mapped from the API payload or is UI copy. Empty payload arrays render honest "not returned" lines (`FeatureLedger:3-5`,
`StackPanel:22/36`, `RoadmapSpine:14-16`, `ResearchStation:110-112`), counts are real (`IdeasView`), fallback is labelled, and the
Guide's Gemini-key and training-dataset claims were removed (`GuideView.tsx:3-10`). The handoff is explicitly labelled
in-browser-derived (`AgentHandoff.tsx:25-28`, `handoff.ts:15-17`).

## 6. Documents, Markdown and ZIP

- **ZIP: PASS** — 6 entries (5 API keys + `AGENTS.md`), valid CRCs, extracted successfully with a real unzip tool; STORE method,
  UTF-8 flag, DOS timestamps correct (`zip.ts:47-131`).
- **Safety: PASS** — no `dangerouslySetInnerHTML` anywhere (the single match is a comment in `markdown.ts:7`); raw HTML renders as
  literal text; link schemes whitelisted; external links get `rel`; malformed Markdown does not throw.
- **Fidelity: FAIL (D1, HIGH)** — intra-word underscores are treated as emphasis. Real generated `ARCHITECTURE.md` renders
  `session_id` → `sessionid`, `why_fits` → `whyfits`, `duration_weeks` → `durationweeks`, `skills_used` → `skillsused`
  (verified by rendering the live API document). The documents are the core deliverable; the technical document is corrupted.
- Copy uses Clipboard API + `execCommand` fallback with inline error; downloads are one per gesture (`download.ts:13` delayed
  revoke); regenerate is dialog-confirmed (`DocumentWorkspace.tsx:124-147`); mobile tab strip is keyboard-roving
  (`DocumentNav.tsx:17-37,55`) and scrolls horizontally inside its container at 390/360 (page scroll remains 0 — acceptable,
  but engineering notes' "only Markdown tables/code scroll" claim is inaccurate).

## 7. React/TypeScript, styling and accessibility

- **TS/React: PASS.** Strict tsc clean; no `as any`/`@ts-ignore`; keys use value-composite/index only for static decorative
  arrays; effect dependencies correct (AbortController in Settings, interval cleanup in GenerateBar, stable callbacks); no
  inline style attributes (only three `textarea.style.*` assignments in the clipboard fallback — accepted); components render
  no fetch logic except Settings health (contracted). No ErrorBoundary (D17, INFO).
- **Styling: PASS.** 144 tokens in `index.css :root` copied from 02 (only `--edge-paper-inset` unused/missing, INFO); **0 hex
  outside `:root`**, 0 hex in other stylesheets, 0 inline styles; all class selectors use `if-` BEM; all keyframes `if-*`; radii
  only 2/4/10 + `--r-dot`; the only `!important`s are reduced-motion; breakpoints exactly the mandated family
  (1279.98/1199.98/1023.98/767.98/479.98/374.98 + hover/pointer/reduced-motion); `font-family` only via tokens; desktop rail
  84px and mobile nav 64px+safe-area confirmed by computed styles, with the non-active nav `display:none`.
- **A11y: PASS except D2/D9.** One h1 per view, no heading skips, all buttons have accessible names, links safe, skip link,
  focus ring, `aria-current`/`aria-pressed`/`aria-busy`, `role="alert"`/`role="status"`, 44px coarse targets (motion-verified),
  reduced motion fully honoured. Failures: `FitMeter` has `role="meter"` with no accessible name (`aria-label`/`aria-labelledby`
  null in DOM — ARIA requires a name), and a single save failure produces **two** live `role="alert"` notices.

## 8. `05-OWNERSHIP.md` integration checklist (item by item)

| # | Checklist item | Status | Evidence / note |
|---|---|---|---|
| 1 | Skeleton created; empty `motion.css` imported | PASS | motion.css now holds the phase-2 layer (06) |
| 2 | `index.html` DM Sans + theme-color, title/meta kept | PASS | `index.html:6-17`; no Inter |
| 3 | Tokens in `index.css :root` from 02 + import manifest | PARTIAL | Complete except unused `--edge-paper-inset` (D18) |
| 4 | `types.ts` additive/unchanged; `tech.ts` 54-name coverage; `routes/api/format/clipboard` | PASS | `types.ts` diff empty; 54/54 verified; no invented names |
| 5 | Shell/router/gates/focus/skip link | PASS | runtime-verified |
| 6 | Shared primitives, all states, accessible names, icons | PASS | 0 unnamed buttons; motion state matrix verified |
| 7 | State root owns workspace; invalidations | PARTIAL | D4, D5, D6, D7 |
| 8 | Atelier modes + API-aligned validation | PARTIAL | D4 (hidden selections destroyed on Automatic generate) |
| 9 | Ideas: equal sheets, honest counts, fallback, skeletons | PARTIAL | D8 (no retry after failed regeneration); D11 dead selected state |
| 10 | Project: real fields, research/mentor states, save errors | PARTIAL | D9 duplicate alert; D7 mentor retry duplication |
| 11 | Documents: nav, safe Markdown, copy, per-doc download, ZIP, regenerate, handoff | PARTIAL | ZIP + safety pass; **D1** markdown fidelity |
| 12 | Guide corrected; Settings health/policy/reset | PASS | Gemini bullet gone; policy + DB-off disclosed |
| 13 | Obsolete files deleted with proof; no provider refs | PASS | 12 files deleted; filesystem greps clean |
| 14 | Responsive 1440/1280/1024/768/390/360; no page scroll | PASS | independent sweep; populated docs at 4 widths |
| 15 | A11y floor | PARTIAL | D2 meter name, D9 double alert; rest pass |
| 16 | Gates: tsc/check/build/greps/inline-style/hex/provider/one-primary | PARTIAL | all pass except grep proof command needs `--untracked`; Documents primary hierarchy inverts 02 §10.1 (D12) |
| 17 | Engineer window closed | PASS | owner record in engineering-notes §3; no overlapping edits found |
| 18 | `07-ARCH-REVIEW` / QA suite / visual review (phase 3) | PENDING | this document is the architecture review; QA suite/visual review are other agents' deliverables |

## 9. Defect register (severity, evidence, required fix)

| ID | Sev | Defect | Evidence | Required fix |
|---|---|---|---|---|
| **D1** | **HIGH** | Markdown corrupts snake_case identifiers in the document preview | `markdown.ts:18` (`_[^_\n]+_` with no word boundaries), `:37-38`; live render of ARCHITECTURE.md loses `session_id/idea_id/duration_weeks/skills_used/why_fits` | Require boundaries for underscore emphasis (e.g. `(?<![A-Za-z0-9_])_[^_\n]+_(?![A-Za-z0-9_])`), keep `*` emphasis; add QA regression: render real ARCHITECTURE.md and assert `session_id` present |
| **D2** | **MEDIUM** | `role="meter"` has no accessible name | `FitMeter.tsx:11-18`; DOM probe: `aria-label=null`, `aria-labelledby=null` | Add `aria-label={`Fit band: ${bandLabel(band)}`}` (or `aria-labelledby` to the band text) |
| **D3** | **MEDIUM** | Documents route is not gated on generated files (brief §4 / 05 §2.3 require it) | `routes.ts:56-70` checks only `gates.project`; live probe: Documents nav enabled after selection with no files; engineering-notes deviation #1 | Root/design decision: (a) approve the deviation in writing and update 05/brief-compliance note, or (b) gate on `gates.documents` and add a "Generate starter pack" entry point in Project view so the flow has no deadlock |
| **D4** | MEDIUM | Generating in Automatic mode persists the mode-stripped profile, destroying hidden Customized selections | `AtelierView.tsx:22-27,57-63` passes `effectiveProfile`; `App.tsx:44-46` stores it; engineering-notes deviation #4 claims values are preserved — false | Keep the form profile intact; store the effective profile only as a request snapshot (e.g. `GeneratedResult.profile`) used for research/files/handoff |
| **D5** | MEDIUM | Profile/mode edits after generation do not invalidate or snapshot; research/files/handoff later mix a new profile with an old idea | `App.tsx:40-42` only replaces profile; `App.tsx:90-128` uses `state.profile`; gates stay true | Snapshot the profile with the generation (D4 fix) and use the snapshot for research/files/handoff; optionally flag stale generation when profile differs |
| **D6** | LOW | A failed save can be attributed to a newly selected idea | `workspace.ts:244-248` sets `clientId` from current `selectedIdeaId`; `ProjectHeader.tsx:25-28` reads `save.status` without a `clientId === idea.id` check | Carry the in-flight `clientId` in `save/error`; ignore mismatched results; gate display on `save.clientId === idea.id` |
| **D7** | LOW | Mentor retry duplicates the failed user turn (transcript + request history) | `workspace.ts:324-332` keeps the user turn; retry `App.tsx:130-146` builds history that already contains it, then `workspace.ts:291-305` appends it again | On retry, re-mark the last user turn pending instead of appending; exclude the retried turn from history |
| **D8** | LOW | Ideas failed-regeneration shows an error with no retry action | `IdeasView.tsx:66-70`; `onRegenerate` prop available unused in that branch | Add `Notice` action `{label:"Try again", onClick:onRegenerate}` |
| **D9** | LOW | One save failure produces two `role="alert"` notices | `ProjectHeader.tsx:96-103` + `MentorStation.tsx:50-59`; DOM probe: 2 alerts | Keep one announcement (title block); render plain explanatory text in MentorStation locked state |
| **D10** | LOW | Composition grammar duplicated instead of using `SectionRule` | `SettingsView.tsx:21-48` (`SectionShell`), `GuideView.tsx:48-56,70-77,95-102` hand-rolled rule/tab; duplicate CSS (`.if-setting__rule`, `.if-guide__rule`) | Reuse `SectionRule` (or extract a shared rule primitive) and delete duplicate rules |
| **D11** | LOW | Dead code/state | `IdeasView.tsx:81` always `selectedIdeaId={null}` → `IdeaSheet` selected branches + `.if-ideasheet--selected` unreachable; unused exports `formatHealthTime` (`format.ts:81-83`), `isDocKey` (`:62-64`), `ALL_TECH` (`tech.ts:90`); unused CSS `.if-rule`, `.if-rule--strong`, `.if-stack`, `.if-cluster`, `.if-wrap-anywhere`, `.if-textarea`, `.if-field--invalid`, `.if-notice--success` | Remove dead branches/exports/CSS or wire selection properly |
| **D12** | LOW (design) | Documents toolbar hierarchy inverts 02 §10.1 (ZIP primary, Regenerate secondary; spec says ZIP secondary, Regenerate primary in its toolbar context) | `DocumentToolbar.tsx:57-72` | Design sign-off or swap variants |
| **D13** | INFO | `StatusLine` component from 05 §3.2 absent (deviation #6) | `AppShell.tsx` renders Toast only; inline `role="status"` regions used | Accept in 05 as a recorded deviation |
| **D14** | INFO | Mobile Document tab strip scrolls horizontally inside its container at 390/360 (page scroll stays 0) | independent probe: docnav cells beyond viewport right; `scrollWidth==clientWidth` | Accept as intended scrollable strip; QA should assert page-level no-scroll + strip keyboard operation |
| **D15** | INFO | Settings About names the design system "Atelier Herbarium" — not a name in brief/02 | `SettingsView.tsx:215` | Align copy with the brief's name or record the internal alias |
| **D16** | INFO | `research` / `project-files` do not send `session_id` | captured payloads | Not required by the fixed server contract; leave |
| **D17** | INFO | No React ErrorBoundary; a render exception blanks the shell | `App.tsx:266-277` | Optional hardening |
| **D18** | INFO | `--edge-paper-inset` token from 02 §6 missing (unused) | `index.css` vs `02` §6 | Add or drop from 02 |
| **D19** | INFO | API layer trusts response shapes (no runtime validation of `ideas`/`files`/`dossier`) | `api.ts:54-66,80-140` | Optional defensive `Array.isArray`/key guards |
| **D20** | INFO (process) | 05 §7 proof commands use `git grep` without `--untracked`; all new files are untracked, so they can pass vacuously | verified `git grep` behaviour on the tree | Update 05 §7 to `git grep --untracked`; QA to use filesystem greps |

## 10. Go/no-go

**GO** for the final validation phase once: D1 fixed and QA re-verifies documents (mandatory); D2 fixed (mandatory a11y);
D3 resolved by an explicit root decision (mandatory compliance record); D4/D5 accepted or fixed (state coherence); D6–D11
scheduled or accepted (cleanup). D12 needs design sign-off. No backend or contract change is required for any fix.

**Independent limits of this review:** save-success, mentor request/reply and LLM (non-fallback) paths are unreachable in this
environment (DB off, invalid keys), so those were verified statically only. Populated responsive behaviour was independently
verified for Documents at 390/360/768 and Ideas/Project at 1440; the other populated widths rely on the engineer/motion scripts
(not independently re-run here). The QA Playwright suite (`scripts/frontend-test.mjs`) is still the old suite and remains a
pending phase-3 deliverable — not counted as an architecture defect.

---

## Fix pass 2 re-check — 2026-12-01 (IST)

Scope: independent compliance re-check of `09-FIX-PASS.md` after the engineer's fix pass (no full re-audit, no app code edited).
Method: static re-scan of the changed tree + a fresh 16-check Playwright probe against the served current build + an independent
run of the new QA suite. Engineer claims were treated as claims, not evidence.

| Re-check | Command / probe | Result |
|---|---|---|
| Typecheck / logic / build | `tsc --noEmit`; `npm run check`; `npm run build` | **0** / **29 passed** / **success** (CSS 62.34 kB gz 10.44, JS 288.06 kB gz 88.08) |
| Repo integrity | `git status --short`; `git diff --stat` | backend/config diff **empty**; only allowed config changes (lucide + lock, Vite `watch.ignored`, `.gitignore`); QA suite modified (QA scope) + expected src/docs changes |
| Token/BEM/hygiene re-scan | filesystem scan incl. untracked | 0 inline `style=`; 0 hex outside `:root`, 0 hex in other CSS; 0 non-`if-` class selectors; 0 dead CSS classes; `!important` only reduced-motion (6); 0 raw-HTML injection; 0 unicode icons; only `BrandMark` SVG; no `any`/ts-ignore; provider greps clean (`user_model` only `api.ts`, `gemini` only backend-shared `types.ts`) |
| New fabricated data | filesystem grep + runtime | none |
| **D1** Markdown snake_case | rendered real fallback `ARCHITECTURE.md` through `markdown.ts` | **CLOSED** — `session_id`, `idea_id`, `duration_weeks`, `skills_used`, `why_fits` all survive verbatim; `_em_`/`__strong__` still render; XSS corpus still safe (raw HTML text, `javascript:` as text, safe `rel`) |
| **D2** FitMeter name | DOM probe | **CLOSED** — `aria-label="Fit band: Moderate"` non-empty |
| **D4** Automatic preserves hidden selections | Customized: select Python/React/High/8w → Automatic → generate → Customized again | **CLOSED** — `aria-pressed="true"` survives both the mode round-trip and the generation; profile is no longer overwritten (`AtelierView.tsx:37-61`, snapshot in `workspace.ts:29-38`, `api.ts:99-102`) |
| **D5** profile snapshot / stale flag | generate with `healthcare` → edit profile (`finance`) → research + documents + handoff | **CLOSED** — stale notice "Profile changed since these sheets" visible; `/api/research` and `/api/project-files` both sent `interests:["healthcare"]`, `medium`, `12`, `skills:[]` (not the edit); handoff shows the snapshot and not `finance` |
| **D6** save-error attribution | static | **CLOSED** — `save/error` carries the in-flight `clientId` (`workspace.ts:199,287-291`); header/mentor gate on `clientId === idea.id` |
| **D7** mentor retry duplication | static | **CLOSED** — retry re-marks the existing turn (`workspace.ts:334-354`) and history dedupes it (`App.tsx:141-147`) |
| **D8** failed regenerate retry | static | **CLOSED** — `IdeasView.tsx:70-78` Notice action |
| **D9** duplicate save alert | DOM after forced 500 | **CLOSED** — exactly **1** `role="alert"` |
| **D10** duplicate rule implementation | filesystem | **STILL OPEN (LOW)** — `SettingsView.tsx:22-48` `SectionShell` and `GuideView.tsx:49/70/95` hand-rolled rule/tab remain; no regression, cleanup only |
| **D11** dead state/exports/CSS | export + CSS usage scan | **CLOSED** — `formatHealthTime`, `isDocKey`, `ALL_TECH` removed; 0 unused CSS classes; IdeaSheet selected state wired; only type/internal exports remain "unreferenced" (expected) |
| **D3 / D12** gate + toolbar | `09-FIX-PASS.md` root decisions + code | **ACCEPTED (decision recorded)** — Documents-reachable-on-selection and ZIP-emphasised toolbar are approved by the root; **documentation gap:** `05-OWNERSHIP.md` still lacks the recorded D3 deviation (only `09-FIX-PASS.md` holds it) |
| **D13–D20** | docs/code | D15 fixed ("Botanical Intelligence"); D13/D14/D16/D17/D18/D19 accepted as recorded; D20 doc nit remains (`05` §7 proof commands should use `git grep --untracked`) |
| P0 regressions | DOM | one `<header>` per Atelier/Project; no 390 page overflow; console only the expected DB-off 500 |
| **QA suite (independent)** | `node scripts/frontend-test.mjs` | **GREEN — 248 functional PASS, 7/7 design audits PASS, 0 warnings, 0 failures** (run against an isolated temporary Vite instance on :5199 + API :4000 because the shared :5173 was down; the temporary instance was shut down — no project server lifecycle changed) |
| New defects | all of the above | **none found** |

**Updated score: 9 / 10** (previous 8/10; the HIGH markdown defect and all P0/P1 functional items are closed, QA is green, and
the re-check found no new defects). Remaining deductions are documentation/cleanup only: D10 duplicated rule markup, the D3
deviation not yet written into `05-OWNERSHIP.md`, and the D20 proof-command nit.

**Go/no-go: GO for the final report.** No app-code change is required for compliance; before the final report the root should
close the two documentation items (record the approved D3 deviation in `05-OWNERSHIP.md`; optionally fix D10 and the D20 grep
note). The earlier "QA suite still old" limit above is superseded: the QA suite now exists and passes independently.

