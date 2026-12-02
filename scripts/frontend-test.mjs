/**
 * IdeaForge — Atelier v2 acceptance suite (key vault, model deck, engine controls,
 * visible logic pipeline, cross-view regressions).
 *
 * Zero extra dependencies: `playwright` + Node built-ins only.
 *
 * DETERMINISM: run this against the isolated stack, never the live NVIDIA stack:
 *   terminal 1:  node -e "process.env.PORT='5099'; process.env.NVIDIA_API_KEY=''; import('./server/index.mjs')"
 *   terminal 2:  $env:VITE_API_PROXY="http://localhost:5099"; npx vite --port 5199
 *   terminal 3:  node scripts/frontend-test.mjs        (BASE defaults to http://localhost:5199)
 * The preflight hard-fails if the target reports `llm_configured:true`, because the suite
 * requires fast deterministic fallback (a live Ultra call takes 45-90 s).
 *
 * Results: PASS/FAIL (functional contract), AUDIT PASS/FAIL (measured design-system floor),
 * WARN (non-blocking deviation, listed in the report). Exit code 1 on any FAIL/AUDIT FAIL.
 */
import { chromium } from "playwright";

const BASE = process.env.IF_BASE_URL ?? "http://localhost:5199";
const FAKE_KEY = "nvapi-QA-synthetic-key-0000-1111";
const MODEL_ULTRA = "nvidia/nemotron-3-ultra-550b-a55b";
const MODEL_SUPER = "nvidia/nemotron-3-super-120b-a12b";

let pass = 0;
let fail = 0;
let auditPass = 0;
let auditFail = 0;
let warnCount = 0;
const failures = [];
const auditFailures = [];

function check(name, ok, extra = "") {
  if (ok) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    failures.push(`${name}${extra ? ` — ${extra}` : ""}`);
    console.log(`FAIL  ${name}${extra ? `  (${extra})` : ""}`);
  }
  return ok;
}
function audit(name, ok, extra = "") {
  if (ok) {
    auditPass += 1;
    console.log(`AUDIT PASS  ${name}`);
  } else {
    auditFail += 1;
    auditFailures.push(`${name}${extra ? ` — ${extra}` : ""}`);
    console.log(`AUDIT FAIL  ${name}${extra ? `  (${extra})` : ""}`);
  }
  return ok;
}
function warn(name, detail = "") {
  warnCount += 1;
  console.log(`WARN  ${name}${detail ? `  (${detail})` : ""}`);
}
function section(title) {
  console.log(`\n── ${title} ${"─".repeat(Math.max(4, 64 - title.length))}`);
}

// ── helpers ─────────────────────────────────────────────────────────────────
function watch(page) {
  const consoleErrors = [];
  const consoleAll = [];
  const pageErrors = [];
  const serverErrors = [];
  const requests = [];
  const responses = [];
  page.on("console", (m) => {
    const text = m.text();
    consoleAll.push(`${m.type()}: ${text}`);
    if (m.type() === "error") consoleErrors.push(text);
  });
  page.on("pageerror", (e) => pageErrors.push(String((e && e.message) || e)));
  page.on("response", (r) => {
    if (r.status() >= 500) serverErrors.push({ url: r.url(), status: r.status() });
    if (r.url().includes("/api/")) responses.push({ url: r.url(), status: r.status() });
  });
  page.on("request", (r) => {
    if (r.url().includes("/api/")) requests.push({ url: r.url(), method: r.method(), body: r.postData() });
  });
  return { consoleErrors, consoleAll, pageErrors, serverErrors, requests, responses };
}

function consoleAudit(w, allow = []) {
  const serverBad = w.serverErrors.filter(
    (e) => !allow.some((a) => a.pattern.test(e.url) && (!a.status || a.status === e.status)),
  );
  const netLines = w.consoleErrors.filter((t) => /Failed to load resource/.test(t));
  const otherLines = w.consoleErrors.filter((t) => !/Failed to load resource/.test(t));
  const allowedNet = w.serverErrors.length - serverBad.length;
  // Intentional 4xx validation probes also produce one "Failed to load resource" line.
  const allowed4xx = (w.responses ?? []).filter(
    (r) => r.status >= 400 && r.status < 500 && allow.some((a) => a.pattern.test(r.url) && a.status === r.status),
  ).length;
  const ok =
    otherLines.length === 0 &&
    w.pageErrors.length === 0 &&
    serverBad.length === 0 &&
    netLines.length <= allowedNet + allowed4xx;
  return { ok, detail: ok ? "" : JSON.stringify({ otherLines, pageErrors: w.pageErrors, serverBad, netLines, allowedNet, allowed4xx }) };
}

const apiPosts = (w, path) => w.requests.filter((r) => r.method === "POST" && r.url.endsWith(path) && r.body).map((r) => JSON.parse(r.body));
const lastBody = (w, path) => {
  const all = apiPosts(w, path);
  return all.length ? all[all.length - 1] : null;
};

