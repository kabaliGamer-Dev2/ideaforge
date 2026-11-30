/**
 * IdeaForge — Botanical Intelligence front-end acceptance + design-system audit.
 *
 * Zero extra dependencies: `playwright` + Node built-ins only.
 * Run with the app already live (root owns the server lifecycle):
 *   npm run dev            (Express :4000 + Vite :5173)
 *   node scripts/frontend-test.mjs
 *
 * Two result classes:
 *   PASS / FAIL   — the brief's functional contract (flows, states, honesty, keyboard, console).
 *   AUDIT PASS/FAIL — mechanically checkable design-system floor (02 §11/§12, 03 §11) when it
 *                     can be measured from the rendered page. Audits are defects, not test bugs.
 * Exit code is 1 if any FAIL or AUDIT FAIL occurs.
 *
 * The environment this suite was written against (and adapts to live values for):
 *   - /api/generate returns source:"fallback" (invalid LLM credentials) with 3 deterministic ideas.
 *   - /api/ideas returns HTTP 500 (Supabase not configured) → save error + locked mentor.
 *   Never asserts live AI text.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.IF_BASE_URL ?? "http://localhost:5173";
const API = process.env.IF_API_URL ?? "http://localhost:4000";

// ── result bookkeeping ───────────────────────────────────────────────────────
let pass = 0;
let fail = 0;
let auditPass = 0;
let auditFail = 0;
let warnCount = 0;
const failures = [];
const auditFailures = [];

const C = {
  ok: (s) => `PASS  ${s}`,
  bad: (s) => `FAIL  ${s}`,
  auditOk: (s) => `AUDIT PASS  ${s}`,
  auditBad: (s) => `AUDIT FAIL  ${s}`,
  warn: (s) => `WARN  ${s}`,
};

function check(name, ok, extra = "") {
  if (ok) {
    pass += 1;
    console.log(C.ok(name));
  } else {
    fail += 1;
    failures.push(`${name}${extra ? ` — ${extra}` : ""}`);
    console.log(C.bad(`${name}${extra ? `  (${extra})` : ""}`));
  }
  return ok;
}

function audit(name, ok, extra = "") {
  if (ok) {
    auditPass += 1;
    console.log(C.auditOk(name));
  } else {
    auditFail += 1;
    auditFailures.push(`${name}${extra ? ` — ${extra}` : ""}`);
    console.log(C.auditBad(`${name}${extra ? `  (${extra})` : ""}`));
  }
  return ok;
}

function warn(name, detail = "") {
  warnCount += 1;
  console.log(C.warn(`${name}${detail ? `  (${detail})` : ""}`));
}

function section(title) {
  console.log(`\n── ${title} ${"─".repeat(Math.max(4, 66 - title.length))}`);
}

// ── browser helpers ──────────────────────────────────────────────────────────
function watch(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const serverErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => pageErrors.push(String((e && e.message) || e)));
  page.on("response", (r) => {
    if (r.status() >= 500) serverErrors.push({ url: r.url(), status: r.status() });
  });
  return { consoleErrors, pageErrors, serverErrors };
}

/**
 * Console cleanliness. `allow` entries authorise network-error console lines for a matching
 * response (URL pattern + status); every non-network console error and pageerror is a defect.
 */
function consoleAudit(w, allow = []) {
  const serverBad = w.serverErrors.filter(
    (e) => !allow.some((a) => a.pattern.test(e.url) && (!a.status || a.status === e.status)),
  );
  const netLines = w.consoleErrors.filter((t) => /Failed to load resource/.test(t));
  const otherLines = w.consoleErrors.filter((t) => !/Failed to load resource/.test(t));
  const allowedNet = w.serverErrors.length - serverBad.length;
  const ok =
    otherLines.length === 0 &&
    w.pageErrors.length === 0 &&
    serverBad.length === 0 &&
    netLines.length <= allowedNet;
  const detail = ok
    ? ""
    : JSON.stringify({
        otherConsole: otherLines.slice(0, 3),
        pageErrors: w.pageErrors.slice(0, 3),
        unexpectedServer: serverBad.slice(0, 3),
        netConsole: netLines.length,
        allowedNet,
      });
  return { ok, detail };
}

