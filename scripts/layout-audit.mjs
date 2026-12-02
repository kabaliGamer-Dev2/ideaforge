/**
 * Layout regression audit — geometry only, zero-dependency beyond Playwright.
 * Usage: npm run test:layout   (IF_BASE_URL defaults to http://localhost:5199)
 *
 * Seeds a real populated workspace through the deterministic API, then checks
 * six widths × six views (plus gated empty states) for horizontal overflow,
 * interactive overlap, clipped controls/labels, escaping absolute elements,
 * header reading order, caption collisions, icon centring and focused controls
 * hidden behind fixed bottom chrome.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.IF_BASE_URL ?? "http://localhost:5199";
const OUT = path.join(".design-review", "position-fix");
fs.mkdirSync(OUT, { recursive: true });

const WIDTHS = [1440, 1280, 1024, 768, 390, 360];
const VIEWS = ["atelier", "ideas", "project", "documents", "guide", "settings"];
let checks = 0;
let failures = 0;
const details = [];

function check(name, ok, detail = "") {
  checks += 1;
  if (!ok) {
    failures += 1;
    details.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const browser = await chromium.launch();

async function seed(page) {
  await page.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await page.locator("#if-description").fill("A campus food-waste tracker for hostel kitchens.");
  await page.getByRole("button", { name: "Generate three ideas" }).click();
  await page.waitForSelector(".if-genreboard", { timeout: 60000 });
  await page.getByRole("button", { name: /Placemark this project:/ }).first().click();
  await page.waitForURL("**/#/project");
  await page.goto(`${BASE}/#/documents`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Generate starter pack" }).click();
  await page.waitForSelector(".if-handoff", { timeout: 90000 });
}

