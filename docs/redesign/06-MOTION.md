# 06 — Motion & Interaction Pass (Agent 4)

Status: complete. Scope: `src/styles/motion.css` (authored layer), four surgical component-wiring
edits, an honest interaction-state audit of every control, real-browser verification, and this report.
Authority on conflicts: `00-BRIEF.md` > `02-DESIGN-SYSTEM.md` (incl. §9 tokens) > `03-LAYOUT-SPEC.md`
> `05-OWNERSHIP.md`. No server, API, `lib`, `vite.config.ts`, `index.html`, `src/index.css` token or
`src/lib/types.ts` change was made. No dev server was started or stopped.

Skill note: **`review-animations` is not installed in this session.** Its directory exists on disk
(`~/.agents/skills/review-animations/SKILL.md`) but it is not in this session's skill catalog, so the
`skill` tool cannot load it. I used `improve-animations` (read its `AUDIT.md` eight-category review
bar), plus `animation-performance` (composite-only properties, no `transition: all`, no main-thread
animation under load) and `find-animation-opportunities` (frequency/purpose gate that rejected most
candidate motion — see §8). Where `improve-animations` and this project disagree, the project spec
wins: project §9 mandates `prefers-reduced-motion` = 0 ms for all transitions/animations (AUDIT.md
prefers "fewer, gentler"), and project §10.1 mandates press feedback as `translateY(1px)` rather than
`scale(0.97)`.

---

## 1. What changed

| File | Change | Why |
| --- | --- | --- |
| `src/styles/motion.css` | Replaced the 13-line placeholder with the authored motion layer (266 lines, ~9.4 kB) using only `--dur-*`, `--ease-*`, `--stagger-*` tokens. | Every deliverable in this pass lives here: view arrival, one sheet reveal, sibling stagger, nav indicator, press feedback, sheet hover/selected, tab swap, disclosure, dialog/toast/tooltip, skeleton pulse, loading geometry, coarse hit areas, reduced motion. |
| `src/components/atelier/AtelierView.tsx` | Wrapped the two Customized-only sections (`02 Technology palette`, `03 Constraints`) in one `<div className="if-atelier__custom">`. | Gives the mode disclosure a single mount point to fade in. No markup inside the sections changed; ids, selectors and order are unchanged. |
| `src/components/documents/DocumentWorkspace.tsx` | Added `key={activeDoc}` to `<MarkdownView>`. | Remounts the preview on tab switch so the `--dur-base` fade replays without touching scroll or focus. |
| `src/components/shared/Tooltip.tsx` | Added dismissed state + `if-tooltip--dismissed` class; `Escape` hides the bubble until pointer/focus leaves (reset on enter/focus). | §10.5 requires Escape dismissal; previously the tooltip was CSS-only and could not be dismissed. |
| `docs/redesign/06-MOTION.md` | This report. | — |

Evidence lives in `.design-review/motion/` (gitignored): 19 screenshots, `results.json` (68 checks),
`verify.mjs` (reproducible Playwright run; no temporary files outside that directory).

No other source file was touched. Existing component state transitions in `components.css` were left
intact; `motion.css` is imported last and only adds/extends.

---

## 2. Tokens used (02 §9 — no invented timings)

| Token | Value | Used for |
| --- | --- | --- |
| `--dur-instant` | 80 ms | Press transform transition on `Button`, `TechChip` (press travel + release). |
| `--dur-fast` | 140 ms | Nav active-indicator fade; press washes on segmented/doc-nav/rail (colour only). |
| `--dur-base` | 200 ms | Route view fade; sibling sheet fade; handoff fade; document tab fade; Atelier disclosure; dialog scrim; toast entry; tooltip fade (existing). |
| `--dur-slow` | 280 ms | Dialog entry (scale `0.98 → 1` + fade). |
| `--dur-reveal` | 360 ms | The one authored moment: primary-sheet reveal (`opacity 0→1`, `translateY(8px)→0`). |
| `--ease-out` | `cubic-bezier(.2,.7,.2,1)` | All state changes and secondary entrances. |
| `--ease-emphasis` | `cubic-bezier(.3,1,.35,1)` | Sheet reveal + dialog entry only. |
| `--stagger-step` | 48 ms | Ideas siblings (2nd/3rd), Documents handoff delay. |
| `--stagger-max-ms` | 192 ms | Ideas `nth-child(n+4)` delay cap (never reached with 3 sheets; defined per spec). |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | **Unused** — no exit animations exist (routes/overlays unmount immediately; see LEFT-03). Not a defect. |