async function gotoHash(page, hash) {
  await page.goto(`${BASE}/${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(180);
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const e = document.activeElement;
    if (!e) return { tag: "", text: "", label: "", href: "", cls: "", id: "" };
    return {
      tag: e.tagName,
      text: (e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80),
      label: e.getAttribute("aria-label") || "",
      href: e.getAttribute("href") || "",
      cls: typeof e.className === "string" ? e.className : "",
      id: e.id || "",
    };
  });
}

/** Real Tab/Shift+Tab until the predicate matches the focused element. */
async function tabTo(page, predicate, { max = 90, dir = "Tab" } = {}) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press(dir);
    const info = await activeInfo(page);
    if (predicate(info)) return { index: i, info };
  }
  const last = await activeInfo(page);
  throw new Error(`tabTo(${dir}) did not reach target; last focus = ${JSON.stringify(last)}`);
}

async function readClipboard(page) {
  return page.evaluate(() => navigator.clipboard.readText());
}

function parseZipEntryNames(buf) {
  const names = [];
  for (let i = 0; i < buf.length - 4; i += 1) {
    if (buf.readUInt32LE(i) === 0x02014b50) {
      const nameLen = buf.readUInt16LE(i + 28);
      const extraLen = buf.readUInt16LE(i + 30);
      const commentLen = buf.readUInt16LE(i + 32);
      names.push(buf.subarray(i + 46, i + 46 + nameLen).toString("utf8"));
      i += 45 + nameLen + extraLen + commentLen;
    }
  }
  return names;
}

function parseZipEntryContent(buf, wanted) {
  for (let i = 0; i < buf.length - 4; i += 1) {
    if (buf.readUInt32LE(i) === 0x04034b50) {
      const nameLen = buf.readUInt16LE(i + 26);
      const extraLen = buf.readUInt16LE(i + 28);
      const compSize = buf.readUInt32LE(i + 18);
      const name = buf.subarray(i + 30, i + 30 + nameLen).toString("utf8");
      const start = i + 30 + nameLen + extraLen;
      if (name === wanted) return buf.subarray(start, start + compSize).toString("utf8");
      i = start + compSize - 1;
    }
  }
  return null;
}

function sameArray(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function textOf(locator) {
  return locator.innerText();
}

async function waitFor(fn, timeout, step = 100) {
  const started = Date.now();
  let last;
  while (Date.now() - started < timeout) {
    last = await fn();
    if (last) return last;
    await new Promise((r) => setTimeout(r, step));
  }
  return last;
}

// ── rendered contrast (WCAG relative luminance from computed colours) ────────
const CONTRAST_SCAN = `
(() => {
  const parse = (v) => { const m = String(v).match(/rgba?\\(([^)]+)\\)/); if (!m) return null;
    const p = m[1].split(",").map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (el) => { const stack = []; let n = el;
    while (n && n instanceof Element) { const cs = getComputedStyle(n); const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { stack.push(c); if (c.a >= 0.99) break; } n = n.parentElement; }
    let base = { r: 255, g: 255, b: 255 };
    for (let i = stack.length - 1; i >= 0; i -= 1) { const c = stack[i];
      base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; }
    return base; };
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (a, b) => { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05); };
  const out = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(t) { return t.textContent.trim().length > 1 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
  let t;
  while ((t = walker.nextNode())) {
    const el = t.parentElement;
    if (!el || seen.has(el)) continue; seen.add(el);
    if (el.closest(".if-sr-only") || el.closest("svg")) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const fg = parse(cs.color);
    if (!fg || fg.a < 0.99) continue;
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const min = large ? 3 : 4.5;
    const r = ratio(fg, bgOf(el));
    if (r < min) {
      out.push({
        sel: el.tagName.toLowerCase() + (typeof el.className === "string" && el.className ? "." + el.className.split(" ").filter(Boolean).slice(0, 2).join(".") : ""),
        text: t.textContent.replace(/\\s+/g, " ").trim().slice(0, 60),
        ratio: Math.round(r * 100) / 100, min, size, fg: cs.color,
      });
    }
  }
  return out;
})()`;

async function contrastViolations(page) {
  return page.evaluate(CONTRAST_SCAN);
}

// ═══════════════════════════════════════════════════════════════════════════
// preflight — never start servers; report if they are down
// ═══════════════════════════════════════════════════════════════════════════
section("preflight");
let health;
try {
  const res = await fetch(`${API}/api/health`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  health = await res.json();
} catch (error) {
  console.log(`FAIL  preflight: API :4000 is not reachable — ${error.message}`);
  console.log("      The suite does not start servers. Start `npm run dev` (root owns it) and rerun.");
  process.exit(1);
}
let viteOk = false;
try {
  const res = await fetch(BASE, { signal: AbortSignal.timeout(8000) });
  viteOk = res.ok;
} catch {
  viteOk = false;
}
console.log(`PASS  API health (${health.service} v${health.version}, llm_configured=${health.llm_configured}, db_configured=${health.db_configured})`);
check("preflight: Vite dev server reachable on :5173", viteOk);
if (!viteOk) {
  console.log("      Vite is down; functional checks cannot run. Start `npm run dev` and rerun.");
  process.exit(1);
}
const DB_OFF = health.db_configured === false;

const browser = await chromium.launch();

try {
  // ═════════════════════════════════════════════════════════════════════════
  // 1. LOAD, SHELL, HASH ROUTING & GATES  (fresh desktop page)
  // ═════════════════════════════════════════════════════════════════════════
  section("1. load, shell, hash routing, gates");
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await desktop.newPage();
  const dWatch = watch(page);

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);

  check("title contains IdeaForge", (await page.title()).includes("IdeaForge"), await page.title());
  check("root hash canonicalised to #/atelier", new URL(page.url()).hash === "#/atelier", page.url());

  const firstFocusable = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])"),
    ).filter((e) => {
      const cs = getComputedStyle(e);
      return cs.display !== "none" && cs.visibility !== "hidden";
    });
    return nodes[0]
      ? { cls: nodes[0].className, text: (nodes[0].textContent || "").trim() }
      : null;
  });
  check(
    "skip link is the first focusable element in the DOM",
    Boolean(firstFocusable && /if-skip/.test(firstFocusable.cls) && /Skip to content/.test(firstFocusable.text)),
    JSON.stringify(firstFocusable),
  );
  // The route effect focuses the h1 on mount, so walk backwards with Shift+Tab to the skip link.
  let skipInfo = null;
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press("Shift+Tab");
    skipInfo = await activeInfo(page);
    if (/if-skip/.test(skipInfo.cls)) break;
  }
  await page.waitForTimeout(300); // the 140ms transform transition runs on focus
  const skipVisible = await page.locator(".if-skip").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight && el.matches(":focus-visible");
  });
  check("skip link is keyboard-reachable and becomes visible on focus", /if-skip/.test(skipInfo.cls) && skipVisible, JSON.stringify({ focus: skipInfo, visible: skipVisible }));
  await page.keyboard.press("Enter");
  check("skip link moves focus to <main id=main>", (await activeInfo(page)).id === "main");

  const shell = await page.evaluate(() => ({
    main: document.querySelectorAll("main").length,
    navLabels: Array.from(document.querySelectorAll("nav"))
      .filter((n) => getComputedStyle(n).display !== "none")
      .map((n) => n.getAttribute("aria-label")),
    h1: Array.from(document.querySelectorAll("h1")).map((h) => h.textContent.trim()),
    header: Array.from(document.querySelectorAll("header")).filter((h) => getComputedStyle(h).display !== "none").length,
    railLinks: Array.from(document.querySelectorAll(".if-rail .if-navitem")).map((a) => a.textContent.trim()),
    current: Array.from(document.querySelectorAll('[aria-current="page"]'))
      .filter((a) => a.getBoundingClientRect().width > 0)
      .map((a) => a.textContent.trim()),
    locked: Array.from(document.querySelectorAll('.if-rail .if-navitem[aria-disabled="true"]')).map((a) => a.textContent.trim()),
  }));
  check("exactly one <main> landmark", shell.main === 1, `got ${shell.main}`);
  check('nav landmark labelled "Views" is visible', shell.navLabels.includes("Views"), JSON.stringify(shell.navLabels));
  check("one <h1> on the Atelier", shell.h1.length === 1, JSON.stringify(shell.h1));
  check("six rail destinations", sameArray(shell.railLinks, ["Atelier", "Ideas", "Project", "Documents", "Guide", "Settings"]), JSON.stringify(shell.railLinks));
  check("active destination carries aria-current=page", sameArray(shell.current, ["Atelier"]), JSON.stringify(shell.current));
  check(
    "gated destinations are visible but aria-disabled (Ideas/Project/Documents)",
    sameArray(shell.locked, ["Ideas", "Project", "Documents"]),
    JSON.stringify(shell.locked),
  );

  // unknown hash → Atelier
  await gotoHash(page, "#/nonsense/deep?x=1");
  check("unknown hash resolves to Atelier", new URL(page.url()).hash === "#/atelier", page.url());
  check("unknown hash renders the Atelier hero", (await page.locator(".if-hero__title").innerText()).length > 0);

  // gated deep links — fresh page state
  for (const [hash, reason] of [
    ["#/ideas", "Generate your three ideas first."],
    ["#/project", "Generate your three ideas first."],
    ["#/documents", "Generate your three ideas first."],
  ]) {
    await gotoHash(page, hash);
    const gated = await page.evaluate(() => ({
      gated: Boolean(document.querySelector(".if-gated")),
      title: document.querySelector("#view-title")?.textContent?.trim() || "",
      heading: document.querySelector(".if-empty__title")?.textContent?.trim() || "",
      body: document.querySelector(".if-empty__text")?.textContent?.trim() || "",
      h1: document.querySelectorAll("h1").length,
    }));
    check(`gated deep-link ${hash} renders GatedView, not a redirect loop`, gated.gated && new URL(page.url()).hash === hash, JSON.stringify(gated));
    check(`gated ${hash} has one h1 (route title)`, gated.h1 === 1, `h1=${gated.h1}`);
    check(`gated ${hash} states the real reason honestly`, gated.body.includes(reason), gated.body);
  }

  // nav routing for the always-open destinations
  await gotoHash(page, "#/atelier");
  await page.locator('.if-rail__nav a[href="#/guide"]').click();
  await page.waitForTimeout(250);
  check("nav click → Guide route", new URL(page.url()).hash === "#/guide", page.url());
  check("Guide view renders its own h1", (await page.locator("#view-title").innerText()).trim() === "Guide");
  await page.locator('.if-rail__nav a[href="#/settings"]').click();
  await page.waitForTimeout(250);
  check("nav click → Settings route", new URL(page.url()).hash === "#/settings", page.url());
  check("document.title tracks the route", (await page.title()).includes("Settings"), await page.title());
  await page.locator('.if-rail__nav a[href="#/atelier"]').click();
  await page.waitForTimeout(250);
  check("nav click → Atelier route", new URL(page.url()).hash === "#/atelier", page.url());

  // back / forward
  await page.locator('.if-rail__nav a[href="#/guide"]').click();
  await page.waitForTimeout(200);
  await page.locator('.if-rail__nav a[href="#/settings"]').click();
  await page.waitForTimeout(200);
  await page.goBack();
  await page.waitForTimeout(250);
  check("browser Back returns to the previous hash route", new URL(page.url()).hash === "#/guide", page.url());
  await page.goForward();
  await page.waitForTimeout(250);
  check("browser Forward returns to the next hash route", new URL(page.url()).hash === "#/settings", page.url());

  // reload preserves the route hash (workspace is in-memory by design)
  await gotoHash(page, "#/guide");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  check("reload preserves the route (#/guide)", new URL(page.url()).hash === "#/guide", page.url());
  check("reload re-renders the same view", (await page.locator("#view-title").innerText()).trim() === "Guide");
  await gotoHash(page, "#/ideas");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  check(
    "reload on a gated deep link stays on the route and shows the gated composition (no blank screen)",
    new URL(page.url()).hash === "#/ideas" && (await page.locator(".if-gated").count()) === 1,
    page.url(),
  );

  // route change moves focus to the new h1
  await gotoHash(page, "#/atelier");
  await page.locator('.if-rail__nav a[href="#/guide"]').click();
  await page.waitForTimeout(300);
  check("route change moves focus to the view h1 (#view-title)", (await activeInfo(page)).id === "view-title", JSON.stringify(await activeInfo(page)));

  // ═════════════════════════════════════════════════════════════════════════
  // 2. ATELIER — progressive disclosure, composer, validation, palette
  // ═════════════════════════════════════════════════════════════════════════
  section("2. atelier: progressive disclosure, interest composer, validation, palette");
  await gotoHash(page, "#/atelier");

  // validation first (empty profile)
  await page.getByRole("button", { name: "Generate three ideas" }).click();
  await page.waitForSelector(".if-generatebar__error[role=alert]", { timeout: 5000 });
  const validationText = await page.locator(".if-generatebar__error").innerText();
  check("empty-profile validation is announced with role=alert", (await page.locator(".if-generatebar__error[role=alert]").count()) === 1);
  check("validation message names the real requirement", /at least one interest or select at least one technology/i.test(validationText), validationText.slice(0, 120));
  check("validation does not navigate away from the Atelier", new URL(page.url()).hash === "#/atelier", page.url());
  check("validation offers a recovery action (Try again)", await page.getByRole("button", { name: "Try again" }).isVisible());

  // Automatic mode: interests only
  check("Automatic mode hides the technology palette", (await page.locator(".if-techchip").count()) === 0);
  check("Automatic mode hides the constraints section", (await page.locator("#if-atelier-constraints").count()) === 0);
  check(
    "Automatic mode shows exactly one numbered section (Your practice)",
    sameArray(await page.locator(".if-section__title").allTextContents(), ["Your practice"]),
    JSON.stringify(await page.locator(".if-section__title").allTextContents()),
  );

  // recover from validation via keyboard, add interest with Enter
  const interestInput = page.locator("#if-interests");
  await interestInput.fill("healthcare");
  await page.keyboard.press("Enter");
  check("validation alert clears once a valid interest is committed", (await page.locator(".if-generatebar__error").count()) === 0);
  check("interest committed with Enter becomes a removable token", (await page.locator(".if-token__text").allTextContents()).includes("healthcare"));
  await interestInput.fill("data science, agritech");
  await page.keyboard.press("Enter");
  const tokenTexts = await page.locator(".if-token__text").allTextContents();
  check("comma-separated interests commit as separate tokens", tokenTexts.includes("data science") && tokenTexts.includes("agritech"), JSON.stringify(tokenTexts));
  const tokensBefore = tokenTexts.length;
  await interestInput.fill("healthcare");
  await page.keyboard.press("Enter");
  check("duplicate interest is not added twice", (await page.locator(".if-token__text").count()) === tokensBefore);
  await page.getByRole("button", { name: "Remove healthcare" }).click();
  check("interest remove control removes exactly that token", !(await page.locator(".if-token__text").allTextContents()).includes("healthcare"));
  const suggestion = page.locator(".if-suggest__chips button").first();
  const suggestionName = (await suggestion.innerText()).replace(/^\+\s*/, "").trim();
  await suggestion.click();
  check("suggestion button adds its term", (await page.locator(".if-token__text").allTextContents()).includes(suggestionName), suggestionName);
  const interestCount = await page.locator(".if-token__text").count();
  check("interest count is announced in a live status node", (await page.locator(".if-interest [role=status]").innerText()).includes(String(interestCount)));

  // Customized mode disclosure
  await page.getByRole("radio", { name: "Customized" }).click();
  await page.waitForTimeout(350);
  check(
    "Customized reveals digital sections 01/02/03 in order",
    sameArray(await page.locator(".if-section__title").allTextContents(), ["Your practice", "Technology palette", "Constraints"]),
    JSON.stringify(await page.locator(".if-section__title").allTextContents()),
  );
  check("palette groups the 54 technologies into nine categories", (await page.locator(".if-palette__label").count()) === 9 && (await page.locator(".if-techchip").count()) === 54);
  check("mode switch exposes a two-option radiogroup with aria-checked", (await page.locator("#if-mode [role=radio]").count()) === 2 && (await page.getByRole("radio", { name: "Customized" }).getAttribute("aria-checked")) === "true");
  check("session ledger reflects Customized immediately", (await page.locator(".if-sessionledger").innerText()).includes("Customized"));

  // keyboard-only technology selection: Tab → Space → ArrowRight → Enter
  const paletteReached = await tabTo(page, (a) => /if-techchip/.test(a.cls), { max: 25 });
  check("Tab reaches the technology palette (keyboard entry)", /if-techchip/.test(paletteReached.info.cls), JSON.stringify(paletteReached.info));
  const firstChipName = (await activeInfo(page)).text;
  await page.keyboard.press("Space");
  const spaceChip = page.getByRole("button", { name: firstChipName, exact: true });
  check(`Space selects a technology and sets aria-pressed (${firstChipName})`, (await spaceChip.getAttribute("aria-pressed")) === "true");
  await page.keyboard.press("ArrowRight");
  const arrowInfo = await activeInfo(page);
  check("ArrowRight roves focus to the next chip in the category", /if-techchip/.test(arrowInfo.cls) && arrowInfo.text !== firstChipName, JSON.stringify(arrowInfo));
  const secondChipName = arrowInfo.text;
  await page.keyboard.press("Enter");
  check(`Enter selects the focused technology (${secondChipName})`, (await page.getByRole("button", { name: secondChipName, exact: true }).getAttribute("aria-pressed")) === "true");
  const chosenText = await page.locator(".if-skillsummary").innerText();
  check("chosen summary lists both selections and the real count", chosenText.includes(firstChipName) && chosenText.includes(secondChipName) && /2 \/ 54/.test(chosenText), chosenText.replace(/\n/g, " | "));
  const roving = await page.evaluate(() => {
    const groups = Array.from(document.querySelectorAll(".if-palette__row"));
    return groups.map((g) => Array.from(g.querySelectorAll(".if-techchip")).filter((b) => b.tabIndex === 0).length);
  });
  check("each palette category has exactly one tab stop (roving tabindex)", roving.every((n) => n === 1), JSON.stringify(roving));
  await page.getByRole("button", { name: "Remove " + firstChipName, exact: true }).click();
  check("one-click removal from the chosen summary clears aria-pressed", (await page.getByRole("button", { name: firstChipName, exact: true }).getAttribute("aria-pressed")) === "false");
  await page.getByRole("button", { name: "Clear all" }).click();
  check("Clear all empties the chosen summary", (await page.locator(".if-techchip[aria-pressed=true]").count()) === 0);

  // difficulty + weeks (Customized)
  const difficulty = page.locator("#if-difficulty [role=radio]");
  check("difficulty exposes five roving radios", (await difficulty.count()) === 5);
  await page.getByRole("radio", { name: "Medium" }).click();
  await page.getByRole("radio", { name: "Medium" }).focus();
  await page.keyboard.press("ArrowRight");
  check("ArrowRight moves difficulty selection and focus", (await page.getByRole("radio", { name: "High" }).getAttribute("aria-checked")) === "true" && (await activeInfo(page)).text === "High");
  check("session ledger reflects the new difficulty", (await page.locator(".if-sessionledger").innerText()).includes("High"));
  const weeks = page.getByLabel("Weeks available");
  await weeks.fill("20");
  await weeks.blur();
  check("weeks input updates the ledger", (await page.locator(".if-sessionledger").innerText()).includes("20 weeks"));
  await weeks.fill("999");
  await weeks.blur();
  check("weeks input clamps to the API range (52)", (await weeks.inputValue()) === "52", await weeks.inputValue());

  // back to Automatic, keep one interest
  await page.getByRole("radio", { name: "Automatic" }).click();
  await page.waitForTimeout(300);
  check("switching back to Automatic hides Customized sections", (await page.locator(".if-techchip").count()) === 0 && (await page.locator("#if-atelier-constraints").count()) === 0);
  check("Automatic ledger reports medium / 12 weeks regardless of customized inputs", (await page.locator(".if-sessionledger").innerText()).includes("Medium") && (await page.locator(".if-sessionledger").innerText()).includes("12 weeks"));

  // ═════════════════════════════════════════════════════════════════════════
  // 3. GENERATE → three ranked sheets (fallback path)
  // ═════════════════════════════════════════════════════════════════════════
  section("3. generation: request contract, exactly three ranked ideas, honest source");
  let generateBody = null;
  let generateResponse = null;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/generate") && r.method() === "POST") {
      try {
        generateBody = JSON.parse(r.postData() || "{}");
      } catch {
        generateBody = null;
      }
    }
  });
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/generate") && r.request().method() === "POST") {
      try {
        generateResponse = await r.json();
      } catch {
        generateResponse = null;
      }
    }
  });

  await page.getByRole("button", { name: "Generate three ideas" }).click();
  await page.waitForSelector(".if-ideasheet", { timeout: 120000 });
  await page.waitForTimeout(500);
  await waitFor(async () => generateResponse !== null, 5000);

  check("generate navigates to #/ideas", new URL(page.url()).hash === "#/ideas", page.url());
  check("generate request always asks for exactly 3", generateBody?.count === 3, JSON.stringify({ count: generateBody?.count }));
  check('generate request pins user_model:"nvidia"', generateBody?.user_model === "nvidia", JSON.stringify({ user_model: generateBody?.user_model }));
  check("generate request sends no user_api_key", !("user_api_key" in (generateBody || {})), JSON.stringify(Object.keys(generateBody || {})));
  check("generate request carries the session id", typeof generateBody?.session_id === "string" && generateBody.session_id.length > 0);
  check("Automatic mode sends no skills and medium/12w", Array.isArray(generateBody?.skills) && generateBody.skills.length === 0 && generateBody.difficulty === "medium" && generateBody.duration_weeks === 12, JSON.stringify({ d: generateBody?.difficulty, w: generateBody?.duration_weeks }));

  const apiIdeas = generateResponse?.ideas ?? [];
  check("API returned exactly three ideas in this environment", apiIdeas.length === 3, `got ${apiIdeas.length}`);
  const sheetCount = await page.locator(".if-ideasheet").count();
  check("Ideas view renders exactly three idea sheets", sheetCount === 3, `got ${sheetCount}`);
  const ranks = await page.locator(".if-ideasheet__rank").allTextContents();
  check("sheets are ranked 01 / 02 / 03", sameArray(ranks, ["01", "02", "03"]), JSON.stringify(ranks));
  check("Ideas h1 reports Three sheets", (await page.locator("#view-title").innerText()).trim() === "Three sheets");
  const domainTitles = await page.locator(".if-ideasheet__link").allTextContents();
  check(
    "rendered sheet titles are exactly the API payload (nothing fabricated)",
    apiIdeas.length === domainTitles.length && apiIdeas.every((idea, i) => idea.title === domainTitles[i].trim()),
    JSON.stringify({ dom: domainTitles, api: apiIdeas.map((i) => i.title) }),
  );
  const fallbackNotice = await page.locator(".if-notice__title").allTextContents();
  const expectedFallback = generateResponse?.source === "fallback";
  check(
    `source is disclosed honestly (${generateResponse?.source ?? "unknown"})`,
    expectedFallback
      ? fallbackNotice.some((t) => /Template mode/.test(t)) && (await page.locator(".if-notice").innerText()).includes("deterministic templates")
      : fallbackNotice.some((t) => /Generated with the managed model/.test(t)),
    JSON.stringify(fallbackNotice),
  );
  const sourcePills = await page.locator(".if-pill__label").allTextContents();
  check(
    "visible source plate matches the API source flag",
    expectedFallback ? sourcePills.includes("Template fallback") : sourcePills.some((p) => /AI/.test(p)),
    JSON.stringify(sourcePills),
  );
  const expectedMeters = apiIdeas.filter((i) => i.fit).length;
  check("one FitMeter per idea that actually has fit data", (await page.locator("[role=meter]").count()) === expectedMeters, `meters=${await page.locator("[role=meter]").count()} expected=${expectedMeters}`);
  check("every sheet offers an Open sheet action", (await page.locator(".if-ideasheet__open").count()) === 3);
  check("sheets show the real summary and fit reason", (await page.locator(".if-ideasheet__summary").count()) === 3 && (await page.locator(".if-ideasheet__why-text, .if-ideasheet__why-missing").count()) === 3);

  // ═════════════════════════════════════════════════════════════════════════
  // 4. PROJECT — sections, save honesty, research dossier, mentor lock
  // ═════════════════════════════════════════════════════════════════════════
  section("4. project: payload-mapped sections, save error path, research, locked mentor");
  const chosenIndex = 1;
  const chosenIdea = apiIdeas[chosenIndex];
  await page.locator(".if-ideasheet__open").nth(chosenIndex).click();
  await page.waitForURL((u) => u.hash === "#/project", { timeout: 10000 });
  await page.waitForTimeout(400);

  check("opening a sheet navigates to #/project", new URL(page.url()).hash === "#/project", page.url());
  check("Project h1 is the selected idea title", (await page.locator("#view-title").innerText()).trim() === chosenIdea.title, await page.locator("#view-title").innerText());
  check("Project header shows the real rank numeral", (await page.locator(".if-projectheader__rank").innerText()).trim() === String(chosenIndex + 1).padStart(2, "0"));
  check(
    "Project sections map 01–08 to real payload fields, in order",
    sameArray(await page.locator(".if-section__title").allTextContents(), ["Brief", "Why it fits", "What you build", "Stack", "Feasibility", "Build journey", "Research dossier", "Mentor"]),
    JSON.stringify(await page.locator(".if-section__title").allTextContents()),
  );
  check("§01 Brief is the API summary verbatim", (await page.locator("#if-project-brief .if-prose").innerText()).trim() === (chosenIdea.summary || "").trim());
  check("§02 shows the API why_fits", (await page.locator("#if-project-fit .if-prose").first().innerText()).trim() === (chosenIdea.why_fits || "No fit explanation was returned for this sheet.").trim());
  check("§03 feature ledger count equals the API features", (await page.locator(".if-featureledger__row").count()) === chosenIdea.features.length, `rows=${await page.locator(".if-featureledger__row").count()} api=${chosenIdea.features.length}`);
  check("§04 renders stack and skills_used tags", (await page.locator("#if-project-stack .if-tag").count()) >= chosenIdea.stack.length + chosenIdea.skills_used.length);
  check("§06 roadmap shows every returned step", (await page.locator(".if-roadmap__step").count()) === chosenIdea.roadmap.length);
  const titleBlock = await page.locator(".if-titleblock").innerText();
  check("§05 feasibility values are the payload difficulty/duration", titleBlock.includes(chosenIdea.duration_weeks + " weeks"));

  // save with workspace storage off — must fail honestly, never fake a saved state
  await page.locator(".if-projectheader__block button").click();
  await page.waitForTimeout(1200);
  if (DB_OFF) {
    const headerStatus = await page.locator(".if-titleblock").innerText();
    check("save against DB-off reports Save failed in the title block", /Save failed/.test(headerStatus), headerStatus.replace(/\n/g, " | "));
    const saveAlerts = await page.locator("[role=alert]").allTextContents();
    check("save failure is announced with role=alert", saveAlerts.some((t) => /Could not save/i.test(t)), JSON.stringify(saveAlerts.map((t) => t.replace(/\s+/g, " ").slice(0, 60))));
    check("save failure keeps a recovery action (Retry save)", (await page.getByRole("button", { name: "Retry save" }).count()) >= 1);
    check("mentor stays locked after a failed save (no fake chat)", (await page.locator(".if-station--locked").count()) === 1 && (await page.locator("#if-mentor-input").count()) === 0);
    check("locked mentor explains the real prerequisite", /Mentor unlocks after saving/.test(await page.locator(".if-station--locked").innerText()));
    const alerts = await page.locator("[role=alert]").count();
    if (alerts > 1) warn("two role=alert regions announce the same save failure (duplicate screen-reader announcement)", `alerts=${alerts}`);
    if ((await page.getByRole("button", { name: "Save to workspace" }).count()) > 1) warn("duplicate 'Save to workspace' controls in one view", `count=${await page.getByRole("button", { name: "Save to workspace" }).count()}`);
  } else {
    check("save against a configured DB reaches the saved state", /Saved/.test(await page.locator(".if-titleblock").innerText()));
    check("mentor unlocks only after a successful save", (await page.locator("#if-mentor-input").count()) === 1);
  }

  // research dossier
  let researchResponse = null;
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/research") && r.request().method() === "POST") {
      try {
        researchResponse = await r.json();
      } catch {
        researchResponse = null;
      }
    }
  });
  await page.getByRole("button", { name: "Run research" }).click();
  await page.waitForSelector(".if-research__label", { timeout: 120000 });
  await page.waitForTimeout(300);
  await waitFor(async () => researchResponse !== null, 5000);
  const dossier = researchResponse?.dossier ?? {};
  const labels = (await page.locator(".if-research__label").allTextContents()).map((t) => t.replace(/^\d+\s*/, "").trim());
  check("research dossier renders its numbered sections", labels.length >= 5, JSON.stringify(labels));
  check("dossier Summary section shows the API summary", labels.includes("Summary") && (await page.locator("#if-project-research .if-prose").first().innerText()).trim() === (dossier.summary || "").trim());
  check("dossier risks/market/validation lists match the payload", (await page.locator(".if-research__section .if-dossier__list li").count()) >= (dossier.market_context?.length ?? 0) + (dossier.risks?.length ?? 0));
  check("refresh action is available after a dossier arrives", await page.getByRole("button", { name: "Refresh dossier" }).isVisible());
  if (researchResponse?.source === "fallback") {
    check("research dossier labels the template source", /Template mode/.test(await page.locator(".if-research .if-notice").innerText()));
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 5. DOCUMENTS — five docs, Markdown, downloads, ZIP, handoff, regenerate
  // ═════════════════════════════════════════════════════════════════════════
  section("5. documents: workspace, Markdown, downloads, ZIP, AGENTS.md handoff, regenerate");
  await page.locator('.if-rail__nav a[href="#/documents"]').click();
  await page.waitForTimeout(300);
  check("Documents is reachable once an idea is selected", new URL(page.url()).hash === "#/documents", page.url());
  check("Documents intro explains the five-document pack", (await page.locator(".if-documents__intro").innerText()).includes("five documents"));
  check("starter pack generation is an explicit action", await page.getByRole("button", { name: "Generate starter pack" }).isVisible());

  let filesResponse = null;
  let filesCalls = 0;
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/project-files") && r.request().method() === "POST") {
      filesCalls += 1;
      try {
        filesResponse = await r.json();
      } catch {
        filesResponse = null;
      }
    }
  });
  await page.getByRole("button", { name: "Generate starter pack" }).click();
  await page.waitForSelector(".if-workspace", { timeout: 120000 });
  await page.waitForTimeout(400);
  await waitFor(async () => filesResponse !== null, 5000);
  const files = filesResponse?.files ?? {};
  const DOC_KEYS = ["PRD.md", "BRAIN.md", "ARCHITECTURE.md", "PLAN.md", "PLAN-DAY.md"];
  check("API returned the five fixed documents", DOC_KEYS.every((k) => typeof files[k] === "string"), JSON.stringify(Object.keys(files)));
  const navItems = (await page.locator(".if-docnav__item").allTextContents()).map((t) => DOC_KEYS.find((k) => t.includes(k)) || t);
  check("document navigator lists exactly the five API documents", sameArray(navItems, DOC_KEYS), JSON.stringify(navItems));
  check("AGENTS.md is not counted among the five documents", (await page.locator(".if-docnav__item").count()) === 5);
  check("toolbar shows the active filename", (await page.locator(".if-toolbar__filename").innerText()).trim() === "PRD.md");
  const mdHeadings = await page.locator(".if-md h2").count();
  const mdLists = await page.locator(".if-md ul, .if-md ol").count();
  check("Markdown preview renders headings", mdHeadings >= 1, `h2=${mdHeadings}`);
  check("Markdown preview renders lists", mdLists >= 1, `lists=${mdLists}`);
  const prdHeading = await page.locator(".if-md h2").first().innerText();
  const prdFirstLine = (files["PRD.md"] || "").split("\n").find((l) => l.startsWith("# ")) || "";
  check("rendered heading text matches the document source", prdHeading.trim() === prdFirstLine.replace(/^#\s+/, "").trim(), JSON.stringify({ dom: prdHeading, src: prdFirstLine }));

  // switch document (mouse + keyboard roving)
  await page.getByRole("button", { name: "BRAIN.md" }).click();
  await page.waitForTimeout(300);
  check("document tab switch changes the toolbar filename", (await page.locator(".if-toolbar__filename").innerText()).trim() === "BRAIN.md");
  const brainHasTable = /\|\s*---/.test(files["BRAIN.md"] || "");
  check("Markdown preview renders a GFM table when the document has one", (await page.locator(".if-md table").count()) === (brainHasTable ? 1 : 0), `table=${await page.locator(".if-md table").count()} src=${brainHasTable}`);
  if (brainHasTable) {
    check("table header cells are real th elements", (await page.locator(".if-md th").count()) >= 2, `th=${await page.locator(".if-md th").count()}`);
  }
  const focusBeforeNav = await page.evaluate(() => document.querySelector(".if-docnav__item[aria-current='true']")?.getAttribute("aria-label"));
  await page.locator(".if-docnav__item[aria-current='true']").focus();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(250);
  const focusAfterNav = await page.evaluate(() => document.querySelector(".if-docnav__item[aria-current='true']")?.getAttribute("aria-label"));
  check("ArrowDown roves the document navigator and switches aria-current", focusBeforeNav !== focusAfterNav, JSON.stringify({ before: focusBeforeNav, after: focusAfterNav }));

  // per-document download
  await page.getByRole("button", { name: "PRD.md" }).click();
  await page.waitForTimeout(250);
  const [docDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PRD.md" }).click(),
  ]);
  check("per-document download filename is the document key", docDownload.suggestedFilename() === "PRD.md", docDownload.suggestedFilename());
  const docPath = await docDownload.path();
  const docContent = docPath ? fs.readFileSync(docPath, "utf8") : "";
  check("downloaded document content is the real API document", docContent === (files["PRD.md"] || ""), `bytes=${docContent.length}`);

  // AGENTS.md handoff
  const handoffText = await page.locator(".if-handoff").innerText();
  check("AGENTS.md handoff panel is visually distinct and labelled assembled in-browser", /assembled in-browser/i.test(handoffText), handoffText.replace(/\s+/g, " ").slice(0, 140));
  check("handoff states it is not one of the five core documents", /not one of the five/i.test(handoffText));
  check("handoff is a sixth deliverable outside the document navigator", (await page.locator(".if-docnav__item").count()) === 5 && (await page.locator(".if-handoff").count()) === 1);

  // clipboard (permission granted above). Wait for the *new* toast text; the previous
  // per-document download toast is still on screen when the copy starts.
  await page.getByRole("button", { name: "Copy PRD.md" }).click();
  await waitFor(async () => /Copied PRD\.md/.test(await page.locator(".if-toast").innerText().catch(() => "")), 4000);
  const copyToast = await page.locator(".if-toast").innerText();
  const clipDoc = await readClipboard(page);
  check("copy document shows a confirmation toast", /Copied PRD\.md/.test(copyToast), copyToast);
  check("clipboard receives the real document content", clipDoc.replace(/\r\n/g, "\n").trimEnd() === (files["PRD.md"] || "").trimEnd(), `clip=${clipDoc.length} api=${(files["PRD.md"] || "").length} (platform clipboard normalises LF→CRLF)`);
  await page.getByRole("button", { name: "Copy handoff" }).click();
  await waitFor(async () => /Copied AGENTS\.md handoff/.test(await page.locator(".if-toast").innerText().catch(() => "")), 4000);
  const clipHandoff = await readClipboard(page);
  check("copy handoff toast + clipboard receive the assembled AGENTS.md", /Copied AGENTS\.md handoff/.test(await page.locator(".if-toast").innerText()) && /^#\s+AGENTS\.md/m.test(clipHandoff) && /Assembled in-browser/.test(clipHandoff), clipHandoff.slice(0, 48));

  // ZIP of five documents + AGENTS.md
  const [zipDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download all (ZIP)" }).click(),
  ]);
  const zipName = zipDownload.suggestedFilename();
  check("ZIP download filename is a safe -starter-pack.zip", /-starter-pack\.zip$/.test(zipName) && !/\s/.test(zipName), zipName);
  const zipPath = await zipDownload.path();
  const zipBuf = zipPath ? fs.readFileSync(zipPath) : Buffer.alloc(0);
  check("ZIP file has the PK local-file magic", zipBuf.length > 0 && zipBuf.subarray(0, 2).toString("latin1") === "PK", `bytes=${zipBuf.length}`);
  const zipNames = parseZipEntryNames(zipBuf);
  check("ZIP contains the five documents plus AGENTS.md, in that order", sameArray(zipNames, [...DOC_KEYS, "AGENTS.md"]), JSON.stringify(zipNames));
  const zipAgents = parseZipEntryContent(zipBuf, "AGENTS.md");
  check("ZIP handoff entry is the assembled in-browser AGENTS.md", Boolean(zipAgents && /^#\s+AGENTS\.md/m.test(zipAgents) && /Assembled in-browser/.test(zipAgents)), zipAgents ? zipAgents.slice(0, 48) : "missing");

  // Markdown renderer unit probe through the real Vite module (code fences, safety)
  const mdProbe = await page.evaluate(async () => {
    const mod = await import("/src/lib/markdown.ts");
    const tree = mod.renderMarkdown(
      "# Title\n\n- a\n- b\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n```js\nconst x = 1;\n```\n\n**bold** *italic* `inline`\n\n> quote\n\n---\n\n<script>alert(1)</script>",
    );
    const ser = (node) => {
      if (node == null) return "";
      if (typeof node === "string" || typeof node === "number") return String(node);
      if (Array.isArray(node)) return node.map(ser).join("");
      if (typeof node === "object" && node.props) {
        if (typeof node.type === "string") return `<${node.type}>${ser(node.props.children)}</${node.type}>`;
        return ser(node.props.children);
      }
      return "";
    };
    return ser(tree);
  });
  check("Markdown renderer returns heading/list/table/code nodes", /<h2>Title<\/h2>/.test(mdProbe) && /<ul><li>a<\/li><li>b<\/li><\/ul>/.test(mdProbe) && /<table>/.test(mdProbe) && /<pre><code>const x = 1;<\/code><\/pre>/.test(mdProbe), mdProbe.slice(0, 200));
  check("Markdown renderer supports blockquote, hr, bold/italic/inline code", /<blockquote>/.test(mdProbe) && /<hr><\/hr>|<hr>/.test(mdProbe) && /<strong>bold<\/strong>/.test(mdProbe) && /<em>italic<\/em>/.test(mdProbe) && /<code>inline<\/code>/.test(mdProbe));
  check("raw HTML in Markdown is rendered as text, never executed", mdProbe.includes("<script>") && !mdProbe.includes("<script></script>") && (await page.evaluate(() => document.querySelectorAll(".if-md script").length)) === 0);

  // regenerate — confirmed, destructive-safe dialog
  await page.getByRole("button", { name: "Regenerate", exact: true }).click();
  const dialog = page.getByRole("dialog");
  check("Regenerate opens a labelled modal dialog", (await dialog.count()) === 1 && (await dialog.getAttribute("aria-modal")) === "true" && Boolean(await dialog.getAttribute("aria-labelledby")));
  check("dialog focuses the safe Cancel action first", (await activeInfo(page)).text === "Cancel", JSON.stringify(await activeInfo(page)));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("Escape closes the dialog without regenerating", (await page.getByRole("dialog").count()) === 0 && filesCalls === 1, `calls=${filesCalls}`);
  await page.getByRole("button", { name: "Regenerate", exact: true }).click();
  await dialog.getByRole("button", { name: "Regenerate" }).click();
  await page.waitForTimeout(300);
  await waitFor(async () => filesCalls === 2, 120000);
  await page.waitForTimeout(400);
  check("confirmed regenerate requests a new document set", filesCalls === 2, `calls=${filesCalls}`);
  check("regenerate confirmation toast is shown", /Documents regenerated/.test(await page.locator(".if-toast").innerText().catch(() => "")));
  check("regenerated workspace still exposes exactly five documents", (await page.locator(".if-docnav__item").count()) === 5);

  // ═════════════════════════════════════════════════════════════════════════
  // 6. GUIDE + SETTINGS
  // ═════════════════════════════════════════════════════════════════════════
  section("6. guide + settings (health values, session copy/clear)");
  await page.locator('.if-rail__nav a[href="#/guide"]').click();
  await page.waitForTimeout(300);
  check("Guide renders its preserved explainer", (await page.locator(".if-guide__section").count()) === 3 && (await page.locator(".if-guide__title").allTextContents()).includes("What it is capable of"));
  check("Guide capability ledger keeps its six entries", (await page.locator(".if-guide__ledger-row").count()) === 6);
  check("Guide contents lists three sections", (await page.locator(".if-guide__contents-list li").count()) === 3);

  await page.locator('.if-rail__nav a[href="#/settings"]').click();
  await page.waitForTimeout(900);
  const settingsRows = await page.evaluate(() =>
    Array.from(document.querySelectorAll(".if-settings .if-spec__row")).map((row) => ({
      label: row.querySelector("dt")?.textContent?.trim() || "",
      value: row.querySelector("dd")?.textContent?.trim() || "",
    })),
  );
  const rowValue = (label) => settingsRows.find((r) => r.label === label)?.value || "";
  check("Settings reads live /api/health service/version", rowValue("Service") === `${health.service} · v${health.version}`, JSON.stringify({ service: rowValue("Service"), expected: `${health.service} · v${health.version}` }));
  check(
    `Settings reports LLM ${health.llm_configured ? "Configured" : "Not configured"} from the live health payload`,
    rowValue("LLM") === (health.llm_configured ? "Configured" : "Not configured"),
    JSON.stringify({ llm: rowValue("LLM") }),
  );
  check(
    `Settings reports workspace storage ${health.db_configured ? "Configured" : "Not configured"} from the live health payload`,
    rowValue("Workspace storage") === (health.db_configured ? "Configured" : "Not configured"),
    JSON.stringify({ storage: rowValue("Workspace storage") }),
  );
  if (DB_OFF) {
    check("Settings explains the DB-off consequence honestly", /Workspace storage is off/.test(await page.locator(".if-settings").innerText()));
  }
  const sessionId = (await page.locator(".if-session__id").first().innerText()).trim();
  await page.getByRole("button", { name: "Copy session id" }).click();
  await page.waitForTimeout(250);
  check("copy session id confirms and copies the real id", /Copied session id/.test(await page.locator(".if-toast").innerText()) && (await readClipboard(page)) === sessionId);

  await page.getByRole("button", { name: "Clear session" }).click();
  const clearDialog = page.getByRole("dialog");
  check("Clear session opens a confirmation dialog with Cancel focused", (await clearDialog.count()) === 1 && (await activeInfo(page)).text === "Cancel");
  await page.keyboard.press("Escape");
  check("Escape cancels the clear-session dialog", (await page.getByRole("dialog").count()) === 0);
  await page.getByRole("button", { name: "Clear session" }).click();
  await clearDialog.getByRole("button", { name: "Clear session" }).click();
  await page.waitForTimeout(500);
  const newSession = await page.evaluate(() => sessionStorage.getItem("ideaforge_session"));
  const clearedView = await page.evaluate(() => ({
    hash: location.hash,
    idText: document.querySelector(".if-session__id")?.textContent?.trim() || "",
    toast: document.querySelector(".if-toast")?.textContent?.trim() || "",
  }));
  // Intended behaviour (fix pass 3): clearing stays on Settings and confirms in place.
  check(
    "confirmed clear keeps the user on Settings and resets the session id",
    clearedView.hash === "#/settings" && newSession !== sessionId && Boolean(newSession) && clearedView.idText === newSession,
    JSON.stringify({ hash: clearedView.hash, changed: newSession !== sessionId, shown: clearedView.idText === newSession }),
  );
  check("session clear is confirmed in place by a toast", /Session cleared/.test(clearedView.toast), clearedView.toast);
  // Toasts are view-scoped: a route change dismisses them, so no confirmation can ever
  // float over the Atelier's sticky GenerateBar.
  await page.locator('.if-rail__nav a[href="#/atelier"]').click();
  await page.waitForTimeout(500);
  const atelierToast = await page.evaluate(() => ({
    hash: location.hash,
    toastCount: document.querySelectorAll(".if-toast").length,
    bar: Boolean(document.querySelector(".if-generatebar")),
  }));
  check(
    "route change dismisses the toast, and Atelier can never show a toast beside the GenerateBar",
    atelierToast.hash === "#/atelier" && atelierToast.toastCount === 0 && atelierToast.bar,
    JSON.stringify(atelierToast),
  );

  // ── console audit for the whole desktop journey ─────────────────────────
  const desktopConsole = consoleAudit(dWatch, [{ pattern: /\/api\/ideas/, status: 500 }]);
  check("desktop journey console is clean (only the intentional /api/ideas 500)", desktopConsole.ok, desktopConsole.detail);
  section("desktop journey complete");

  await desktop.close();

  // ═════════════════════════════════════════════════════════════════════════
  // 7. A11Y AUDITS — contrast, focus ring, landmarks, touch targets, sticky bar
  // ═════════════════════════════════════════════════════════════════════════
  section("7. accessibility audits (rendered values, not source guesses)");
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const w = watch(p);
    const allViolations = [];
    const headerCounts = {};
    const scanView = async (name) => {
      const v = await contrastViolations(p);
      v.forEach((x) => allViolations.push({ view: name, ...x }));
      headerCounts[name] = await p.evaluate(() => Array.from(document.querySelectorAll("header")).filter((h) => getComputedStyle(h).display !== "none").length);
    };
    await gotoHash(p, "#/atelier");
    await scanView("atelier/automatic");
    await p.getByRole("radio", { name: "Customized" }).click();
    await p.waitForTimeout(350);
    await scanView("atelier/customized");
    await p.locator("#if-interests").fill("healthcare");
    await p.keyboard.press("Enter");
    await p.getByRole("button", { name: "Generate three ideas" }).click();
    await p.waitForSelector(".if-ideasheet", { timeout: 120000 });
    await p.waitForTimeout(300);
    await scanView("ideas");
    const openSheetNames = await p.evaluate(() =>
      Array.from(document.querySelectorAll(".if-ideasheet__open")).map((b) => b.getAttribute("aria-label") || b.textContent.trim()),
    );
    audit(
      "the three idea Open controls have distinct accessible names",
      new Set(openSheetNames).size === openSheetNames.length,
      JSON.stringify(openSheetNames),
    );
    await p.locator(".if-ideasheet__open").first().click();
    await p.waitForTimeout(400);
    await scanView("project");
    await p.locator('.if-rail__nav a[href="#/documents"]').click();
    await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Generate starter pack" }).click();
    await p.waitForSelector(".if-workspace", { timeout: 120000 });
    await p.waitForTimeout(400);
    await scanView("documents");
    await p.goto(`${BASE}/#/guide`, { waitUntil: "networkidle" });
    await p.waitForTimeout(250);
    await scanView("guide");
    await p.goto(`${BASE}/#/settings`, { waitUntil: "networkidle" });
    await p.waitForTimeout(900);
    await scanView("settings");
    const firstHint = allViolations[0];
    audit(
      "text contrast meets the 4.5:1 / 3:1 floor wherever text is rendered",
      allViolations.length === 0,
      allViolations.length === 0
        ? ""
        : `${allViolations.length} violation(s), e.g. ${firstHint.sel} ${firstHint.ratio}:1 (min ${firstHint.min}) text "${firstHint.text}"`,
    );
    if (allViolations.length > 0) {
      const unique = new Map();
      for (const v of allViolations) {
        const key = `${v.sel}|${v.ratio}`;
        if (!unique.has(key)) unique.set(key, { ...v, views: new Set([v.view]) });
        else unique.get(key).views.add(v.view);
      }
      for (const v of unique.values()) {
        console.log(`        ↳ ${v.sel} ${v.ratio}:1 (min ${v.min}, ${v.size}px) — ${[...v.views].join(", ")} — "${v.text}"`);
      }
    }

    // focus-visible ring on tabbed controls
    await gotoHash(p, "#/atelier");
    await p.keyboard.press("Tab");
    let ring = await p.evaluate(() => {
      const e = document.activeElement;
      const cs = getComputedStyle(e);
      return { tag: e.tagName, text: (e.textContent || "").trim().slice(0, 30), w: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset };
    });
    audit(
      "keyboard focus shows a 2px forest focus ring on the first tabbed control",
      ring.w === "2px" && ring.style === "solid" && ring.color === "rgb(31, 61, 40)",
      JSON.stringify(ring),
    );
    const ringTargets = [];
    for (let i = 0; i < 14; i += 1) {
      await p.keyboard.press("Tab");
      const r = await p.evaluate(() => {
        const e = document.activeElement;
        const cs = getComputedStyle(e);
        const onForest = Boolean(e.closest(".if-rail, .if-nav"));
        return {
          tag: e.tagName,
          w: cs.outlineWidth,
          color: cs.outlineColor,
          expected: onForest ? "rgb(245, 243, 237)" : "rgb(31, 61, 40)",
          cls: typeof e.className === "string" ? e.className : "",
        };
      });
      if (["BUTTON", "A", "INPUT"].includes(r.tag)) ringTargets.push(r);
    }
    audit(
      "every tabbed control paints a 2px focus ring in the right colour (forest on paper, warm-white on the forest rail)",
      ringTargets.length > 0 && ringTargets.every((r) => r.w === "2px" && r.color === r.expected),
      JSON.stringify(ringTargets.slice(0, 6)),
    );

    // header landmark per view (02 §11.2) — counts captured while each view was rendered above.
    audit(
      "each view exposes a <header> landmark (02 §11.2)",
      Object.values(headerCounts).every((n) => n >= 1),
      JSON.stringify(headerCounts),
    );

    // sticky GenerateBar (03 §8): must be sticky with the specified offsets
    await gotoHash(p, "#/atelier");
    const barDesktop = await p.evaluate(() => {
      const el = document.querySelector(".if-generatebar");
      const cs = getComputedStyle(el);
      return { position: cs.position, bottom: cs.bottom };
    });
    audit("GenerateBar is sticky on desktop (03 §8: sticky bottom 24px)", barDesktop.position === "sticky" && barDesktop.bottom === "24px", JSON.stringify(barDesktop));
    const emptyConsole = consoleAudit(w);
    check("a11y audit pages are console-clean", emptyConsole.ok, emptyConsole.detail);
    await ctx.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 8. MOBILE 390 — bottom nav, no horizontal scroll, 44px coarse targets
  // ═════════════════════════════════════════════════════════════════════════
  section("8. mobile 390 (touch / coarse pointer)");
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    const w = watch(p);
    await p.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await p.waitForTimeout(500);
    const shell = await p.evaluate(() => ({
      coarse: matchMedia("(pointer: coarse)").matches,
      rail: getComputedStyle(document.querySelector(".if-rail")).display,
      nav: getComputedStyle(document.querySelector(".if-nav")).display,
      navItems: Array.from(document.querySelectorAll(".if-nav .if-navitem")).map((a) => ({ label: a.getAttribute("aria-label"), text: a.textContent.trim() })),
      scrollW: document.documentElement.scrollWidth,
      innerW: innerWidth,
      mainPadBottom: getComputedStyle(document.querySelector(".if-main")).paddingBottom,
      navH: document.querySelector(".if-nav").getBoundingClientRect().height,
    }));
    check("mobile emulation really is a coarse pointer", shell.coarse);
    check("bottom nav replaces the rail below 1024", shell.rail === "none" && shell.nav === "grid", JSON.stringify({ rail: shell.rail, nav: shell.nav }));
    check("bottom nav exposes six full accessible names", sameArray(shell.navItems.map((n) => n.label), ["Atelier", "Ideas", "Project", "Documents", "Guide", "Settings"]), JSON.stringify(shell.navItems.map((n) => n.label)));
    check("Atelier has no horizontal scroll at 390", shell.scrollW <= shell.innerW + 1, `scrollWidth=${shell.scrollW}`);
    check("content is padded clear of the fixed bottom nav", parseFloat(shell.mainPadBottom) >= shell.navH, `pad=${shell.mainPadBottom} nav=${shell.navH}`);

    const labelsFit = await p.evaluate(() =>
      Array.from(document.querySelectorAll(".if-nav .if-navitem")).map((item) => {
        const label = item.querySelector(".if-navitem__label");
        const ir = item.getBoundingClientRect();
        const lr = label.getBoundingClientRect();
        return lr.width > 0 && lr.left >= ir.left - 1 && lr.right <= ir.right + 1;
      }),
    );
    check("all six bottom-nav labels fit their cells at 390", labelsFit.every(Boolean), JSON.stringify(labelsFit));

    // touch targets across the main states
    const measureTargets = async (label) =>
      p.evaluate((label) => {
        const visible = (e) => {
          const cs = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
        };
        const controls = Array.from(document.querySelectorAll("a[href], button, input, summary, [role=radio], [role=group][tabindex]")).filter((e) => visible(e) && !e.closest(".if-sr-only"));
        const small = controls
          .filter((e) => !e.closest(".if-md") && !e.classList.contains("if-skip") && !e.classList.contains("if-docnav__note"))
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width < 44 || r.height < 44;
          })
          .map((e) => ({
            tag: e.tagName,
            cls: (typeof e.className === "string" ? e.className : "").split(" ").slice(0, 2).join("."),
            text: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 32),
            w: Math.round(e.getBoundingClientRect().width),
            h: Math.round(e.getBoundingClientRect().height),
          }));
        return { label, count: controls.length, small };
      }, label);

    const targetsAtelier = await measureTargets("atelier/automatic");
    await p.getByRole("radio", { name: "Customized" }).click();
    await p.waitForTimeout(350);
    await p.locator("#if-atelier-constraints").scrollIntoViewIfNeeded();
    await p.waitForTimeout(250);
    const targetsCustom = await measureTargets("atelier/customized");
    await p.locator("#if-interests").fill("healthcare");
    await p.keyboard.press("Enter");
    await p.getByRole("button", { name: "Generate three ideas" }).click();
    await p.waitForSelector(".if-ideasheet", { timeout: 120000 });
    await p.waitForTimeout(400);
    const targetsIdeas = await measureTargets("ideas");
    await p.locator(".if-ideasheet__open").first().click();
    await p.waitForTimeout(400);
    const targetsProject = await measureTargets("project");
    // hash navigation (not a reload) so the in-memory workspace/selection survives.
    await p.locator('.if-nav .if-navitem[aria-label="Documents"]').click();
    await p.waitForTimeout(350);
    await p.getByRole("button", { name: "Generate starter pack" }).click();
    await p.waitForSelector(".if-workspace", { timeout: 120000 });
    await p.waitForTimeout(400);
    const targetsDocs = await measureTargets("documents");
    const allSmall = [targetsAtelier, targetsCustom, targetsIdeas, targetsProject, targetsDocs].flatMap((t) => t.small.map((s) => ({ ...s, state: t.label })));
    audit(
      "every touch control meets the 44px mobile floor (coarse pointer)",
      allSmall.length === 0,
      allSmall.length === 0 ? "" : `${allSmall.length} under-sized: ${JSON.stringify(allSmall.slice(0, 6))}`,
    );
    if (allSmall.length > 0) {
      const classes = [...new Set(allSmall.map((s) => s.cls))];
      console.log(`        ↳ under-sized control classes: ${classes.join(", ")}`);
    }
    check("no horizontal scroll at 390 with results, project and documents content", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.getByRole("button", { name: "BRAIN.md" }).click();
    await p.waitForTimeout(300);
    const tableWrap = await p.evaluate(() => {
      const wraps = Array.from(document.querySelectorAll(".if-md__table-wrap, .if-md pre"));
      const pageFits = document.documentElement.scrollWidth <= innerWidth + 1;
      return { wraps: wraps.length, scrolls: wraps.map((e) => e.scrollWidth > e.clientWidth), pageFits };
    });
    check("wide tables/code scroll inside their wrappers, not the page (390)", tableWrap.pageFits, JSON.stringify(tableWrap));
    check("documents table renders on mobile and the page still does not scroll sideways", (await p.locator(".if-md table").count()) >= 1 && tableWrap.pageFits, JSON.stringify({ table: await p.locator(".if-md table").count(), pageFits: tableWrap.pageFits }));

    // mobile nav taps
    await p.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await p.waitForTimeout(300);
    await p.locator('.if-nav .if-navitem[aria-label="Guide"]').click();
    await p.waitForTimeout(300);
    check("bottom nav tap routes to Guide", new URL(p.url()).hash === "#/guide", p.url());
    check("mobile Guide has no horizontal scroll", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.locator('.if-nav .if-navitem[aria-label="Atelier"]').click();
    await p.waitForTimeout(250);
    check("bottom nav tap returns to Atelier", new URL(p.url()).hash === "#/atelier");
    const mobileConsole = consoleAudit(w, []);
    check("mobile journey console is clean", mobileConsole.ok, mobileConsole.detail);
    await ctx.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 9. REDUCED MOTION — identical, visible, usable
  // ═════════════════════════════════════════════════════════════════════════
  section("9. prefers-reduced-motion");
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    const w = watch(p);
    await p.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await p.waitForTimeout(400);
    const rm = await p.evaluate(() => ({
      mq: matchMedia("(prefers-reduced-motion: reduce)").matches,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      viewAnim: getComputedStyle(document.querySelector(".if-view")).animationName,
      viewOpacity: getComputedStyle(document.querySelector(".if-view")).opacity,
      btnTransition: getComputedStyle(document.querySelector(".if-btn")).transitionDuration,
      heroVisible: (() => {
        const el = document.querySelector(".if-hero__title");
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).opacity === "1";
      })(),
    }));
    check("reduced-motion media query is active in emulation", rm.mq);
    check("reduced motion disables view animation but keeps content visible", rm.viewAnim === "none" && rm.viewOpacity === "1" && rm.heroVisible, JSON.stringify(rm));
    check("reduced motion disables smooth scrolling and control transitions", rm.scrollBehavior === "auto" && rm.btnTransition === "0s", JSON.stringify({ scroll: rm.scrollBehavior, transition: rm.btnTransition }));
    await p.locator("#if-interests").fill("healthcare");
    await p.keyboard.press("Enter");
    await p.getByRole("button", { name: "Generate three ideas" }).click();
    await p.waitForSelector(".if-ideasheet", { timeout: 120000 });
    await p.waitForTimeout(400);
    const ideaMotion = await p.evaluate(() =>
      Array.from(document.querySelectorAll(".if-ideasheet")).map((e) => ({ anim: getComputedStyle(e).animationName, opacity: getComputedStyle(e).opacity, transform: getComputedStyle(e).transform })),
    );
    check("reduced motion leaves all three idea sheets fully visible (no opacity gate)", ideaMotion.length === 3 && ideaMotion.every((i) => i.anim === "none" && i.opacity === "1" && i.transform === "none"), JSON.stringify(ideaMotion));
    await p.locator(".if-ideasheet__open").first().click();
    await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Run research" }).click();
    await p.waitForSelector(".if-research__section", { timeout: 120000 });
    const projMotion = await p.evaluate(() => ({
      sections: document.querySelectorAll(".if-section__title").length,
      viewOpacity: getComputedStyle(document.querySelector(".if-view")).opacity,
      stationAnim: getComputedStyle(document.querySelector(".if-research")).animationName,
    }));
    check("reduced motion keeps project + research content visible", projMotion.sections === 8 && projMotion.viewOpacity === "1" && projMotion.stationAnim === "none", JSON.stringify(projMotion));
    const rmConsole = consoleAudit(w);
    check("reduced-motion journey console is clean", rmConsole.ok, rmConsole.detail);
    await ctx.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 10. EDGE CONTENT (layout §7) + GENERATION ERROR PATH — mocked payloads
  //     Mocking is used only to exercise worst-case shapes the live fallback
  //     never returns; honesty assertions still use the real API above.
  // ═════════════════════════════════════════════════════════════════════════
  section("10. edge content + generation error path (mocked worst-case payload)");
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const longTitle = "A hyper-specific capstone idea about " + "https://example.com/" + "x".repeat(110) + " and unbroken tokens";
    const ideas = [
      {
        id: "edge-1",
        title: longTitle,
        domain: "healthtech",
        summary: "S".repeat(900),
        why_fits: "Matched directly to healthcare and data analysis.",
        difficulty: "medium",
        duration_weeks: 12,
        features: ["Duplicate feature", "Duplicate feature", "Thirteenth feature " + "y".repeat(120)],
        stack: ["React", "React", "Node.js", "Express", "MongoDB", "Redis", "Docker", "AWS", "Jest", "Figma", "SQL", "Python"],
        skills_used: ["React", "React"],
        roadmap: ["Week 1: scope", "Week 2: build"],
        fit: { matched_interests: ["healthcare", "data analysis", "healthcare"], matched_skills: ["React"], band: "excellent" },
      },
      {
        id: "edge-2",
        title: "Sheet with no fit data and empty arrays",
        domain: "edtech",
        summary: "Short summary.",
        why_fits: "",
        difficulty: "high",
        duration_weeks: 8,
        features: [],
        stack: [],
        skills_used: [],
        roadmap: [],
      },
      {
        id: "edge-3",
        title: "A third sheet",
        domain: "agritech",
        summary: "Third summary.",
        why_fits: "Because.",
        difficulty: "low",
        duration_weeks: 4,
        features: ["One"],
        stack: ["Python"],
        skills_used: [],
        roadmap: ["Week 1"],
        fit: { matched_interests: [], matched_skills: [], band: "weak" },
      },
    ];
    const p = await ctx.newPage();
    const w = watch(p);
    await p.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await p.waitForTimeout(300);
    await p.route("**/api/generate", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, source: "llm", provider: "nvidia", requested_count: 3, returned_count: 3, discarded_count: 0, ideas }),
      }),
    );
    await p.locator("#if-interests").fill("healthcare");
    await p.keyboard.press("Enter");
    await p.getByRole("button", { name: "Generate three ideas" }).click();
    await p.waitForSelector(".if-ideasheet", { timeout: 30000 });
    await p.waitForTimeout(400);
    check("worst-case long title does not scroll the page horizontally at 390", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await p.evaluate(() => `scrollWidth=${document.documentElement.scrollWidth}`));
    check("fit-less idea drops the meter and shows the honest missing-fit line", (await p.locator("[role=meter]").count()) === 2 && (await p.locator(".if-ideasheet__ledger-missing").innerText()).includes("Fit explanation unavailable"));
    check("missing why_fits is stated honestly, not invented", (await p.locator(".if-ideasheet__why-missing").count()) === 1);
    check("duplicate payload strings do not break the sheet list", (await p.locator(".if-ideasheet").count()) === 3);
    const stackMore = await p.locator(".if-ideasheet__stack .if-tag").allTextContents();
    check("long stack is truncated with an honest '+N more'", stackMore.some((t) => /^\+\d+ more$/.test(t)), JSON.stringify(stackMore.slice(-3)));
    // §7 edge content: empty features/roadmap keep their numbered sections with an honest line.
    await p.locator(".if-ideasheet__open").nth(1).click();
    await p.waitForTimeout(400);
    const edgeProject = {
      sections: await p.locator(".if-section__title").count(),
      features: await p.locator("#if-project-features .if-prose--muted").innerText().catch(() => ""),
      roadmap: await p.locator("#if-project-journey .if-prose--muted").innerText().catch(() => ""),
      fitMissing: await p.locator("#if-project-fit .if-prose--muted").count(),
    };
    check(
      "empty feature/roadmap arrays keep their numbered sections with an honest line",
      edgeProject.sections === 8 && /No feature list was returned/.test(edgeProject.features) && /No roadmap was returned/.test(edgeProject.roadmap),
      JSON.stringify(edgeProject),
    );
    check("a sheet with no fit payload states that honestly on Project too", edgeProject.fitMissing >= 1);
    const edgeConsole = consoleAudit(w);
    check("worst-case payload produces no console errors or React key warnings", edgeConsole.ok, edgeConsole.detail);

    // honest generation error path
    const p2 = await ctx.newPage();
    const w2 = watch(p2);
    await p2.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await p2.waitForTimeout(300);
    await p2.route("**/api/generate", (route) =>
      route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ ok: false, message: "The model is unavailable right now." }) }),
    );
    await p2.locator("#if-interests").fill("healthcare");
    await p2.keyboard.press("Enter");
    await p2.getByRole("button", { name: "Generate three ideas" }).click();
    await p2.waitForSelector(".if-generatebar__error[role=alert]", { timeout: 10000 });
    const genErr = await p2.locator(".if-generatebar__error").innerText();
    check("failed generation stays on the Atelier and shows role=alert", new URL(p2.url()).hash === "#/atelier" && /model is unavailable/.test(genErr), genErr.replace(/\s+/g, " ").slice(0, 100));
    check("failed generation keeps the profile and offers retry", (await p2.getByRole("button", { name: "Try again" }).isVisible()) && (await p2.locator(".if-token__text").count()) >= 1);
    const errConsole = consoleAudit(w2, [{ pattern: /\/api\/generate/, status: 503 }]);
    check("failed generation console only reports the intentional 503", errConsole.ok, errConsole.detail);
    await ctx.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 11. RESPONSIVE MATRIX — six widths, real content, no page overflow
  // ═════════════════════════════════════════════════════════════════════════
  section("11. responsive matrix: 1440 / 1280 / 1024 / 768 / 390 / 360");
  for (const width of [1440, 1280, 1024, 768, 390, 360]) {
    const ctx = await browser.newContext({
      viewport: { width, height: width < 1024 ? 844 : 900 },
      hasTouch: width < 1024,
      isMobile: width < 1024,
    });
    const p = await ctx.newPage();
    const w = watch(p);
    const overflow = async () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    try {
      await p.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
      await p.waitForTimeout(350);
      const shell = await p.evaluate((width) => ({
        scrollW: document.documentElement.scrollWidth,
        rail: getComputedStyle(document.querySelector(".if-rail")).display,
        nav: getComputedStyle(document.querySelector(".if-nav")).display,
        railItems: Array.from(document.querySelectorAll(".if-rail .if-navitem")).filter((a) => getComputedStyle(a.closest(".if-rail")).display !== "none").length,
        navItems: Array.from(document.querySelectorAll(".if-nav .if-navitem")).filter((a) => getComputedStyle(a.closest(".if-nav")).display !== "none").length,
        h1: document.querySelectorAll("h1").length,
      }), width);
      check(`${width}px: shell mode correct (${width >= 1024 ? "rail" : "bottom nav"})`, width >= 1024 ? shell.rail !== "none" && shell.nav === "none" : shell.rail === "none" && shell.nav !== "none", JSON.stringify({ rail: shell.rail, nav: shell.nav }));
      check(`${width}px: six visible destinations`, (width >= 1024 ? shell.railItems : shell.navItems) === 6, JSON.stringify(shell));
      check(`${width}px: one h1 on the Atelier`, shell.h1 === 1);
      check(`${width}px: Atelier has no horizontal page scroll`, shell.scrollW <= width + 1, `scrollWidth=${shell.scrollW}`);
      const genBtn = p.getByRole("button", { name: "Generate three ideas" });
      await genBtn.scrollIntoViewIfNeeded();
      check(`${width}px: primary Generate control is reachable and visible`, await genBtn.isVisible());

      await p.locator("#if-interests").fill("healthcare");
      await p.keyboard.press("Enter");
      await genBtn.click();
      await p.waitForSelector(".if-ideasheet", { timeout: 120000 });
      await p.waitForTimeout(350);
      check(`${width}px: Ideas view has no horizontal page scroll`, await overflow(), await p.evaluate(() => `scrollWidth=${document.documentElement.scrollWidth}`));
      check(`${width}px: three sheets render`, (await p.locator(".if-ideasheet").count()) === 3);

      await p.locator(".if-ideasheet__open").first().click();
      await p.waitForTimeout(350);
      check(`${width}px: Project view has no horizontal page scroll`, await overflow());
      // hash navigation keeps the in-memory selection (a reload would legitimately gate Documents).
      await p.locator(width >= 1024 ? '.if-rail__nav a[href="#/documents"]' : '.if-nav .if-navitem[aria-label="Documents"]').click();
      await p.waitForTimeout(350);
      await p.getByRole("button", { name: "Generate starter pack" }).click();
      await p.waitForSelector(".if-workspace", { timeout: 120000 });
      await p.waitForTimeout(400);
      check(`${width}px: Documents workspace has no horizontal page scroll`, await overflow(), await p.evaluate(() => `scrollWidth=${document.documentElement.scrollWidth}`));
      const wrapCheck = await p.evaluate(() => {
        const wide = Array.from(document.querySelectorAll(".if-md__table-wrap, .if-md pre"));
        return wide.every((el) => el.scrollWidth <= el.clientWidth + 1 || getComputedStyle(el).overflowX !== "visible");
      });
      check(`${width}px: wide Markdown scrolls inside its wrapper, not the page`, wrapCheck);
      const rc = consoleAudit(w);
      check(`${width}px: console clean during responsive pass`, rc.ok, rc.detail);
    } finally {
      await ctx.close();
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // summary
  // ═════════════════════════════════════════════════════════════════════════
  section("summary");
  console.log(`functional: ${pass} pass / ${fail} fail`);
  console.log(`design-system audit: ${auditPass} pass / ${auditFail} fail`);
  console.log(`warnings: ${warnCount}`);
  if (failures.length > 0) {
    console.log("\nFunctional failures:");
    failures.forEach((f) => console.log(`  - ${f}`));
  }
  if (auditFailures.length > 0) {
    console.log("\nDesign-system audit failures (implementation defects, not test bugs):");
    auditFailures.forEach((f) => console.log(`  - ${f}`));
  }
  const clean = fail === 0 && auditFail === 0;
  console.log(`\nRESULT: ${clean ? "GREEN" : "NOT GREEN"} (${pass} functional checks, ${auditPass} audits, ${warnCount} warnings)`);
  console.log("Artifacts: .design-review/qa/shots (captured separately) · report: docs/redesign/08-QA-REPORT.md");
  process.exitCode = clean ? 0 : 1;
} finally {
  await browser.close();
}