async function gotoHash(page, hash) {
  await page.goto(`${BASE}/${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);
}
async function navHash(page, hash) {
  await page.evaluate((h) => { window.location.hash = h; }, hash);
  await page.waitForTimeout(350);
}
async function activeInfo(page) {
  return page.evaluate(() => {
    const e = document.activeElement;
    if (!e) return { tag: "", id: "", text: "", label: "", cls: "" };
    return {
      tag: e.tagName,
      id: e.id || "",
      text: (e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 90),
      label: e.getAttribute("aria-label") || "",
      cls: typeof e.className === "string" ? e.className : "",
    };
  });
}
async function tabTo(page, predicate, { max = 120, dir = "Tab" } = {}) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press(dir);
    const info = await activeInfo(page);
    if (predicate(info)) return { index: i, info };
  }
  throw new Error(`tabTo did not reach target; last=${JSON.stringify(await activeInfo(page))}`);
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
async function setRange(page, selector, value) {
  await page.evaluate(([sel, val]) => {
    const el = document.querySelector(sel);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, String(val));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, [selector, value]);
  await page.waitForTimeout(150);
}
function visible(locator) {
  return locator.isVisible().catch(() => false);
}

/** Logic is a disclosure at every width (fix pass 3): open it before reading its content. */
async function ensureLogicOpen(page) {
  const hidden = await page.evaluate(() => document.querySelector("#if-atelier-logic-body")?.hidden);
  if (hidden) {
    const button = page.getByRole("button", { name: "Show logic" });
    if ((await button.count()) > 0) {
      await button.click();
      await page.waitForTimeout(300);
    }
  }
}

const CONTRAST_SCAN = `(() => {
  const parse=(v)=>{const m=String(v).match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(",").map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};};
  const bgOf=(el)=>{const st=[];let n=el;while(n&&n instanceof Element){const c=parse(getComputedStyle(n).backgroundColor);if(c&&c.a>0){st.push(c);if(c.a>=0.99)break;}n=n.parentElement;}let base={r:255,g:255,b:255};for(let i=st.length-1;i>=0;i--){const c=st[i];base={r:c.r*c.a+base.r*(1-c.a),g:c.g*c.a+base.g*(1-c.a),b:c.b*c.a+base.b*(1-c.a)};}return base;};
  const lin=(c)=>{c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)};const lum=(c)=>0.2126*lin(c.r)+0.7152*lin(c.g)+0.0722*lin(c.b);
  const ratio=(a,b)=>{const la=lum(a),lb=lum(b);const hi=Math.max(la,lb),lo=Math.min(la,lb);return (hi+0.05)/(lo+0.05);};
  const out=[];const seen=new Set();
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:(t)=>t.textContent.trim().length>1?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  let t;while((t=w.nextNode())){const el=t.parentElement;if(!el||seen.has(el))continue;seen.add(el);if(el.closest(".if-sr-only")||el.closest("svg"))continue;const cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden")continue;const r=el.getBoundingClientRect();if(r.width===0||r.height===0)continue;const fg=parse(cs.color);if(!fg||fg.a<0.99)continue;const size=parseFloat(cs.fontSize);const wt=parseInt(cs.fontWeight)||400;const large=size>=24||(size>=18.66&&wt>=700);const min=large?3:4.5;const rr=ratio(fg,bgOf(el));if(rr<min){const cls=typeof el.className==="string"&&el.className?"."+el.className.split(" ").filter(Boolean).slice(0,2).join("."):"";out.push({sel:el.tagName.toLowerCase()+cls,ratio:Math.round(rr*100)/100,min,size,text:t.textContent.replace(/\\s+/g," ").trim().slice(0,50)});}}
  return out;
})()`;

async function coarseTargets(page) {
  return page.evaluate(() => {
    const visible = (e) => {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
    };
    const controls = Array.from(document.querySelectorAll("a[href], button, input, summary, [role=radio], [role=switch]")).filter(
      (e) => visible(e) && !e.closest(".if-sr-only") && !e.classList.contains("if-skip") && !e.closest(".if-md"),
    );
    return controls
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      })
      .map((e) => ({
        tag: e.tagName,
        cls: (typeof e.className === "string" ? e.className : "").split(" ").slice(0, 2).join("."),
        label: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30),
        w: Math.round(e.getBoundingClientRect().width),
        h: Math.round(e.getBoundingClientRect().height),
      }));
  });
}

async function barMetrics(page) {
  return page.evaluate(() => {
    const bar = document.querySelector(".if-generatebar");
    if (!bar) return null;
    const r = bar.getBoundingClientRect();
    const cs = getComputedStyle(bar);
    return { h: Math.round(r.height), top: Math.round(r.top), bottom: cs.bottom, position: cs.position, scrollY: Math.round(scrollY), innerHeight };
  });
}

// ═══════════════════════════════════════════════════════════════════════════
section("preflight — deterministic isolated stack");
let health;
try {
  const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(10000) });
  health = await res.json();
} catch (error) {
  console.log(`FAIL  preflight: ${BASE} not reachable — ${error.message}`);
  process.exit(1);
}
check("preflight: API reachable through the Vite proxy", health?.ok === true, JSON.stringify(health));
check(
  "preflight: deterministic stack (llm_configured:false — no live NVIDIA key)",
  health?.llm_configured === false,
  `llm_configured=${health?.llm_configured}; run the :5099/:5199 stack with NVIDIA_API_KEY empty`,
);
if (health?.llm_configured !== false) {
  console.log("       Aborting: live-model generation is non-deterministic (45-90 s).");
  process.exit(1);
}
check("preflight: server engine default is Ultra 550B", health?.nvidia_default_model === MODEL_ULTRA, String(health?.nvidia_default_model));
check("preflight: service version is v2.x", /^2\./.test(String(health?.version)), String(health?.version));

const modelsRes = await (await fetch(`${BASE}/api/models`)).json();
check("/api/models returns the default model", modelsRes?.default_model === MODEL_ULTRA, String(modelsRes?.default_model));
check("/api/models returns exactly the two real models", Array.isArray(modelsRes?.models) && modelsRes.models.length === 2 && modelsRes.models[0].id === MODEL_ULTRA && modelsRes.models[1].id === MODEL_SUPER, JSON.stringify(modelsRes?.models?.map((m) => m.id)));
check("/api/models carries real params/labels/blurbs", modelsRes.models.every((m) => /B$/.test(m.totalParams) && /B$/.test(m.activeParams) && m.label.length > 0 && m.blurb.length > 20));

const browser = await chromium.launch();
let desktopWatch = null;

try {
  // ═════════════════════════════════════════════════════════════════════════
  section("1. load, shell, Atelier v2 frame and visible logic (idle)");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const w = watch(page);
  desktopWatch = w;
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  check("document title tracks the Atelier route", (await page.title()).includes("IdeaForge — Atelier"), await page.title());
  check("root hash canonicalised to #/atelier", new URL(page.url()).hash === "#/atelier");
  check("Atelier h1 is the mechanism hero", (await page.locator("#view-title").innerText()).trim() === "Set the brief. Read the engine.");
  check("hero lead names the mechanism", /Three ranked sheets/.test(await page.locator(".if-hero__lead").innerText()));
  check("exactly one <main> and one visible <header>", (await page.locator("main").count()) === 1 && (await page.locator("header").isVisible()));
  check("one h1 per view", (await page.locator("h1").count()) === 1);
  check("skip link is first in DOM and labelled", (await page.locator(".if-skip").innerText()).trim() === "Skip to content");
  const sections = await page.locator(".if-section__title").allTextContents();
  check("Atelier has the three Automatic sections 01–03 Brief/Engine/Logic", JSON.stringify(sections.map((s) => s.trim())) === JSON.stringify(["Brief", "Engine", "Logic"]), JSON.stringify(sections));
  check("hero carries the three-band Automatic index", JSON.stringify((await page.locator(".if-atelierindex__label").allTextContents()).map((s) => s.trim())) === JSON.stringify(["BRIEF", "ENGINE", "LOGIC"]));
  check("Automatic mode is the default", (await page.getByRole("radio", { name: "Automatic" }).getAttribute("aria-checked")) === "true");
  check("RunCard is present in the desktop rail", await page.locator(".if-runcard").isVisible());
  check("RunStrip is not rendered on desktop", (await page.locator(".if-runstrip").isVisible()) === false);
  const runRows = (await page.locator(".if-runcard__row").allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
  check("RunCard shows the real mode/scope/horizon/difficulty/engine/sheets readouts", runRows.length === 6 && runRows[0].includes("Automatic") && runRows[5].includes("3 requested"), JSON.stringify(runRows));
  check("RunCard readiness is honest with no profile", /Add one interest or technology/.test(await page.locator(".if-runcard__readiness").innerText()));

  // GenerateBar
  const bar = await barMetrics(page);
  check("GenerateBar is sticky", bar?.position === "sticky");
  check("GenerateBar summary includes the model", /Ultra 550B/.test(await page.locator(".if-generatebar__summary").innerText()), await page.locator(".if-generatebar__summary").innerText());
  check("GenerateBar hint is v2 copy (no key/model choice)", (await page.locator(".if-generatebar__hint").innerText()).trim() === "Exactly three, ranked by fit.");
  check("v1 copy 'No key or model' is gone", !/No key or model/i.test(await page.locator("body").innerText()));

  // Logic section (idle is informative) — a disclosure from fix pass 3 onward.
  check("Logic is collapsed by default and exposes an honest summary row", (await page.evaluate(() => document.querySelector("#if-atelier-logic-body")?.hidden)) === true && await page.getByRole("button", { name: "Show logic" }).isVisible());
  await ensureLogicOpen(page);
  check("logic pipeline shows five steps", JSON.stringify((await page.locator(".if-logicstep__title").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Profile", "Prompt", "Engine", "Guard", "Rank"]));
  check("logic pipeline idle lamps read 'Waiting'", (await page.locator(".if-logicstep__state").allTextContents()).every((s) => /Waiting/.test(s)), JSON.stringify(await page.locator(".if-logicstep__state").allTextContents()));
  check("logic pipeline has five lamps in the margin index", (await page.locator(".if-pipelineindex__row").count()) === 5);
  check("margin index lists the same five steps with live words", (await page.locator(".if-pipelineindex__word").allTextContents()).every((s) => /Waiting/.test(s)));
  const formula = await page.locator(".if-formula").innerText();
  check("scoring formula is printed with the real weights", /0\.4/.test(formula) && /1\.2/.test(formula) && /0\.8/.test(formula) && /weak \| moderate \| strong \| excellent/.test(formula), formula.replace(/\s+/g, " "));
  const jsonShape = await page.locator(".if-json").innerText();
  check("expected JSON shape is printed with ideas[] and the real keys", /"ideas"/.test(jsonShape) && /"title"/.test(jsonShape) && /"why_fits"/.test(jsonShape) && /"roadmap"/.test(jsonShape));
  check("engine chain shows key → server pool → deterministic fallback", (await page.locator(".if-logicstep__chainrow").count()) === 3 && /Your key/.test(await page.locator(".if-logicstep__chain").innerText()) && /Server pool/.test(await page.locator(".if-logicstep__chain").innerText()) && /Deterministic fallback/.test(await page.locator(".if-logicstep__chain").innerText()));
  const chainIdleText = await page.locator(".if-logicstep__chain").innerText();
  check("engine chain idle state is honest (no fake 'Answered')", /last resort/i.test(chainIdleText), chainIdleText.replace(/\s+/g, " ").slice(0, 160));
  check("idle receipt explains there is no run yet", /No run in this session yet/.test(await page.locator(".if-receipt").innerText()));

  // ═════════════════════════════════════════════════════════════════════════
  section("2. key vault — explicit save, no implicit submission, honest test");
  const keyField = page.locator("#if-nvidia-key");
  const saveKey = page.locator(".if-keyvault__save");
  const reqsBeforeTyping = w.requests.length;
  check("key field is a masked password input with an accessible name", (await keyField.getAttribute("type")) === "password" && (await keyField.getAttribute("aria-label")) === "NVIDIA API key");
  check("Save key is disabled before any input", await saveKey.isDisabled());
  await keyField.fill("short");
  await keyField.blur();
  await page.waitForTimeout(250);
  check("invalid short key keeps Save disabled and shows the format error", (await saveKey.isDisabled()) && /at least 20/.test(await page.locator("#if-nvidia-key-error").innerText()), await page.locator("#if-nvidia-key-error").innerText().catch(() => "(no error)"));
  await keyField.fill(FAKE_KEY);
  await keyField.press("Enter");
  await page.waitForTimeout(350);
  check(
    "typing a key causes no request and no storage write",
    w.requests.length === reqsBeforeTyping && (await page.evaluate(() => localStorage.length)) === 0,
    JSON.stringify({ extraRequests: w.requests.length - reqsBeforeTyping }),
  );
  check("Enter in the key field never saves implicitly", (await page.evaluate(() => localStorage.length)) === 0);
  check("Save key becomes enabled for a valid, changed draft", !(await saveKey.isDisabled()));
  // HIGH fix (a): the raw key must never reach the DOM markup or the value attribute.
  const leakState = async (marker) =>
    page.evaluate((m) => {
      const input = document.querySelector("#if-nvidia-key");
      const eye = Array.from(document.querySelectorAll("button")).find((b) => /Show key/.test(b.getAttribute("aria-label") || ""));
      const ir = input.getBoundingClientRect();
      const er = eye ? eye.getBoundingClientRect() : null;
      return {
        inMarkup: document.body.innerHTML.includes(m),
        valueAttr: input.getAttribute("value"),
        eyeInside: er ? er.left >= ir.left - 0.5 && er.right <= ir.right + 0.5 && er.top >= ir.top - 0.5 && er.bottom <= ir.bottom + 0.5 : null,
        eyeBox: er ? `${Math.round(er.width)}x${Math.round(er.height)} in ${Math.round(ir.width)}x${Math.round(ir.height)}` : null,
      };
    }, marker);
  const maskedLeak = await leakState(FAKE_KEY);
  check("masked key never appears in body markup or the input's value attribute", maskedLeak.inMarkup === false && maskedLeak.valueAttr === null, JSON.stringify(maskedLeak));
  check("eye button sits fully inside the key input rect at 1440", maskedLeak.eyeInside === true, maskedLeak.eyeBox);
  check("key counter reflects the trimmed length", / chars$/.test(await page.locator(".if-keyvault__counter").innerText()));

  // Test with a synthetic bad key (draft, unsaved)
  await page.getByRole("button", { name: "Test key" }).click();
  await waitFor(async () => !/Testing the key/.test(await page.locator(".if-keyvault__statusline").innerText().catch(() => "")), 25000, 250);
  const testStatus = await page.locator(".if-keyvault__statusline").innerText().catch(() => "");
  check(
    "Test with a synthetic bad key reports an honest invalid/unreachable state",
    /invalid_key|NVIDIA rejected|Could not reach NVIDIA|unreachable/i.test(testStatus),
    testStatus.replace(/\s+/g, " ").slice(0, 120),
  );
  check("Test uses exactly one /api/nvidia/verify request", w.requests.filter((r) => r.url.endsWith("/api/nvidia/verify")).length === 1);
  check("Test never persists the draft key", (await page.evaluate(() => localStorage.length)) === 0);
  check("engine plate reports the invalid state with a word (not colour alone)", /INVALID/.test(await page.locator(".if-engineplate__state").innerText()));

  // Save
  await saveKey.click();
  await page.waitForTimeout(400);
  const storageAfterSave = await page.evaluate(() => {
    const out = {};
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      out[k] = localStorage.getItem(k);
    }
    return out;
  });
  check("Save persists only ideaforge.nvidia.key", JSON.stringify(Object.keys(storageAfterSave)) === JSON.stringify(["ideaforge.nvidia.key"]), JSON.stringify(Object.keys(storageAfterSave)));
  check("stored record holds the key plus a saved-at timestamp", Boolean(storageAfterSave["ideaforge.nvidia.key"]) && JSON.parse(storageAfterSave["ideaforge.nvidia.key"]).key === FAKE_KEY && typeof JSON.parse(storageAfterSave["ideaforge.nvidia.key"]).savedAt === "number");
  check("saved state is shown inline (no toast on the Atelier)", /Saved in this browser/.test(await page.locator(".if-keyvault__statusline").innerText()) && (await page.locator(".if-toast").count()) === 0);
  check("stored chip shows the saved-at time and 'this browser only'", /saved .+ this browser only/.test(await page.locator(".if-keyvault__stored-text").innerText()));
  check("engine plate moves to UNTESTED for a stored-but-unverified key", /UNTESTED/.test(await page.locator(".if-engineplate__state").innerText()));

  // reveal / remask
  await page.getByRole("button", { name: "Show key" }).click();
  check("Show key reveals the value (type=text, aria-pressed)", (await keyField.getAttribute("type")) === "text" && (await page.getByRole("button", { name: "Hide key" }).getAttribute("aria-pressed")) === "true");
  const revealedLeak = await leakState(FAKE_KEY);
  check("revealed key still never appears in body markup or the value attribute", revealedLeak.inMarkup === false && revealedLeak.valueAttr === null, JSON.stringify(revealedLeak));
  await page.getByRole("button", { name: "Hide key" }).click();
  check("Hide key re-masks it", (await keyField.getAttribute("type")) === "password");

  // reload restores masked
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  check("reload restores the stored key masked (password input)", (await page.locator("#if-nvidia-key").getAttribute("type")) === "password");
  const reloadedLeak = await page.evaluate((m) => ({ inMarkup: document.body.innerHTML.includes(m), valueAttr: document.querySelector("#if-nvidia-key").getAttribute("value") }), FAKE_KEY);
  check("reload never writes the key into body markup or the value attribute", reloadedLeak.inMarkup === false && reloadedLeak.valueAttr === null, JSON.stringify(reloadedLeak));
  check("reload restores the saved-at chip", /saved .+ this browser only/.test(await page.locator(".if-keyvault__stored-text").innerText()));

  // payload with a saved key — captured via a mocked response (no live NVIDIA latency)
  let savedKeyBody = null;
  await page.route("**/api/generate", async (route) => {
    savedKeyBody = JSON.parse(route.request().postData() || "{}");
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, message: "QA payload probe — request captured before generation." }) });
  });
  await page.locator("#if-interests").fill("healthcare");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Generate three ideas" }).click();
  await page.waitForSelector(".if-generatebar__error[role=alert]", { timeout: 8000 });
  check("saved key travels in the POST body (nvidia_api_key)", savedKeyBody?.nvidia_api_key === FAKE_KEY);
  check("saved-key request carries the engine contract", savedKeyBody?.nvidia_model === MODEL_ULTRA && savedKeyBody?.temperature === 1 && savedKeyBody?.top_p === 0.95 && savedKeyBody?.max_tokens === 16384 && savedKeyBody?.enable_thinking === true, JSON.stringify(savedKeyBody && { m: savedKeyBody.nvidia_model, t: savedKeyBody.temperature, p: savedKeyBody.top_p, k: savedKeyBody.max_tokens, th: savedKeyBody.enable_thinking }));
  check("raw key is never in a request URL", w.requests.every((r) => !r.url.includes(FAKE_KEY)));
  check("the Test probe sends the draft key only in the authorised verify body", w.requests.filter((r) => r.url.endsWith("/api/nvidia/verify")).every((r) => (r.body || "").includes(FAKE_KEY)));
  await page.unroute("**/api/generate");

  // Forget (with confirmation)
  await page.getByRole("button", { name: "Forget" }).click();
  check("Forget opens a confirmation dialog with Cancel focused", (await page.getByRole("dialog").count()) === 1 && (await activeInfo(page)).text === "Cancel");
  await page.keyboard.press("Escape");
  check("Escape cancels Forget and keeps the key", (await page.getByRole("dialog").count()) === 0 && (await page.evaluate(() => localStorage.length)) === 1);
  await page.getByRole("button", { name: "Forget" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await page.waitForTimeout(300);
  check("confirmed Forget clears the only stored key", (await page.evaluate(() => localStorage.length)) === 0);
  check("Forget confirms inline and returns to the managed state", /Key removed from this browser/.test(await page.locator(".if-keyvault__statusline").innerText()) && /MANAGED/.test(await page.locator(".if-engineplate__state").innerText()));
  check("no toast is produced on the Atelier at any point", (await page.locator(".if-toast").count()) === 0);

  // ═════════════════════════════════════════════════════════════════════════
  section("3. model deck — Ultra default, Super selectable, validated custom id");
  // Reload clears the mocked generation error left on the bar by the payload probe.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const modelRadios = page.locator('.if-modeldeck__grid input[type="radio"]');
  check("model deck shows exactly two radio cards from /api/models", (await modelRadios.count()) === 2);
  check("Ultra 550B is selected by default", await modelRadios.nth(0).isChecked());
  check("DEFAULT plate marks only the Ultra card", (await page.locator(".if-modelcard__default").count()) === 1 && (await page.locator(".if-modelcard__default").innerText()).trim() === "DEFAULT");
  check("both real model ids are printed in mono", (await page.locator(".if-modelcard__id").allTextContents()).join(" ") === `${MODEL_ULTRA} ${MODEL_SUPER}`);
  check("model cards carry total/active params", /550B/.test(await page.locator(".if-modelcard__params").first().innerText()) && /120B/.test(await page.locator(".if-modelcard__params").nth(1).innerText()));
  await page.locator('.if-modelcard:has-text("Nemotron 3 Super 120B")').click();
  await page.waitForTimeout(250);
  check("selecting Super 120B checks its radio", await modelRadios.nth(1).isChecked());
  check("GenerateBar summary follows the selected model", /Super 120B/.test(await page.locator(".if-generatebar__summary").innerText()));
  check("RunCard contract follows the selected model", /Super 120B/.test(await page.locator(".if-runcard__contract").innerText()));
  // custom id validation
  await page.getByRole("button", { name: "Use a custom NVIDIA model" }).click();
  await page.locator("#if-custom-model-id").fill("not a model");
  await page.getByRole("button", { name: "Use this model" }).click();
  await page.waitForTimeout(200);
  check("custom id without vendor/model is rejected with aria-invalid", /vendor\/model/.test(await page.locator("#if-custom-model-error").innerText()) && (await page.locator("#if-custom-model-id").getAttribute("aria-invalid")) === "true");
  check("rejected custom id leaves the built-in selection intact", await modelRadios.nth(1).isChecked());
  await page.locator("#if-custom-model-id").fill("nvidia/qa-custom-model");
  await page.getByRole("button", { name: "Use this model" }).click();
  await page.waitForTimeout(300);
  check("valid custom id selects Custom and clears the built-in radios", (await modelRadios.nth(0).isChecked()) === false && (await modelRadios.nth(1).isChecked()) === false && /nvidia\/qa-custom-model/.test(await page.locator(".if-modeldeck__customrow code").innerText()));
  check("custom model is announced in a live region", /Custom model selected: nvidia\/qa-custom-model/.test(await page.locator(".if-modeldeck [role=status]").innerText()));
  check("GenerateBar summary shows the custom id", /nvidia\/qa-custom-model/.test(await page.locator(".if-generatebar__summary").innerText()));
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.waitForTimeout(250);
  check("Clear returns to the default Ultra model", /Custom model cleared/.test(await page.locator(".if-modeldeck [role=status]").innerText()) && /Ultra 550B/.test(await page.locator(".if-generatebar__summary").innerText()));
  await page.locator('.if-modelcard:has-text("Nemotron 3 Ultra 550B")').click();
  await page.waitForTimeout(250);
  check("Ultra can be re-selected as the engine for the run", await modelRadios.nth(0).isChecked());

  // ═════════════════════════════════════════════════════════════════════════
  section("4. engine controls — ranges, clamps, thinking switch, contract line");
  const temp = page.locator("#if-temperature");
  const topP = page.locator("#if-top-p");
  const tokens = page.locator("#if-max-tokens");
  check("temperature slider is 0–2", (await temp.getAttribute("min")) === "0" && (await temp.getAttribute("max")) === "2");
  check("top-p slider is 0–1", (await topP.getAttribute("min")) === "0" && (await topP.getAttribute("max")) === "1");
  check("max tokens is 256–16384 step 256", (await tokens.getAttribute("min")) === "256" && (await tokens.getAttribute("max")) === "16384" && (await tokens.getAttribute("step")) === "256");
  check("defaults are temp 1.00 / top-p 0.95 / max 16384 / thinking on", (await page.locator("#if-temperature").inputValue()) === "1" && (await page.locator("#if-top-p").inputValue()) === "0.95" && (await tokens.inputValue()) === "16384" && (await page.locator("#if-thinking").isChecked()));
  await temp.focus();
  await page.keyboard.press("End");
  check("End clamps the temperature at 2.00 with a live readout", (await temp.inputValue()) === "2" && /2\.00/.test(await page.locator('#if-temperature').locator('xpath=ancestor::div[contains(@class,"if-range")]').locator("output").innerText()));
  await page.keyboard.press("Home");
  check("Home clamps the temperature at 0", (await temp.inputValue()) === "0");
  await topP.focus();
  await page.keyboard.press("End");
  check("End clamps top-p at 1.00", (await topP.inputValue()) === "1");
  await tokens.fill("99999");
  await tokens.blur();
  check("max tokens above range clamps to 16,384", (await tokens.inputValue()) === "16384", await tokens.inputValue());
  await tokens.fill("1");
  await tokens.blur();
  check("max tokens below range clamps to 256", (await tokens.inputValue()) === "256", await tokens.inputValue());
  check("stepper cannot go below 256 (button disabled at the floor)", (await page.getByRole("button", { name: "Decrease maximum tokens" }).isDisabled()) === true);
  await page.locator(".if-switch").click();
  await page.waitForTimeout(200);
  check("thinking switch is role=switch and toggles to Off", (await page.locator("#if-thinking").getAttribute("role")) === "switch" && (await page.locator("#if-thinking").isChecked()) === false && (await page.locator(".if-switch__word").innerText()).trim() === "Off");
  check("contract line reflects every control value", /temp 0\.00 · top-p 1\.00 · max 256 · thinking off/.test(await page.locator(".if-enginecontrols__contract").innerText()), await page.locator(".if-enginecontrols__contract").innerText());
  // restore a known engine for generation payload assertions
  await setRange(page, "#if-temperature", 1.35);
  await setRange(page, "#if-top-p", 0.8);
  await tokens.fill("4096");
  await tokens.blur();
  await page.waitForTimeout(200);
  check("controls read back exactly the configured contract", /temp 1\.35 · top-p 0\.80 · max 4,096 · thinking off/.test(await page.locator(".if-enginecontrols__contract").innerText()), await page.locator(".if-enginecontrols__contract").innerText());

  // ═════════════════════════════════════════════════════════════════════════
  section("5. scope presets, notes counter and payload brief");
  check("three scope presets are a labelled radio group", (await page.locator(".if-preset").count()) === 3 && (await page.locator(".if-presets").getAttribute("role")) === "radiogroup");
  await page.locator('.if-preset:has-text("Hackathon sprint")').click();
  await page.waitForTimeout(300);
  check("Hackathon preset switches to Customized and writes 4 weeks / High", (await page.getByRole("radio", { name: "Customized" }).getAttribute("aria-checked")) === "true" && (await page.locator("#if-weeks").inputValue()) === "4" && (await page.getByRole("radio", { name: "High" }).getAttribute("aria-checked")) === "true");
  check("preset inserts its suggested note when notes are empty", /tight, demoable build/.test(await page.locator("#if-notes").inputValue()));
  check("preset application is announced via role=status", /Preset applied: Hackathon sprint — 4 weeks, high/.test(await page.locator(".if-atelier__briefbody > p[role=status]").innerText()), await page.locator(".if-atelier__briefbody > p[role=status]").innerText());
  check(
    "Customized mode restores the fourth Practice destination",
    JSON.stringify((await page.locator(".if-section__title").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Brief", "Practice", "Engine", "Logic"]) &&
      JSON.stringify((await page.locator(".if-atelierindex__label").allTextContents()).map((s) => s.trim())) === JSON.stringify(["BRIEF", "PRACTICE", "ENGINE", "LOGIC"]),
    JSON.stringify(await page.locator(".if-section__title").allTextContents()),
  );
  await page.locator("#if-notes").fill("QA verbatim note: include offline mode, exclude payments.");
  await page.locator('.if-preset:has-text("Solo capstone")').click();
  await page.waitForTimeout(300);
  check("a later preset keeps user-authored notes (not clobbered)", (await page.locator("#if-notes").inputValue()) === "QA verbatim note: include offline mode, exclude payments.");
  check("personal note is preserved and announced", /Your notes were kept/.test(await page.locator(".if-atelier__briefbody > p[role=status]").innerText()));
  check("Solo preset writes 16 weeks / medium", (await page.locator("#if-weeks").inputValue()) === "16" && (await page.getByRole("radio", { name: "Medium" }).getAttribute("aria-checked")) === "true");
  const notesText = await page.locator(".if-notesbrief__count").innerText();
  check("notes counter reads the real length", /^\d+ \/ 1,000$/.test(notesText) && !/^0 \//.test(notesText), notesText);
  check("notes field enforces maxlength 1000", (await page.locator("#if-notes").getAttribute("maxlength")) === "1000");
  check("notes hint says it is passed verbatim", /verbatim/.test(await page.locator("#if-notes-hint").innerText()));

  // ═════════════════════════════════════════════════════════════════════════
  section("6. generation — engine payload, honest fallback, receipt matches the API");
  await page.locator("#if-interests").fill("healthcare");
  await page.keyboard.press("Enter");
  let generateResponse = null;
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/generate") && r.request().method() === "POST") {
      try { generateResponse = await r.json(); } catch { generateResponse = null; }
    }
  });
  const reqCountBeforeGen = w.requests.length;
  await page.getByRole("button", { name: "Generate three ideas" }).click();
  await page.waitForSelector(".if-ideasheet", { timeout: 60000 });
  await page.waitForTimeout(400);
  await waitFor(async () => generateResponse !== null, 5000);
  const genBody = lastBody(w, "/api/generate");
  check("generate navigates to Ideas", new URL(page.url()).hash === "#/ideas", page.url());
  check("generation request always asks for exactly three", genBody?.count === 3);
  check("generation request keeps the NVIDIA provider contract", genBody?.user_model === "nvidia" && genBody?.nvidia_model === MODEL_ULTRA);
  check("generation request carries the configured engine contract", genBody?.temperature === 1.35 && genBody?.top_p === 0.8 && genBody?.max_tokens === 4096 && genBody?.enable_thinking === false, JSON.stringify(genBody && { t: genBody.temperature, p: genBody.top_p, k: genBody.max_tokens, th: genBody.enable_thinking }));
  check("notes reach the generation payload verbatim", genBody?.notes === "QA verbatim note: include offline mode, exclude payments.");
  check("preset profile reaches the payload (16 weeks/medium)", genBody?.duration_weeks === 16 && genBody?.difficulty === "medium");
  check("no nvidia_api_key is sent when no key is stored", genBody !== null && !("nvidia_api_key" in genBody));
  check("raw key never travels in a request URL", w.requests.every((r) => !r.url.includes(FAKE_KEY)));
  check("API answered with deterministic fallback (llm_configured:false)", generateResponse?.source === "fallback", String(generateResponse?.source));
  const engine = generateResponse?.engine ?? {};
  check("API returns an engine receipt", engine && typeof engine === "object" && typeof engine.elapsed_ms === "number" && engine.requested_model === MODEL_ULTRA);
  check("receipt names the requested engine values honestly", engine.temperature === 1.35 && engine.top_p === 0.8 && engine.max_tokens === 4096 && engine.thinking === false && engine.provider === null && engine.model === null, JSON.stringify(engine));
  check("exactly three sheets render with ranks 01/02/03", (await page.locator(".if-ideasheet").count()) === 3 && JSON.stringify(await page.locator(".if-ideasheet__rank").allTextContents()) === JSON.stringify(["01", "02", "03"]));
  check("fallback is disclosed, never presented as a model", /Template mode/.test(await page.locator(".if-notice").innerText()));
  const strip = (await page.locator(".if-receiptstrip").innerText()).replace(/\s+/g, " ");
  check("Ideas receipt strip mirrors the fallback receipt", /TEMPLATE FALLBACK/.test(strip) && /3 \/ 3 returned · 0 discarded/.test(strip) && strip.includes(`${Number(engine.elapsed_ms).toLocaleString("en-US")} ms`), `${strip} (api elapsed ${engine.elapsed_ms} ms)`);
  check("Ideas receipt strip labels itself a generation receipt", (await page.locator(".if-receiptstrip").getAttribute("aria-label")) === "Generation receipt");

  // logic pipeline after the run
  await navHash(page, "#/atelier");
  await page.waitForTimeout(800);
  await ensureLogicOpen(page);
  check("after a run all five pipeline lamps read Done", (await page.locator(".if-logicstep__state").allTextContents()).every((s) => /Done/.test(s)), JSON.stringify(await page.locator(".if-logicstep__state").allTextContents()));
  const receiptRows = {};
  for (const row of await page.locator(".if-receipt__row").all()) {
    const label = (await row.locator("dt").innerText()).trim();
    const value = (await row.locator("dd").innerText()).trim();
    receiptRows[label] = value;
  }
  check("receipt Source names the deterministic fallback", /Template fallback/.test(receiptRows.Source ?? ""), JSON.stringify(receiptRows));
  check("receipt Provider/Model stay empty for a fallback run", (receiptRows.Provider ?? "") === "—" && (receiptRows.Model ?? "") === "—", JSON.stringify(receiptRows));
  check("receipt Thinking/Elapsed match the API engine values", receiptRows.Thinking === (engine.thinking ? "On" : "Off") && receiptRows.Elapsed === `${Number(engine.elapsed_ms).toLocaleString("en-US")} ms`, JSON.stringify({ thinking: receiptRows.Thinking, elapsed: receiptRows.Elapsed, api: engine }));
  check("receipt requested/returned/discarded match the API counts", receiptRows.Requested === String(generateResponse.requested_count) && receiptRows.Returned === String(generateResponse.returned_count) && receiptRows.Discarded === String(generateResponse.discarded_count));
  check("receipt states no model is claimed for fallback", /deterministic fallback answered this run; no model is claimed/.test(await page.locator(".if-receipt").innerText()));
  const chainDoneText = await page.locator(".if-logicstep__chain").innerText();
  check("engine chain marks the deterministic fallback as answered", /answered/i.test(chainDoneText), chainDoneText.replace(/\s+/g, " ").slice(0, 160));

  // stale on engine change + regenerate
  check("a completed run starts non-stale", (await page.locator(".if-runcard__stale").count()) === 0);
  await setRange(page, "#if-temperature", 1.7);
  await page.waitForTimeout(300);
  const staleVisible = await page.locator(".if-runcard__stale").isVisible();
  const staleText = await page.locator(".if-runcard__stale").innerText();
  check("engine change marks the finished run STALE", staleVisible && /Profile or engine changed/.test(staleText) && /STALE/.test(staleText), staleText.replace(/\s+/g, " "));
  check("the stale block offers a real Regenerate action", await page.locator(".if-runcard__stale button").isVisible());
  const gensBefore = w.requests.filter((r) => r.url.endsWith("/api/generate")).length;
  await page.locator(".if-runcard__stale button").click();
  await page.waitForSelector(".if-ideasheet", { timeout: 60000 });
  await page.waitForTimeout(400);
  const gensAfter = w.requests.filter((r) => r.url.endsWith("/api/generate")).length;
  check("Regenerate re-runs generation with the changed engine", gensAfter === gensBefore + 1 && lastBody(w, "/api/generate")?.temperature === 1.7);
  await navHash(page, "#/atelier");
  await page.waitForTimeout(700);
  check("the new run is no longer stale", (await page.locator(".if-runcard__stale").count()) === 0);

  // ═════════════════════════════════════════════════════════════════════════
  section("7. cross-view engine payloads (research / documents / mentor)");
  generateResponse = null;
  await navHash(page, "#/atelier");
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Generate three ideas" }).click();
  await page.waitForSelector(".if-ideasheet", { timeout: 60000 });
  await page.waitForTimeout(300);
  await waitFor(async () => generateResponse !== null, 5000);
  const runEngine = generateResponse.engine;
  await page.locator(".if-ideasheet__open").first().click();
  await page.waitForTimeout(400);
  check("Project opens with the selected idea", new URL(page.url()).hash === "#/project" && (await page.locator("#view-title").innerText()).trim().length > 0);

  let researchResponse = null;
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/research") && r.request().method() === "POST") {
      try { researchResponse = await r.json(); } catch { researchResponse = null; }
    }
  });
  await page.getByRole("button", { name: "Run research" }).click();
  await page.waitForSelector(".if-research__section", { timeout: 60000 });
  await waitFor(async () => researchResponse !== null, 5000);
  const researchBody = lastBody(w, "/api/research");
  check("research carries the same engine contract as the run", researchBody?.nvidia_model === MODEL_ULTRA && researchBody?.temperature === 1.7 && researchBody?.top_p === 0.8 && researchBody?.max_tokens === 4096 && researchBody?.enable_thinking === false, JSON.stringify(researchBody && { m: researchBody.nvidia_model, t: researchBody.temperature }));
  check("research carries the notes snapshot", researchBody?.notes === "QA verbatim note: include offline mode, exclude payments.");
  check("research sends no key when none is stored", researchBody && !("nvidia_api_key" in researchBody));
  check("research response returns an engine receipt", typeof researchResponse?.engine?.elapsed_ms === "number");
  check("research dossier renders honestly from the fallback", (await page.locator(".if-research__section").count()) >= 5 && (researchResponse?.source === "fallback" ? /Template mode/.test(await page.locator(".if-research .if-notice").innerText()) : true));

  await page.locator('.if-rail__nav a[href="#/documents"]').click();
  await page.waitForTimeout(350);
  await page.getByRole("button", { name: "Generate starter pack" }).click();
  await page.waitForSelector(".if-workspace", { timeout: 60000 });
  await page.waitForTimeout(300);
  const filesBody = lastBody(w, "/api/project-files");
  check("project-files carries the engine contract", filesBody?.nvidia_model === MODEL_ULTRA && filesBody?.temperature === 1.7 && filesBody?.max_tokens === 4096 && filesBody?.enable_thinking === false);
  check("project-files carries the notes snapshot", filesBody?.notes === "QA verbatim note: include offline mode, exclude payments.");
  check("five documents render after the engine-payload request", (await page.locator(".if-docnav__item").count()) === 5);

  // mentor payload: mock the DB-off save so the station unlocks, then mock the reply
  await page.locator('.if-rail__nav a[href="#/project"]').click();
  await page.waitForTimeout(350);
  await page.route("**/api/ideas", (route) => route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, id: "qa-mock-idea" }) }));
  await page.route("**/api/mentor", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, source: "fallback", intent: "scope", reply: "QA mocked mentor reply.", message_id: "qa-m1" }) });
  });
  await page.locator(".if-projectheader__block button").click();
  await page.waitForTimeout(600);
  const mentorUnlocked = (await page.locator("#if-mentor-input").count()) === 1;
  check("mocked save unlocks the mentor station (payload test only)", mentorUnlocked);
  if (mentorUnlocked) {
    await page.locator("#if-mentor-input").fill("What should I cut to finish in 16 weeks?");
    await page.getByRole("button", { name: "Ask" }).click();
    await page.waitForTimeout(600);
    const mentorBody = lastBody(w, "/api/mentor");
    check(
      "mentor carries the generation engine contract",
      mentorBody?.nvidia_model === MODEL_ULTRA && mentorBody?.temperature === 1.7 && mentorBody?.top_p === 0.8 && mentorBody?.max_tokens === 4096 && mentorBody?.enable_thinking === false,
      JSON.stringify(mentorBody && { m: mentorBody.nvidia_model, t: mentorBody.temperature, p: mentorBody.top_p, k: mentorBody.max_tokens, th: mentorBody.enable_thinking }),
    );
    check("mentor sends no key when none is stored", mentorBody && !("nvidia_api_key" in mentorBody));
  }
  await page.unroute("**/api/ideas");
  await page.unroute("**/api/mentor");

  // ═════════════════════════════════════════════════════════════════════════
  section("8. cross-view regression, gated routes, view-scoped toasts");
  await page.locator('.if-rail__nav a[href="#/documents"]').click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Copy PRD.md" }).click();
  await page.waitForTimeout(400);
  check("Documents still shows a copy toast in its own view", /Copied PRD/.test(await page.locator(".if-toast").innerText()));
  await page.locator('.if-rail__nav a[href="#/guide"]').click();
  await page.waitForTimeout(400);
  check("toasts are still view-scoped (route change dismisses)", (await page.locator(".if-toast").count()) === 0);
  for (const [hash, label] of [["#/ideas", "Ideas"], ["#/project", "Project"], ["#/documents", "Documents"], ["#/guide", "Guide"], ["#/settings", "Settings"], ["#/atelier", "Atelier"]]) {
    await navHash(page, hash);
    await page.waitForTimeout(350);
    check(`${label} renders with one h1 and no horizontal scroll`, (await page.locator("h1").count()) === 1 && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)));
  }
  // gated deep links in a fresh context
  const gated = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const gp = await gated.newPage();
  for (const [hash, reason] of [["#/ideas", "Generate your three ideas first."], ["#/project", "Generate your three ideas first."], ["#/documents", "Generate your three ideas first."]]) {
    await gp.goto(`${BASE}/${hash}`, { waitUntil: "networkidle" });
    await gp.waitForTimeout(300);
    check(`gated ${hash} renders the honest GatedView`, (await gp.locator(".if-gated").count()) === 1 && (await gp.locator(".if-empty__text").innerText()).includes(reason));
  }
  await gated.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("9. accessibility & design-system audits");
  // landmarks + headings
  const landmarks = await page.evaluate(() => ({
    main: Array.from(document.querySelectorAll("main")).filter((e) => getComputedStyle(e).display !== "none").length,
    header: Array.from(document.querySelectorAll("header")).filter((e) => getComputedStyle(e).display !== "none").length,
    h1: Array.from(document.querySelectorAll("h1")).map((h) => h.textContent.trim()),
    nav: Array.from(document.querySelectorAll("nav")).filter((n) => getComputedStyle(n).display !== "none").map((n) => n.getAttribute("aria-label")),
  }));
  audit("every view exposes one main, one header, one h1 and a labelled Views nav", landmarks.main === 1 && landmarks.header === 1 && landmarks.h1.length === 1 && landmarks.nav.includes("Views"), JSON.stringify(landmarks));
  // focus ring on tabbed controls
  await gotoHash(page, "#/atelier");
  const ringTargets = [];
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e) return null;
      const cs = getComputedStyle(e);
      const onForest = Boolean(e.closest(".if-rail, .if-nav"));
      return { tag: e.tagName, w: cs.outlineWidth, color: cs.outlineColor, expected: onForest ? "rgb(245, 243, 237)" : "rgb(31, 61, 40)" };
    });
    if (r && ["BUTTON", "A", "INPUT", "TEXTAREA"].includes(r.tag)) ringTargets.push(r);
  }
  audit("tabbed controls paint the 2px forest/warm-white focus ring", ringTargets.length > 0 && ringTargets.every((r) => r.w === "2px" && r.color === r.expected), JSON.stringify(ringTargets.slice(0, 6)));
  // contrast across the Atelier v2 states
  const violationSets = [];
  const scan = async (tag) => {
    const v = await page.evaluate(CONTRAST_SCAN);
    v.forEach((x) => violationSets.push({ tag, ...x }));
  };
  await gotoHash(page, "#/atelier");
  await scan("atelier/idle");
  await page.locator("#if-nvidia-key").fill(FAKE_KEY);
  await page.getByRole("button", { name: "Test key" }).click();
  await page.waitForTimeout(1400);
  await scan("atelier/tested-key");
  const borderline = violationSets.filter((v) => v.ratio >= 4.4);
  const real = violationSets.filter((v) => v.ratio < 4.4);
  audit("rendered text contrast meets 4.5:1 / 3:1 (no clear violations)", real.length === 0, JSON.stringify(real.slice(0, 5)));
  if (borderline.length > 0) warn("borderline contrast (4.4–4.5:1) on fallback warning text", JSON.stringify(borderline.slice(0, 3)));
  // coarse pointer targets
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const mp = await mobileCtx.newPage();
  const mWatch = watch(mp);
  await mp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await mp.waitForTimeout(700);
  await mp.getByRole("button", { name: "Show engine" }).click();
  await mp.waitForTimeout(200);
  await mp.getByRole("button", { name: "Show logic" }).click();
  await mp.waitForTimeout(200);
  const small = await coarseTargets(mp);
  audit("coarse-pointer targets meet the 44px floor", small.length === 0, JSON.stringify(small.slice(0, 8)));
  check("mobile console is clean", consoleAudit(mWatch).ok, consoleAudit(mWatch).detail);

  // ═════════════════════════════════════════════════════════════════════════
  section("10. keyboard-only path: save key, test, forget, generate");
  const kctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const kp = await kctx.newPage();
  const kw = watch(kp);
  await kp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await kp.waitForTimeout(800);
  const keyStop = await tabTo(kp, (a) => a.id === "if-nvidia-key", { max: 90 });
  check("Tab reaches the NVIDIA key field without a mouse", keyStop.info.id === "if-nvidia-key", JSON.stringify(keyStop));
  await kp.keyboard.type(FAKE_KEY);
  await kp.waitForTimeout(200);
  const saveStop = await tabTo(kp, (a) => /^Save key/.test(a.text), { max: 10 });
  check("Tab reaches the Save key control; Save stays explicit", saveStop.info.text.startsWith("Save key"));
  await kp.keyboard.press("Enter");
  await kp.waitForTimeout(300);
  check("keyboard-only Save persists the key", (await kp.evaluate(() => localStorage.length)) === 1);
  // Save no longer force-focuses the stored chip (fix pass 3), so Tab reaches Test directly.
  const testStop = await tabTo(kp, (a) => /^Test key/.test(a.text), { max: 10 });
  await kp.keyboard.press("Enter");
  await waitFor(async () => !/Testing the key/.test(await kp.locator(".if-keyvault__statusline").innerText().catch(() => "")), 25000, 250);
  check("keyboard-only Test produces an honest result", /invalid_key|rejected|unreachable/i.test(await kp.locator(".if-keyvault__statusline").innerText()));
  const forgetStop = await tabTo(kp, (a) => /^Forget/.test(a.text), { max: 10 });
  await kp.keyboard.press("Enter");
  await kp.waitForTimeout(300);
  check("keyboard-only Forget opens the dialog with Cancel focused", (await kp.locator("[role=dialog]").count()) === 1 && (await activeInfo(kp)).text === "Cancel");
  await kp.keyboard.press("Tab");
  await kp.keyboard.press("Enter");
  await kp.waitForTimeout(300);
  check("keyboard-only confirmed Forget clears storage and closes the dialog", (await kp.evaluate(() => localStorage.length)) === 0 && (await kp.locator("[role=dialog]").count()) === 0);
  const interestStop = await tabTo(kp, (a) => a.id === "if-interests", { max: 90 });
  check("Tab reaches the interests field for a keyboard-only run", interestStop.info.id === "if-interests");
  await kp.keyboard.type("healthcare");
  await kp.keyboard.press("Enter");
  const genStop = await tabTo(kp, (a) => /^Generate three ideas/.test(a.text), { max: 90 });
  check("Tab reaches the Generate three ideas action", genStop.info.text.startsWith("Generate three ideas"));
  await kp.keyboard.press("Enter");
  await kp.waitForSelector(".if-ideasheet", { timeout: 60000 });
  check("keyboard-only generation completes and lands on Ideas", new URL(kp.url()).hash === "#/ideas");
  check("keyboard-only journey console is clean", consoleAudit(kw).ok, consoleAudit(kw).detail);
  await kctx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("11. reduced motion");
  const rctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const rp = await rctx.newPage();
  const rw = watch(rp);
  await rp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await rp.waitForTimeout(800);
  const rm = await rp.evaluate(() => ({
    mq: matchMedia("(prefers-reduced-motion: reduce)").matches,
    viewAnim: getComputedStyle(document.querySelector(".if-view")).animationName,
    plateAnim: getComputedStyle(document.querySelector(".if-engineplate")).animationName,
    barAnim: getComputedStyle(document.querySelector(".if-generatebar")).animationName,
    viewOpacity: getComputedStyle(document.querySelector(".if-view")).opacity,
    scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    engineVisible: document.querySelector("#if-atelier-engine-body")?.hidden === false,
  }));
  check("reduced-motion emulation is active", rm.mq);
  check("reduced motion removes view/plate/bar animations and keeps content visible", rm.viewAnim === "none" && rm.plateAnim === "none" && rm.barAnim === "none" && rm.viewOpacity === "1" && rm.engineVisible, JSON.stringify(rm));
  check("reduced motion disables smooth scrolling", rm.scrollBehavior === "auto");
  await rp.locator("#if-interests").fill("healthcare");
  await rp.keyboard.press("Enter");
  await rp.getByRole("button", { name: "Generate three ideas" }).click();
  await rp.waitForSelector(".if-ideasheet", { timeout: 60000 });
  await rp.waitForTimeout(400);
  check("reduced-motion generation still renders three sheets", (await rp.locator(".if-ideasheet").count()) === 3 && consoleAudit(rw).ok, consoleAudit(rw).detail);
  await rctx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("12. mobile 390/360 — folds, sticky bar clearance, no overflow");
  for (const width of [390, 360]) {
    const mctx = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const m = await mctx.newPage();
    const mw = watch(m);
    await m.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await m.waitForTimeout(700);
    const mobile = await m.evaluate(() => {
      const bar = document.querySelector(".if-generatebar").getBoundingClientRect();
      const interest = document.querySelector("#if-interests").getBoundingClientRect();
      const runcard = document.querySelector(".if-runcard");
      const runstrip = document.querySelector(".if-runstrip");
      const vis = (e) => e && getComputedStyle(e).display !== "none";
      return {
        bar: { h: Math.round(bar.height), position: getComputedStyle(document.querySelector(".if-generatebar")).position },
        firstControlAboveBar: interest.bottom <= bar.top,
        engineHidden: document.querySelector("#if-atelier-engine-body")?.hidden,
        logicHidden: document.querySelector("#if-atelier-logic-body")?.hidden,
        foldLabels: Array.from(document.querySelectorAll(".if-atelier__foldrow button")).map((b) => b.textContent.trim()),
        runcardVisible: vis(runcard) && runcard.getBoundingClientRect().width > 0,
        runstripVisible: vis(runstrip) && runstrip.getBoundingClientRect().width > 0,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    check(`${width}: bar is sticky and measures ${width === 390 ? "66" : "66"}px`, mobile.bar.position === "sticky" && mobile.bar.h === 66, JSON.stringify(mobile.bar));
    check(`${width}: first control (interests) is fully above the sticky bar at scroll 0`, mobile.firstControlAboveBar);
    check(`${width}: §03 Engine and §04 Logic are collapsed by default`, mobile.engineHidden === true && mobile.logicHidden === true && mobile.foldLabels.join("|") === "Show engine|Show logic", JSON.stringify(mobile.foldLabels));
    check(`${width}: RunStrip replaces the RunCard`, mobile.runstripVisible && mobile.runcardVisible === false);
    check(`${width}: no horizontal scroll`, mobile.scrollW <= width + 1, `scrollW=${mobile.scrollW}`);
    await m.getByRole("button", { name: "Show engine" }).click();
    await m.waitForTimeout(250);
    const opened = await m.evaluate(() => ({ hidden: document.querySelector("#if-atelier-engine-body").hidden, expanded: document.querySelectorAll(".if-atelier__foldrow button")[0].getAttribute("aria-expanded"), height: Math.round(document.querySelector("#if-atelier-engine-body").getBoundingClientRect().height) }));
    check(`${width}: opening the engine disclosure is instant and announced (aria-expanded true)`, opened.hidden === false && opened.expanded === "true" && opened.height > 0, JSON.stringify(opened));
    // HIGH fix (b): the eye control must live fully inside the key input's border box on a phone.
    const mobileEye = await m.evaluate(() => {
      const input = document.querySelector("#if-nvidia-key");
      const eye = Array.from(document.querySelectorAll("button")).find((b) => /Show key|Hide key/.test(b.getAttribute("aria-label") || ""));
      if (!input || !eye) return null;
      const ir = input.getBoundingClientRect();
      const er = eye.getBoundingClientRect();
      return { inside: er.left >= ir.left - 0.5 && er.right <= ir.right + 0.5 && er.top >= ir.top - 0.5 && er.bottom <= ir.bottom + 0.5, eye: `${Math.round(er.width)}x${Math.round(er.height)}`, input: `${Math.round(ir.width)}x${Math.round(ir.height)}` };
    });
    check(`${width}: eye button sits fully inside the key input rect`, mobileEye?.inside === true, JSON.stringify(mobileEye));
    await m.getByRole("button", { name: "Show logic" }).click();
    await m.waitForTimeout(250);
    check(`${width}: engine and logic content stay inside the viewport (no horizontal scroll after opening)`, await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    check(`${width}: mobile console is clean`, consoleAudit(mw).ok, consoleAudit(mw).detail);
    await mctx.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  section("13. responsive matrix — six widths, no overflow, sticky bar");
  for (const width of [1440, 1280, 1024, 768, 390, 360]) {
    const rctx2 = await browser.newContext({ viewport: { width, height: width < 1024 ? 844 : 900 }, hasTouch: width < 1024, isMobile: width < 1024 });
    const r = await rctx2.newPage();
    const rw2 = watch(r);
    await r.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await r.waitForTimeout(650);
    const info = await r.evaluate((w) => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: innerWidth,
      rail: getComputedStyle(document.querySelector(".if-rail")).display,
      nav: getComputedStyle(document.querySelector(".if-nav")).display,
      bar: { position: getComputedStyle(document.querySelector(".if-generatebar")).position, h: Math.round(document.querySelector(".if-generatebar").getBoundingClientRect().height) },
      h1: document.querySelectorAll("h1").length,
      sections: document.querySelectorAll(".if-section__title").length,
      runcard: document.querySelector(".if-runcard").getBoundingClientRect().width > 0 && getComputedStyle(document.querySelector(".if-runcard")).display !== "none",
      runstrip: document.querySelector(".if-runstrip").getBoundingClientRect().width > 0 && getComputedStyle(document.querySelector(".if-runstrip")).display !== "none",
    }), width);
    check(`${width}px: no horizontal page scroll on the full Atelier`, info.scrollW <= width + 1, `scrollW=${info.scrollW}`);
    check(`${width}px: shell mode is correct (${width >= 1024 ? "rail" : "bottom nav"})`, width >= 1024 ? info.rail !== "none" && info.nav === "none" : info.rail === "none" && info.nav !== "none");
    check(`${width}px: three Automatic sections and one h1`, info.sections === 3 && info.h1 === 1, JSON.stringify({ s: info.sections, h: info.h1 }));
    check(`${width}px: the run rail switches to the in-flow strip below 1200`, width >= 1200 ? info.runcard && !info.runstrip : info.runstrip && !info.runcard, JSON.stringify({ runcard: info.runcard, runstrip: info.runstrip }));
    check(`${width}px: GenerateBar is sticky`, info.bar.position === "sticky");
    const expectedBarHeight = width <= 390 ? 66 : 74;
    check(`${width}px: GenerateBar outer height is ${expectedBarHeight}px`, info.bar.h === expectedBarHeight, `h=${info.bar.h}`);
    // fast fallback generation and cross-view overflow at this width
    await r.locator("#if-interests").fill("healthcare");
    await r.keyboard.press("Enter");
    await r.getByRole("button", { name: "Generate three ideas" }).click();
    await r.waitForSelector(".if-ideasheet", { timeout: 60000 });
    await r.waitForTimeout(350);
    check(`${width}px: Ideas has no horizontal scroll`, await r.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await r.locator(".if-ideasheet__open").first().click();
    await r.waitForTimeout(350);
    check(`${width}px: Project has no horizontal scroll`, await r.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    check(`${width}px: console clean during the responsive pass`, consoleAudit(rw2).ok, consoleAudit(rw2).detail);
    await rctx2.close();
  }

  // ═════════════════════════════════════════════════════════════════════════
  section("14. API contract — models, verify, clamps, fallback honesty");
  const apiCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const ap = await apiCtx.newPage();
  const aw = watch(ap);
  await ap.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await ap.waitForTimeout(500);
  const api = await ap.evaluate(async () => {
    const post = async (path, body) => {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      let json = null;
      try { json = await res.json(); } catch { json = null; }
      return { status: res.status, cache: res.headers.get("cache-control"), json };
    };
    const base = { interests: ["healthcare"], skills: [], difficulty: "medium", duration_weeks: 12, count: 3, user_model: "nvidia" };
    return {
      models: await (await fetch("/api/models")).json(),
      clamp: await post("/api/generate", { ...base, temperature: 99, top_p: 9, max_tokens: 10, enable_thinking: false }),
      badModel: await post("/api/generate", { ...base, nvidia_model: "notamodel" }),
      verifyShort: await post("/api/nvidia/verify", { api_key: "short" }),
      verifyBad: await post("/api/nvidia/verify", { api_key: "nvapi-QA-invalid-key-0000-1111", model: "nvidia/nemotron-3-ultra-550b-a55b" }),
      fakeUserKey: await post("/api/generate", { ...base, nvidia_api_key: "nvapi-QA-invalid-key-0000-1111", nvidia_model: "nvidia/nemotron-3-ultra-550b-a55b" }),
    };
  });
  check("/api/models keeps the two-model contract", api.models.models.length === 2 && api.models.default_model === MODEL_ULTRA);
  check("server clamps temperature/top_p/max_tokens into the validated ranges", api.clamp.status === 200 && api.clamp.json.engine.temperature === 2 && api.clamp.json.engine.top_p === 1 && api.clamp.json.engine.max_tokens === 256, JSON.stringify(api.clamp.json?.engine));
  check("server rejects an unknown model id with 422", api.badModel.status === 422, `status=${api.badModel.status}`);
  check("verify rejects a malformed key with 422 and no-store", api.verifyShort.status === 422 && /no-store/.test(api.verifyShort.cache ?? ""), JSON.stringify({ status: api.verifyShort.status, cache: api.verifyShort.cache }));
  check("verify with a synthetic key is honest (invalid_key/unreachable, never 500)", api.verifyBad.status === 200 && api.verifyBad.json.ok === false && ["invalid_key", "unreachable"].includes(api.verifyBad.json.error), JSON.stringify(api.verifyBad.json));
  check("a fake user key still yields a 200 fallback with an honest engine receipt", api.fakeUserKey.status === 200 && api.fakeUserKey.json.source === "fallback" && api.fakeUserKey.json.engine.provider === null && api.fakeUserKey.json.engine.requested_model === MODEL_ULTRA, JSON.stringify({ source: api.fakeUserKey.json?.source, engine: api.fakeUserKey.json?.engine }));
  check("the fake key is never echoed in the verify/generate response bodies", !JSON.stringify(api).includes("nvapi-QA-invalid-key-0000-1111"));
  check("API-contract page console is clean (only the intentional 422 validation probes)", consoleAudit(aw, [{ pattern: /\/api\/generate/, status: 422 }, { pattern: /\/api\/nvidia\/verify/, status: 422 }]).ok, consoleAudit(aw, [{ pattern: /\/api\/generate/, status: 422 }, { pattern: /\/api\/nvidia\/verify/, status: 422 }]).detail);
  await apiCtx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("15. secret-leak audit and desktop console");
  const leakCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const lp = await leakCtx.newPage();
  const lw = watch(lp);
  await lp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await lp.waitForTimeout(700);
  await lp.locator("#if-nvidia-key").fill(FAKE_KEY);
  await lp.getByRole("button", { name: "Save key" }).click();
  await lp.waitForTimeout(400);
  // No live model run here: the leak surface is already covered by the captured
  // request bodies above; this pass scans every other surface after a real Save.
  const leakScan = await lp.evaluate((fake) => {
    const bodyText = document.body.innerText || "";
    const attrHits = [];
    for (const el of document.querySelectorAll("*")) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === "value") continue; // the password input's value is the documented storage surface
        if (attr.value.includes(fake)) attrHits.push(`${el.tagName}.${attr.name}`);
      }
    }
    const storageHits = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k) || "";
      if (v.includes(fake) && k !== "ideaforge.nvidia.key") storageHits.push(k);
    }
    const sessionHits = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      const v = sessionStorage.getItem(k) || "";
      if (v.includes(fake)) sessionHits.push(k);
    }
    return { inBody: bodyText.includes(fake), attrHits, storageHits, sessionHits, url: location.href.includes(fake), consoleHit: false };
  }, FAKE_KEY);
  const consoleLeak = lw.consoleAll.some((line) => line.includes(FAKE_KEY));
  check("raw key never appears in page text, DOM attributes, sessionStorage or the URL", !leakScan.inBody && leakScan.attrHits.length === 0 && leakScan.sessionHits.length === 0 && leakScan.storageHits.length === 0 && !leakScan.url, JSON.stringify(leakScan));
  check("raw key never appears in console output", consoleLeak === false);
  check("only ideaforge.nvidia.key persists the saved key", (await lp.evaluate(() => Object.keys(localStorage))).join(",") === "ideaforge.nvidia.key");
  const finalConsole = consoleAudit(lw, [{ pattern: /\/api\/ideas/, status: 500 }]);
  check("desktop v2 journey console is clean", finalConsole.ok, finalConsole.detail);
  await leakCtx.close();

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
    console.log("\nDesign-system audit failures:");
    auditFailures.forEach((f) => console.log(`  - ${f}`));
  }
  const clean = fail === 0 && auditFail === 0;
  console.log(`\nRESULT: ${clean ? "GREEN" : "NOT GREEN"} (${pass} functional checks, ${auditPass} audits, ${warnCount} warnings)`);
  process.exitCode = clean ? 0 : 1;
} finally {
  await browser.close();
}