Non-token values are only the spec's own literals, quoted not invented: `1600ms` skeleton pulse
(02 §10.5), `8px` reveal lift (02 §9), `scale(.98)` dialog (02 §10.5), `6px` toast rise, `.9→1`
skeleton opacity (02 §10.5), `44px` coarse targets (00 §5 / 02 §11.4), `2px` loadbar (existing
functional loop). No `transition: all`, no layout/size/top/left/box-shadow/filter animation, no
animated `box-shadow`, no blur, no `will-change`.

---

## 3. The motion language (one coherent entrance)

1. **Arrival** — on every hash-route change the view fades in (`opacity` only, `--dur-base`,
   `--ease-out`). The outgoing view unmounts synchronously; scroll reset and `<h1>` focus are not
   delayed (App.tsx unchanged).
2. **The memorable anchor (exactly one)** — the view's primary sheet lifts 8 px while fading in
   (`--dur-reveal`, `--ease-emphasis`): Atelier opening spread, Project title block, Documents
   preview sheet, Documents intro sheet, Settings system ledger. Nowhere else moves.
3. **Siblings** — the Documents handoff and the three Ideas sheets arrive by **opacity only** at
   `--stagger-step`, capped at `--stagger-max-ms`. Ideas deliberately gets no 8 px lift: equal sheets
   must not imply a "top pick" (00 §4 / 02 §12).
4. **State** — hover/selected/press remain colour/border changes at 140 ms (components.css) plus a
   1 px press travel at `--dur-instant`; position never animates on hover.
5. **Disclosure / tab** — the Atelier Customized block and the document preview resolve by opacity at
   `--dur-base`; the layout swap is instant (no height/offset animation).
6. **Overlays** — dialog `scale(.98)+fade` at `--dur-slow` with a `--dur-base` scrim; toast 6 px rise
   at `--dur-base`; tooltip keeps its 300 ms delayed fade and gains Escape dismissal.
7. **Loops** — only functional: existing button spinner (`if-spin`, 1100 ms linear), existing 2 px
   loadbar (`if-slide`, 1100 ms), and the 02 §10.5 skeleton pulse (`if-skeleton-pulse`, 1600 ms
   alternate). Verified there is no other infinite animation, no scroll-driven/parallax animation.

Content is never opacity-gated: every entrance animation has default `animation-fill-mode`, so the
final state is the natural, fully visible state; verified computed `opacity: 1` / `transform: none`
after load without interaction, and instantly in reduced-motion.

---

## 4. Interaction-state inventory

Legend: ✅ browser-verified this pass · ◐ code-defined/rendered, not separately exercised ·
— not applicable. All controls were also read in source.

