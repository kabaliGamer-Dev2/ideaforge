# 18 — Position / layout correction pass

Geometry measured in Chromium at 1440/1280/1024/768/390/360 against the
deterministic stack (`:5199` → `:5099`). Screenshots and raw numbers are in
`.design-review/position-fix/` (`measure.json`, `layout-audit.json`). The new
zero-dep regression script is `scripts/layout-audit.mjs` (`npm run test:layout`).

## Defect → cause → fix → evidence

| # | Defect (before) | Cause | Fix | Evidence (after) |
|---|---|---|---|---|
| 1 | 390 header rendered h1 → lead → meta (Ideas: lead y92–197, meta y210) | meta lived in the first grid row while the lead sat inside the content block; mobile grid rows did not express reading order | `ViewHeader` DOM is now h1 → meta → lead → actions; CSS places the meta in the desktop margin (row 1) and mobile rows 1–4 in that order | 390 Ideas: h1 44–80, meta 92–112, lead 120–172; same order on Ideas/Documents/Guide/Settings (audit assertion per view) |
| 2 | Placed genre caption showed PLACEMARKED + Fit, wrapping “01 · Narrative dossier” to 2 lines | IdeaSheet always rendered both right-block items | Fit renders only when the sheet is not placed; left block clips to one line; right block stays single-line | caption 28px, left 1 line, 95px gap in 350px; placed caption has 0 Fit labels on all widths |
| 3 | 390 ZIP label clipped inside 101px button (scrollWidth 116) | three `flex:1` actions forced one row | ≤767 actions wrap: Copy + Download share row 1, ZIP full-width row 2; 44px heights; labels readable | Copy/Download 158×44, ZIP 324×44, scrollWidth = clientWidth (32/61/108) |
| 4 | Context rail sat above the request queue at 390 | `.if-dispatch` reordered the rail first below 1200 | ≤767 flex order: queue → context rail (full width) → preview; desktop unchanged | rail top 1179 ≥ queue bottom 1167 at 390 |
| 5 | Gated views had a second `.if-empty__rule` with “00” floating below the header hairline | EmptyState always drew its own rule; GatedView already had the header rule | `gated` EmptyState variant removes the duplicate rule and renders the numeral as a 10px filing tab on the header rule | gated Ideas: 0 `.if-empty__rule`; numeral tab 175–192 straddling header bottom 185 |
| 6 | Sticky GenerateBar was translucent (`rgba(245,243,237,.97)`) and page text ghosted through | translucent `--surface-bar` token on the bar | bar background is opaque `--warm-white`; border/shadow unchanged; other token users untouched | computed `rgb(245,243,237)`, bar 74px, same shadow/border |
| 7 | Settings system ledger rendered after §04 on mobile, detached from its summary | single aside lived after all sections | mobile copy of the ledger sits directly after §01 Provider; desktop 9–12 aside unchanged | ledger top 729 after Provider bottom 713 and before Session top 1016; desktop aside `display:none` |
| 8 | Rail lock floated at x64–76/y145–157 while icon sat x32–52/y152–172 | lock was absolutely positioned top/right of the whole item | lock moved into an icon-row wrapper: 12px, 2px gap, vertically centred on the icon, right inset 10px; same for mobile nav (no label overlap) | rail: lock 12, centreY == icon centreY, gap 2px, right inset 10px; mobile: 12px, centre delta 0, above label |
| 9 | Build sheet listed features under “Definition of done” | wrong label | label is “What ships” | rendered text “WHAT SHIPS” |
| 10 | Engine STATE cell had a 3-line rhythm vs 2-line KEY/MODEL cells | independent cell grids | plate uses a shared 3-row template via subgrid; tile spans all rows | all four label tops share y=2014; all cells 84px |
| 11 | Parameters second row: Max-tokens and Reasoning hints sat ~30px apart | label lived inside the switch row, so row counts differed | both columns share label / 44px control / hint rows; switch label moved out of its row | both hints at y=3274; both columns 121px |
| 12 | Documents “Re-run all five” centre ~8px above progress baseline | bar row alignment | request bar and action block centre-align on one row | progress centre 331 == button centre 331 |

## Verification

- `npm run test:layout`: **330/330 assertions**, six widths × six populated views
  plus gated Ideas/Project/Documents, covering horizontal overflow, interactive
  overlap, clipped controls/labels, escaping absolute elements, header order,
  caption collisions, icon centring/lock geometry and focused controls not
  covered by fixed bottom chrome.
- `npm run test:frontend` untouched (QA owns it); backend/`.env*` untouched.
- `tsc --noEmit` 0, `npm run check` 29/29, `npm run build` success.
- Screenshots: `.design-review/position-fix/audit-<view>-1440.png`,
  `audit-<view>-390.png`, `ideas-390.png`, `documents-390.png`,
  `settings-390.png`, `gated-1440.png`, `gated-390.png`,
  `gated-<view>-390.png`.