/** In-page geometry assertions for the current view/width. */
async function auditPage(page, view, width) {
  return await page.evaluate(({ view, width }) => {
    const visible = (el) => {
      if (!(el instanceof HTMLElement)) return false;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const rectOf = (el) => el.getBoundingClientRect();
    const inChrome = (el) => Boolean(el.closest(".if-generatebar, .if-nav, .if-rail, .if-dialog-layer, .if-toast"));
    const excludeAbs = [
      "if-toast", "if-skip", "if-scrim", "if-dialog", "if-tooltip", "if-navitem__reason",
      "if-langchip", "if-keyvault__eyetip", "if-atelier__chevron", "if-toolchip",
    ];
    const output = {};

    output.scrollW = document.documentElement.scrollWidth;
    output.innerW = window.innerWidth;

    // 1. Clipped controls / labels.
    output.clipped = [];
    const controlSelectors = [
      ".if-btn", ".if-navitem", ".if-langchip", ".if-layerrow", ".if-toolchip",
      ".if-docrow__open", ".if-docpreview__name", ".if-header__title",
    ];
    document.querySelectorAll(controlSelectors.join(",")).forEach((el) => {
      if (!visible(el)) return;
      if (el.scrollWidth > el.clientWidth + 1) {
        output.clipped.push({
          selector: `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`,
          text: (el.textContent ?? "").trim().slice(0, 40),
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        });
      }
    });

    // 2. Interactive overlap (excluding ancestor/descendant, label-wrapped
    // inputs and controls nested inside another control).
    const interactives = Array.from(
      document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, [role=switch]"),
    ).filter((el) => visible(el) && !el.closest(".if-skip"));
    output.overlaps = [];
    for (let i = 0; i < interactives.length; i += 1) {
      for (let j = i + 1; j < interactives.length; j += 1) {
        const a = interactives[i];
        const b = interactives[j];
        if (a.contains(b) || b.contains(a)) continue;
        if (a.closest("label") && a.closest("label") === b.closest("label")) continue;
        if (a.closest("label")?.contains(b) || b.closest("label")?.contains(a)) continue;
        // In-field icon buttons are intentional overlays inside their input row.
        if (a.classList.contains("if-keyvault__eye") && a.closest(".if-keyvault__fieldrow") === b.closest(".if-keyvault__fieldrow")) continue;
        if (b.classList.contains("if-keyvault__eye") && a.closest(".if-keyvault__fieldrow") === b.closest(".if-keyvault__fieldrow")) continue;
        if (inChrome(a) !== inChrome(b)) continue;
        const ra = rectOf(a);
        const rb = rectOf(b);
        const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (overlapX > 2 && overlapY > 2) {
          output.overlaps.push({
            a: `${a.tagName.toLowerCase()}.${String(a.className).split(" ")[0]}:${(a.textContent ?? "").trim().slice(0, 20)}`,
            b: `${b.tagName.toLowerCase()}.${String(b.className).split(" ")[0]}:${(b.textContent ?? "").trim().slice(0, 20)}`,
            overlapX: Math.round(overlapX),
            overlapY: Math.round(overlapY),
          });
        }
      }
    }

    // 3. Absolutely positioned elements escaping their parent.
    output.escaped = [];
    document.querySelectorAll("body *").forEach((el) => {
      if (!(el instanceof HTMLElement) || !visible(el)) return;
      const style = getComputedStyle(el);
      if (style.position !== "absolute" && style.position !== "fixed") return;
      if (el.getAttribute("aria-hidden") === "true") return;
      const classes = String(el.className);
      if (excludeAbs.some((token) => classes.includes(token))) return;
      if (style.position === "fixed") return;
      const parent = el.offsetParent;
      if (!(parent instanceof HTMLElement)) return;
      const r = rectOf(el);
      const p = rectOf(parent);
      const escaped =
        r.left < p.left - 3 || r.top < p.top - 3 || r.right > p.right + 3 || r.bottom > p.bottom + 3;
      if (escaped) {
        output.escaped.push({
          selector: `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`,
          text: (el.textContent ?? "").trim().slice(0, 30),
          element: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
          parent: [Math.round(p.left), Math.round(p.top), Math.round(p.right), Math.round(p.bottom)],
        });
      }
    });

    // 4. Header reading order at ≤767: h1 → meta → lead → actions.
    output.header = null;
    if (width <= 767) {
      const h1 = document.querySelector(".if-header__title");
      const meta = document.querySelector(".if-header__meta");
      const lead = document.querySelector(".if-header__lead");
      const actions = document.querySelector(".if-header__actions");
      if (h1 && meta) {
        const rh = rectOf(h1);
        const rm = rectOf(meta);
        const rl = lead ? rectOf(lead) : null;
        const ra = actions ? rectOf(actions) : null;
        output.header = {
          ordered:
            rm.top >= rh.bottom - 1 &&
            (!rl || rl.top >= rm.bottom - 1) &&
            (!ra || !rl || ra.top >= rl.bottom - 1),
          h1: [Math.round(rh.top), Math.round(rh.bottom)],
          meta: [Math.round(rm.top), Math.round(rm.bottom)],
          lead: rl ? [Math.round(rl.top), Math.round(rl.bottom)] : null,
          actions: ra ? [Math.round(ra.top), Math.round(ra.bottom)] : null,
        };
      }
    }

    // 5. Caption collision and one-line left block on Ideas.
    output.caption = null;
    if (view === "ideas") {
      const sheets = Array.from(document.querySelectorAll(".if-genre"));
      const captions = sheets.map((sheet) => {
        const caption = sheet.querySelector(".if-genre__caption");
        const left = sheet.querySelector(".if-genre__genrename");
        const right = sheet.querySelector(".if-genre__captionright");
        if (!caption || !left || !right) return null;
        const rc = rectOf(caption);
        const rl = rectOf(left);
        const rr = rectOf(right);
        return {
          height: Math.round(rc.height),
          leftRects: left.getClientRects().length,
          gap: Math.round(rr.left - rl.right),
          placed: Boolean(sheet.querySelector(".if-genre__placed")),
          fit: Boolean(sheet.querySelector(".if-genre__fit")),
        };
      }).filter(Boolean);
      output.caption = {
        captions,
        collision: captions.some((caption) => caption.gap < 0),
        oneLine: captions.every((caption) => caption.leftRects === 1),
        bothPlacedAndFit: captions.some((caption) => caption.placed && caption.fit),
        minHeight: captions.every((caption) => caption.height >= 28),
      };
    }

    // 6. Icon-only controls centre their glyph; nav locks share the icon row.
    output.icons = [];
    document.querySelectorAll(".if-keyvault__eye, .if-stepper__btn").forEach((control) => {
      if (!visible(control)) return;
      const icon = control.querySelector("svg");
      if (!icon) return;
      const rc = rectOf(control);
      const ri = rectOf(icon);
      output.icons.push({
        selector: `${control.tagName.toLowerCase()}.${String(control.className).split(" ")[0]}`,
        dx: Math.abs(Math.round(rc.left + rc.width / 2 - (ri.left + ri.width / 2))),
        dy: Math.abs(Math.round(rc.top + rc.height / 2 - (ri.top + ri.height / 2))),
      });
    });

    output.locks = [];
    document.querySelectorAll(".if-navitem--locked").forEach((item) => {
      const icon = item.querySelector(".if-navitem__icon");
      const lock = item.querySelector(".if-navitem__lock");
      if (!icon || !lock || !visible(lock)) return;
      const ri = rectOf(icon);
      const rl = rectOf(lock);
      output.locks.push({
        size: Math.round(rl.width),
        dy: Math.abs(Math.round(ri.top + ri.height / 2 - (rl.top + rl.height / 2))),
        gap: Math.round(rl.left - ri.right),
      });
    });

    return output;
  }, { view, width });
}

// ── Populated workspace: six widths × six views ─────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));
  await seed(page);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: width < 1024 ? 844 : 900 });
    for (const view of VIEWS) {
      await page.goto(`${BASE}/#/${view}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(250);
      const audit = await auditPage(page, view, width);
      const label = `${width}px ${view}`;
      check(`${label}: no horizontal page scroll`, audit.scrollW <= audit.innerW + 1, `scrollW=${audit.scrollW}`);
      check(`${label}: no clipped control/label`, audit.clipped.length === 0, JSON.stringify(audit.clipped.slice(0, 3)));
      check(`${label}: no interactive overlap`, audit.overlaps.length === 0, JSON.stringify(audit.overlaps.slice(0, 3)));
      check(`${label}: no absolute element escapes its parent`, audit.escaped.length === 0, JSON.stringify(audit.escaped.slice(0, 3)));
      check(`${label}: icons centred in icon-only controls`, audit.icons.every((icon) => icon.dx <= 2 && icon.dy <= 2), JSON.stringify(audit.icons.filter((icon) => icon.dx > 2 || icon.dy > 2)));
      check(`${label}: nav locks are 12px, icon-aligned and 2px from the icon`, audit.locks.every((lock) => lock.size === 12 && lock.dy <= 1 && lock.gap === 2), JSON.stringify(audit.locks));
      if (width <= 767 && audit.header) {
        check(`${label}: header order h1 → meta → lead → actions`, audit.header.ordered, JSON.stringify(audit.header));
      }
      if (audit.caption) {
        check(`${label}: genre captions do not collide`, !audit.caption.collision, JSON.stringify(audit.caption.captions));
        check(`${label}: genre caption left block is one line`, audit.caption.oneLine, JSON.stringify(audit.caption.captions));
        check(`${label}: placed caption never shows Fit`, !audit.caption.bothPlacedAndFit, JSON.stringify(audit.caption.captions));
        check(`${label}: genre caption keeps 28px min-height`, audit.caption.minHeight, JSON.stringify(audit.caption.captions));
      }
      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: path.join(OUT, `audit-${view}-${width}.png`),
          fullPage: width === 390,
        });
      }
    }

    // Focused controls must not be covered by the fixed bottom stack.
    await page.goto(`${BASE}/#/${VIEWS[0]}`, { waitUntil: "networkidle" });
    const fixed = await page.evaluate(() => {
      const bars = [document.querySelector(".if-generatebar"), document.querySelector(".if-nav")]
        .filter(Boolean)
        .filter((el) => getComputedStyle(el).position === "fixed" || getComputedStyle(el).position === "sticky")
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
        });
      return bars;
    });
    if (fixed.length > 0) {
      const controls = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll(".if-main button, .if-main input, .if-main textarea, .if-main a[href]"))
          .filter((el) => {
            const style = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return style.display !== "none" && r.width > 0 && r.height > 0 && !el.closest(".if-generatebar, .if-nav");
          });
        return els.slice(0, 8).map((el) => ({ id: el.id || (el.textContent ?? "").trim().slice(0, 20) }));
      });
      for (let index = 0; index < controls.length; index += 1) {
        const covered = await page.evaluate(({ index, fixed }) => {
          const els = Array.from(document.querySelectorAll(".if-main button, .if-main input, .if-main textarea, .if-main a[href]"))
            .filter((el) => {
              const style = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return style.display !== "none" && r.width > 0 && r.height > 0 && !el.closest(".if-generatebar, .if-nav");
            });
          const el = els[index];
          if (!el) return true;
          el.focus({ preventScroll: true });
          el.scrollIntoView({ block: "center", inline: "nearest" });
          const r = el.getBoundingClientRect();
          return fixed.some((bar) => {
            const overlapX = Math.min(r.right, bar.right) - Math.max(r.left, bar.left);
            const overlapY = Math.min(r.bottom, bar.bottom) - Math.max(r.top, bar.top);
            return overlapX > 2 && overlapY > 2;
          });
        }, { index, fixed });
        check(`${width}px: focused control ${index + 1} is not covered by bottom chrome`, !covered);
      }
    }
  }
  check("populated sweep: console clean", consoleErrors.length === 0, consoleErrors.join(" | "));
  await ctx.close();
}