| Control | States implemented | Verified | Notes |
| --- | --- | --- | --- |
| `Button` (primary/secondary/ghost/danger/on-emphasis × sm/md/lg) | default, hover, active (1 px), focus-visible 2 px forest, disabled, loading (`aria-busy`+`aria-disabled`+spinner+status) | ✅ hover (deep-forest), press travel, focus ring, loading; ◐ disabled | Loading previously rendered as disabled (FIXED, §6 M-02); loading width still grows (LEFT-01). |
| `IconButton` (ghost/secondary/danger/on-emphasis; sm/md) | default, hover wash, active wash, focus ring, disabled, tooltip | ◐ hover/active/disabled from source; ✅ tooltip show + Escape | Same primitives as Button; visible in toolbar/handoff screenshots. |
| `SegmentedControl` (Mode, Difficulty) | default, hover (unselected), selected (forest fill), focus-visible (inset ring), active wash (ADDED) | ✅ arrows C4, press C4b, Space C5, selected/checked | `role="radiogroup"` + `role="radio"`, roving tabindex; Home/End implemented in source. |
| Field `input` / `textarea` | default, hover border, focus-visible ring+border, disabled, invalid (`.if-field--invalid` + `role="alert"`), loading slot n/a | ✅ focus ring + hover border on interests input; ◐ invalid/disabled | No field can become invalid today (validation is the in-bar `role="alert"`); LEFT-08. |
| `TechChip` + `TechPalette` | default, hover (pale-sage), selected (forest + Check + `aria-pressed`), focus-visible, press travel (ADDED) | ✅ Space/Enter toggle, arrow roving, selected screenshot | 9 category groups, one tab stop each, arrows/Home/End inside a group. |
| `SkillSummary` remove / Clear all | default/hover/active/focus/disabled via primitives | ◐ | Uses IconButton + ghost Button; sticky margin ledger. |
| `InterestComposer` input / suggestions / token remove | default/hover/focus; Enter/comma commit; removal buttons | ✅ Enter commit; ◐ remove/suggestions | Duplicate-safe, normalises whitespace. |
| `GenerateBar` + Generate button | idle, validating (`role="alert"`), loading (`role="status"`, spinner, status text, disabled), error retry | ✅ all loading states, layout stability, 3 results | Loadbar overlays the top rule so bar content does not shift (FIXED, M-03). |
| `NavRail` item | default, hover (deep-forest), active (`aria-current` + 2 px warm-white mark, fade-in ADDED), focus-visible (inset warm-white), gated (`aria-disabled` + 55–60 % + reason tooltip/`aria-describedby`) | ✅ active + indicator animation, route focus, gated visible/dimmed | Locked items stay focusable by engineer deviating from §10.4; LEFT-05. |
| `MobileNav` item | default, hover, active (top 2 px mark), focus-visible parent rule, gated | ✅ active shown at 390, 64 px targets | Six labels fit at 360/390. |
| `SkipLink` | hidden off-screen (transform), reveal on focus-visible (140 ms), Enter moves focus to `<main>` | ✅ Shift+Tab reach, 2 px ring, Enter → main | Keeps transform-based hiding under reduced motion. |
| `IdeaSheet` / title link / Open sheet | default, hover wash (ADDED), focus-within wash (ADDED), press, selected surface (ADDED) | ✅ hover + focus-within; ◐ selected unreachable | Equal hierarchy: no entrance lift; selected style is correct-but-unused (LEFT-07). |
| `DocumentNav` item | default, hover, active (pale-sage, `aria-current`), focus-visible (inset ring), active wash (ADDED), roving tabindex | ✅ arrows move selection+focus, tab content swap | 5 core docs; AGENTS.md excluded by design. |
| `DocumentToolbar` (copy/download/ZIP/regenerate) | default/hover/active/focus/disabled n/a | ◐ rendered | IconButtons carry accessible names. |
| `AgentHandoff` buttons + `<details>` preview | on-emphasis default/hover/active/focus; native summary disclosure | ◐ rendered | Second (and last) forest surface; no motion added (native + state only). |
| `Dialog` (regenerate, clear session) | entry `scale(.98)+fade` 280 ms (ADDED), scrim fade (ADDED), initial focus on Cancel, Tab trap, Escape closes, focus restore, scrim click | ✅ all, incl. focus restore | No exit animation (LEFT-03); no scroll-lock (per §9 "no scroll-lock"). |
| `Toast` | entry fade/rise 200 ms (ADDED), auto-dismiss 4 s, pause on hover | ✅ entry (`if-toast-in`), rendered in Documents/Settings | Pause on focus ineffective (no focusable node) — LEFT-06. |
| `Tooltip` | show after 300 ms on hover/focus, fade 200 ms, Escape dismiss (ADDED), `role="tooltip"` | ✅ hover show + Escape hide | Wired via `aria-describedby` on the child control. |
| Mentor input + Ask | default, disabled-while-pending, loading spinner + "Thinking…", submit on Enter | ◐ (mentor is locked in this env: DB off) | Save/mentor failure paths are unchanged, honest and QA-owned. |
| Save (Project) | idle, loading, success→disabled "Saved", error + retry | ◐ (DB off in this env) | Button width growth applies when loading (fullWidth → no page shift). |
| Research / Notice / EmptyState / GatedView actions | Button primitives; `role="status"`/`role="alert"` | ◐ | Existing compositions; no motion added (state feedback only). |
| Settings copy / clear / retry / Guide link | default/hover/active/focus; dialog; loading status skeleton | ✅ copy tooltip, clear-session dialog Escape; ◐ retry | Status loading uses skeleton pulse + text (no spinner). |
| Markdown links, guide links, rail brand | default/hover underline; brand is non-interactive | ◐ | No motion beyond colour. |