// ── Gated empty states: no double hairline, tab attached, clean geometry ────
for (const width of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 1024 ? 844 : 900 } });
  const page = await ctx.newPage();
  for (const view of ["ideas", "project", "documents"]) {
    await page.goto(`${BASE}/#/${view}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(250);
    const audit = await auditPage(page, view, width);
    const gated = await page.evaluate(() => {
      const numeral = document.querySelector(".if-empty__numeral")?.getBoundingClientRect();
      const header = document.querySelector(".if-header")?.getBoundingClientRect();
      return {
        rules: document.querySelectorAll(".if-empty__rule").length,
        numeral: numeral ? [Math.round(numeral.top), Math.round(numeral.bottom)] : null,
        headerBottom: header ? Math.round(header.bottom) : null,
      };
    });
    const label = `${width}px gated ${view}`;
    check(`${label}: no horizontal scroll`, audit.scrollW <= audit.innerW + 1, `scrollW=${audit.scrollW}`);
    check(`${label}: no duplicate empty-state hairline`, gated.rules === 0, JSON.stringify(gated));
    check(`${label}: numeral tab sits on the header rule`, gated.numeral && gated.headerBottom !== null && Math.abs(gated.numeral[0] - gated.headerBottom) <= 12, JSON.stringify(gated));
    check(`${label}: no clipped controls`, audit.clipped.length === 0, JSON.stringify(audit.clipped.slice(0, 3)));
    check(`${label}: no interactive overlap`, audit.overlaps.length === 0, JSON.stringify(audit.overlaps.slice(0, 3)));
    if (width <= 767 && audit.header) {
      check(`${label}: header order h1 → meta`, audit.header.ordered, JSON.stringify(audit.header));
    }
    if (width === 390) {
      await page.screenshot({ path: path.join(OUT, `gated-${view}-390.png`), fullPage: false });
    }
  }
  await ctx.close();
}

await browser.close();

console.log(`\n${checks - failures}/${checks} layout checks passed (${checks} assertions)`);
if (failures > 0) {
  console.log(`FAILURES:\n${details.slice(0, 30).join("\n")}`);
}
fs.writeFileSync(path.join(OUT, "layout-audit.json"), JSON.stringify({ checks, failures, details }, null, 2));
process.exit(failures === 0 ? 0 : 1);