---

## 5. Keyboard matrix (real browser; Tab/Shift+Tab, Enter, Space, arrows, Escape)

| View | Tab order (DOM = task order) | Keys exercised this pass |
| --- | --- | --- |
| All | skip link (first focusable; off-screen) → rail ×6 → `<h1 tabIndex=-1>` (focused on route change) → content | Shift+Tab from h1 walks back through rail to skip link; Enter on skip → `<main>` focused; route change focuses `#view-title`. |
| Atelier | Mode radiogroup (roving) → interests input → suggestion buttons → (Customized: palette chips with one tab stop per category → chosen removes → Clear all → difficulty radiogroup → weeks) → Generate | Tab reaches group → input → suggestions → Generate in that order; arrows/Home/End on radiogroup; Space/Enter on radios; Enter/commas commit interests; arrows + Space/Enter on palette. |
| Ideas | title link 01 → Open 01 → title 02 → Open 02 → title 03 → Open 03 | Open sheet activated (Enter/click); per-sheet hover + focus-within feedback. |
| Project | Save → research Run → mentor input → Ask (when unlocked) | Source-verified order; mentor path is locked in this environment (DB off). |
| Documents | doc tab strip items (roving) → Copy → Download → ZIP → Regenerate → handoff Copy → handoff Download | ArrowDown moved selection+focus; dialog trap + Escape + focus return; preview remount on tab change. |
| Guide | rail only (static essay; contents list is not interactive) | — (no interactive content besides rail/links). |
| Settings | Copy session → Clear session → Retry (error only) → dialog Cancel ↔ Clear (trap) | Copy tooltip hover/focus + Escape; clear-session dialog Escape. |

Focus visibility: browser-verified `outline: 2px solid rgb(31,61,40)` on keyboard-focused controls
(radio, interest input); forest-inset rings on forest surfaces are unchanged from the engineer pass.
The programmatically focused `<h1>` has no ring by design (engineer deviation #3 — not a control).

---

## 6. Reduced motion (`prefers-reduced-motion: reduce`, emulated in Chromium)

- All authored animations `animation: none` (view fade, sheet reveal, sibling stagger, disclosure,
  tab fade, dialog/scrim/toast, nav indicator, skeleton pulse) → content renders at final state
  immediately; verified `opacity: 1`, `transform: none`, no entrance offset.
- All transitions `none` on controls → states swap instantly (project §9 mandates 0 ms; the
  `improve-animations` "fewer, gentler" preference is overridden by the project spec).
- Press transforms removed (`translateY(1px)` → `none`).
- Scroll behaviour is `auto` (base.css); route scroll resets instantly (App.tsx, unchanged).
- The skip link keeps its off-screen transform (that is its hidden state) and now appears instantly
  on keyboard focus — verified still functional.
- Layout is identical to the normal state; screenshot `.design-review/motion/18-reduced-motion-1440.png`.

---

## 7. Defects found (with severity) — fixed vs left

### 7.1 Fixed in this pass

| ID | Sev | Defect (evidence) | Fix |
| --- | --- | --- | --- |
| M-01 | **HIGH** | `motion.css` was an empty placeholder: no route transition, no view entrance, no overlay feedback at all, so the brief's motion requirement and §9's authored moment were unimplemented. | Authored the full motion layer in `motion.css` (tokens only). |
| M-02 | MEDIUM | Loading primary buttons rendered as **disabled** (pale-sage surface) because `Button` sets `disabled={disabled\|\|loading}`; §10.1 says loading keeps default bg/text with `aria-busy`. Seen in the first loading screenshot. | `.if-btn--primary[aria-busy="true"]:disabled` keeps forest surface/warm-white text + `cursor: progress` (verified D4b). |
| M-03 | MEDIUM | The 2 px loadbar was inserted **in flow**, pushing the GenerateBar content down 2 px when generation started (§10.6 "loading keeps layout stable"). | Loadbar is `position: absolute` over the bar's top rule; bar local geometry stable (verified D3). |
| M-04 | MEDIUM | Tooltip could not be dismissed with `Escape` (CSS-only); §10.5 requires it. | `Tooltip.tsx` dismissed state + `if-tooltip--dismissed`; verified G2. |
| M-05 | MEDIUM | Coarse-pointer targets below the 44 px floor: `Button sm` 32 px, `DocumentNav` 40 px desktop, token chips 32 px, handoff preview summary 32 px (00 §5 / 02 §11.4). | `@media (pointer: coarse)` min-heights in `motion.css`; verified 44/44/44/64 on iPhone 13 emulation (J2–J5). |
| M-06 | LOW | Button press transform had no transition (snap in/out) though `--dur-instant` exists for exactly this. | Added `transform var(--dur-instant) var(--ease-out)` to Button/TechChip transitions; verified C13. |
| M-07 | LOW | Missing `:active` feedback on SegmentedControl, DocumentNav and rail/mobile nav items. | Added wash-active surfaces (colour only, no movement); verified C4b. |
| M-08 | LOW | Dialog, scrim and toast appeared with no bridge (§9/§10.5). | Entry animations (`--dur-slow` emphasis dialog, `--dur-base` scrim/toast); verified F6/F7/F2b. |
| M-09 | LOW | Skeletons were fully static; §10.5 defines the functional two-step pulse. | `if-skeleton-pulse` 1600 ms alternate; verified F1b. |
| M-10 | LOW | No motion on Atelier mode disclosure, document tab switching, or the nav active mark (state changes teleported). | Opacity-only disclosure / tab fade (keyed remount) / indicator fade; verified C6, F4, B3. |
| M-11 | LOW | Idea sheets had no row-level hover/selected feedback (only the inner link). | Sheet hover + `:focus-within` wash and `--selected` surface (colour only); verified E5/E6. |

### 7.2 Left for the engineer / QA (honest, with severity)

| ID | Sev | Issue | Recommendation |
| --- | --- | --- | --- |
| LEFT-01 | **MEDIUM** | Loading buttons change width: Generate `209.6 → 317.6 px` (+108.1 px) because the spinner is inserted into an empty icon slot and the status word is appended; §10.1 requires a reserved status-glyph slot. Save is full-width (no page shift) and Ask narrows the mentor input column. | `Button`: always render a fixed-size leading glyph slot (14/16/18) and reserve the status slot when `statusText` is supplied (empty `<span>` with the same metrics). This changes button geometry globally → needs engineer + visual sign-off; deliberately not restyled from `motion.css`. |
| LEFT-02 | LOW | Route change is a fade-in, not a true cross-fade: the outgoing view unmounts synchronously, so there is no outgoing half. | Only implement if a stateful previous-view overlay is wanted; a real cross-fade risks delaying content and h1 focus. Current behaviour is instant and reliable. |
| LEFT-03 | LOW | Dialog and toast have no exit animation (they unmount immediately). | Deliberate: dismissal is user-initiated and should snap; exit needs a delayed-unmount state machine (and would delay parent focus restoration). |
| LEFT-04 | LOW | `--ease-in` token is unused because no exit animations exist. | Keep the token (spec requires it); use it if exits are ever added. |
| LEFT-05 | LOW | Gated nav destinations remain **focusable** links (spec §10.4 said "not focusable link"); they expose the honest reason via `aria-disabled` + description/tooltip. | Engineer deviation #2's rationale holds; QA/design should decide, not motion. Behaviour (no navigation) is correct. |
| LEFT-06 | INFO | Toast "pause on focus" can never trigger because the toast contains no focusable node. | Either remove the focus handlers or add a dismiss/focus target; QA scope. Hover pause works. |
| LEFT-07 | INFO | `.if-ideasheet--selected` styling is implemented but unreachable: `IdeasView` passes `selectedIdeaId={null}` and selection navigates to Project. | Not a fake state — correct honesty; remove or wire only with a product decision. |
| LEFT-08 | INFO | `.if-field--invalid` + `role="alert"` are implemented but no current field can become invalid (validation is the GenerateBar alert). | Future forms inherit it; QA can add a probe if fields gain validation. |
| LEFT-09 | LOW | Loading spinner uses 14/16/18 by button size at full opacity; §10.1 says "spinner mark 14 at 40 % opacity slot". | Visual-only; engineer/design call. Loading now has the correct forest surface so contrast is good. |
| LEFT-10 | INFO | Programmatically focused `<h1>` has no visible ring. | Engineer deviation #3, deliberate and verified; not a defect. |
| LEFT-11 | INFO | No `.pending` status-dot pulse (§9 permits it); no such dot exists in the DOM. | Loading is announced honestly by status text + spinner + loadbar; no decorative loop added. |

---

## 8. Motion deliberately rejected (find-animation-opportunities gate)

| Candidate | Why rejected |
| --- | --- |
| Scroll-triggered section entrances (IntersectionObserver reveals) | Functional reading ledger; scrolling is not a state change the user needs explained. Adds main-thread work and "motion spam" (§12.22). Views are short; the route entrance already covers arrival. |
| Parallax, hero drift, cursor follower, floating/pulsing decoration | Forbidden by §12.21; no purpose beyond decoration; performance risk. |
| Hover lift/scale on sheets, cards, chips, nav rows | Decorative micro-motion on high-frequency surfaces (§12.22); hover stays a colour change only. |
| Animated nav-indicator travel, route slide, >200 ms page transition | §9 forbids nav transforms/route delays; navigation is a tens-per-day action — the indicator fades (140 ms) and the view fades (200 ms), nothing more. |
| Height/`auto` disclosure animation for the Atelier mode switch | Layout animation (forbidden); the disclosure is opacity-only while the layout swaps instantly, so nothing shifts under the pointer. |
| Count-up numbers, animated fit-meter fill, animated stack chips | Data the user is reading must not move; colour/state only. |
| Shimmer-gradient skeletons | Gradients are forbidden; the spec's functional opacity pulse is enough. |
| Smooth scrolling / scroll-jacking / animated scroll restoration | §9 + a11y: route scroll resets instantly (App.tsx). |
| Toast stacking/queue choreography | Single-toast model; no queue exists. |
| Spring/bounce physics | No animation library is permitted (00 §2.7); the product personality is crisp editorial, not playful. |
| `will-change` promotion | No shift or dropped frames observed; promoting layers costs GPU memory for no measured gain. |

---

## 9. Verification actually run (2026-12-01, IST)

| Command | Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` | **exit 0**, clean. |
| `npm run build` | **success** — 2 262 modules; `dist/assets/index-*.css` 61.03 kB (gzip 10.20 kB; +3.58 kB vs engineer's 57.45 kB for the whole motion layer), `index-*.js` 284.72 kB (gzip 86.89 kB). |
| `node .design-review/motion/verify.mjs` (Playwright/Chromium against the root's `http://localhost:5173`) | **68/68 checks passed**, 0 console errors, 0 page errors. Only request prompting: none (generation used the server's real deterministic fallback). |
| Real-browser viewports | Desktop 1440×1000 for all flows; mobile iPhone 13 emulation (390×844, touch/coarse) for targets + composition. |
| Not run (by design) | `npm run check`, `npm run test:frontend` — QA owns the suite and asserts the old UI; nothing in this pass touched `scripts/**` or backend. No server start/stop. |

Browser checks (all passing): entrance/keyframes present and content final & opaque; route fade +
`<h1>` focus handoff; nav active indicator; gated destinations dimmed with `aria-disabled`; focus ring
2 px forest; Tab order on Atelier; segmented arrows/Space/press; palette roving + toggle; interest
Enter commit; button 1 px press travel; skip link off-screen→focus→main; input focus/hover;
loading spinner/status/`aria-busy`/stable geometry/forest surface; 3 real sheets with staggered fade;
sheet hover + focus-within; Project sheet reveal; Documents preview reveal + handoff stagger;
document tab swap + arrow roving; dialog entry/initial focus/trap/Escape/focus restore; toast entry;
tooltip show/Escape; skeleton pulse; only functional infinite loops; no scroll-driven animation;
reduced-motion instant/usable; coarse-pointer 44 px targets.

Evidence (gitignored, `.design-review/motion/`): `01-atelier-loaded-1440`,
`02-focus-ring-1440`, `03-guide-route-1440`, `04-atelier-custom-disclosed-1440`,
`05-techchip-selected-1440`, `06-skip-link-1440`, `07-generate-loading-1440`, `08-ideas-1440`,
`09-ideasheet-hover-1440`, `10-ideasheet-focus-within-1440`, `11-project-1440`, `12-documents-1440`,
`13-document-tab-switched-1440`, `14-dialog-1440`, `15-tooltip-1440`, `16-tooltip-escape-1440`,
`17-settings-1440`, `18-reduced-motion-1440`, `19-mobile-390`; `results.json`; `verify.mjs`.

---

## 10. Notes for the engineer and QA

- New/changed hooks: `.if-atelier__custom` (single disclosure wrapper), `.if-tooltip--dismissed`,
  `aria-busy` styling for primary loading. Selectors QA already relies on are unchanged
  (`#view-title`, `.if-rail`, `.if-navitem`, `.if-ideasheet`, `.if-generatebar`, `.if-workspace`,
  `.if-docnav__item`, `.if-toolbar`, `.if-md`, `.if-dialog`, `.if-toast`).
- Loading visual changed: a loading **primary** button is now forest with warm-white label + spinner +
  "Generating…" (not pale-sage). Any QA assertion that loading looks disabled should be updated.
- Coarse pointers now get 44 px `Button`/`DocumentNav`/token/`<summary>` targets; desktop visuals are
  unchanged.
- The one remaining motion-related spec gap is **LEFT-01** (loading width). Fixing it properly is a
  `Button` geometry change with global visual impact — engineer/design decision, not a CSS patch.
- Reduced-motion emulation removes all animation (project §9), so QA can assert exact equality of
  layout between modes; the skip link keeps its transform and stays keyboard-operable.
- Do not add `will-change`, scroll listeners, or further loops: the only infinite animations are the
  three functional loading indicators, and that is the ceiling in §9.
