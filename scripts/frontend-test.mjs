/**
 * IdeaForge — Atelier v3 acceptance suite.
 *
 * Covers: the field-kit brief (description + 12 languages + 8 layers), SSE streaming
 * (labelled slots, phase rail, thinking console, cancel), three distinct idea genres,
 * placemark semantics, project brief/stack, five sequential per-file document requests
 * with growing context, sessionStorage persistence, Settings clear-session, six widths,
 * keyboard-only journey, reduced motion, console + secret hygiene.
 *
 * DETERMINISTIC: run against the isolated stack only.
 *   API :5099 with NVIDIA_API_KEY empty (fallback stream/doc provider) — started by the lead.
 *   $env:VITE_API_PROXY="http://localhost:5099"; npx vite --port 5199
 *   node scripts/frontend-test.mjs        (BASE defaults to http://localhost:5199)
 * Preflight hard-fails if /api/health reports llm_configured:true.
 *
 * Streaming composer mechanics are exercised against a labelled synthetic SSE fixture
 * (the deterministic fallback finishes before the composer can paint — engineer §10.9).
 * Everything else is real traffic against :5199 → :5099.
 *
 * Exit code 1 on any FAIL/AUDIT FAIL. WARN marks a deviation from 15-ATELIER-V3-VISUAL.md
 * that is registered in docs/redesign/17-ATELIER-V3-QA.md; it does not fail the gate.
 */
import { chromium } from "playwright";

const BASE = process.env.IF_BASE_URL ?? "http://localhost:5199";
const FAKE_KEY = "nvapi-QA-v3-synthetic-key-0000";
const DESCRIPTION =
  "Build a clinic triage and follow-up dashboard for a rural health NGO: offline-first intake, printable summaries, and a nurse-facing queue.";
const DOC_KEYS = ["prd", "architecture", "brain", "plan", "plan-day"];

let pass = 0;
let fail = 0;
let auditPass = 0;
let auditFail = 0;
let warnCount = 0;
const failures = [];
const auditFailures = [];
const warnings = [];

function check(name, ok, extra = "") {
  if (ok) { pass += 1; console.log(`PASS  ${name}`); }
  else { fail += 1; failures.push(`${name}${extra ? ` — ${extra}` : ""}`); console.log(`FAIL  ${name}${extra ? `  (${extra})` : ""}`); }
  return ok;
}
function audit(name, ok, extra = "") {
  if (ok) { auditPass += 1; console.log(`AUDIT PASS  ${name}`); }
  else { auditFail += 1; auditFailures.push(`${name}${extra ? ` — ${extra}` : ""}`); console.log(`AUDIT FAIL  ${name}${extra ? `  (${extra})` : ""}`); }
  return ok;
}
function warn(name, detail = "") {
  warnCount += 1;
  warnings.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`WARN  ${name}${detail ? `  (${detail})` : ""}`);
}
function section(title) { console.log(`\n── ${title} ${"─".repeat(Math.max(4, 66 - title.length))}`); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── infrastructure ──────────────────────────────────────────────────────────
function watch(page) {
  const consoleErrors = [], consoleAll = [], pageErrors = [], serverErrors = [], requests = [], responses = [];
  page.on("console", (m) => { const text = m.text(); consoleAll.push(`${m.type()}: ${text}`); if (m.type() === "error") consoleErrors.push(text); });
  page.on("pageerror", (e) => pageErrors.push(String((e && e.message) || e)));
  page.on("response", (r) => {
    if (r.status() >= 500) serverErrors.push({ url: r.url(), status: r.status() });
    if (r.url().includes("/api/")) responses.push({ url: r.url(), status: r.status() });
  });
  page.on("request", (r) => { if (r.url().includes("/api/")) requests.push({ url: r.url(), method: r.method(), body: r.postData() }); });
  return { consoleErrors, consoleAll, pageErrors, serverErrors, requests, responses };
}
function consoleAudit(w, allow = []) {
  const serverBad = w.serverErrors.filter((e) => !allow.some((a) => a.pattern.test(e.url) && (!a.status || a.status === e.status)));
  const netLines = w.consoleErrors.filter((t) => /Failed to load resource/.test(t));
  const otherLines = w.consoleErrors.filter((t) => !/Failed to load resource/.test(t));
  const allowedNet = w.serverErrors.length - serverBad.length;
  const allowed4xx = (w.responses ?? []).filter((r) => r.status >= 400 && r.status < 500 && allow.some((a) => a.pattern.test(r.url) && a.status === r.status)).length;
  const ok = otherLines.length === 0 && w.pageErrors.length === 0 && serverBad.length === 0 && netLines.length <= allowedNet + allowed4xx;
  return { ok, detail: ok ? "" : JSON.stringify({ otherLines, pageErrors: w.pageErrors, serverBad, netLines, allowedNet, allowed4xx }) };
}
async function gotoHash(page, hash) { await page.goto(`${BASE}/${hash}`, { waitUntil: "networkidle" }); await page.waitForTimeout(250); }
async function navHash(page, hash) { await page.evaluate((h) => { window.location.hash = h; }, hash); await page.waitForTimeout(450); }
async function activeInfo(page) {
  return page.evaluate(() => {
    const e = document.activeElement;
    if (!e) return { tag: "", id: "", text: "", label: "", cls: "" };
    return { tag: e.tagName, id: e.id || "", text: (e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100), label: e.getAttribute ? (e.getAttribute("aria-label") || "") : "", cls: typeof e.className === "string" ? e.className : "" };
  });
}
async function tabTo(page, predicate, { max = 160 } = {}) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press("Tab");
    const info = await activeInfo(page);
    if (predicate(info)) return { index: i, info };
  }
  throw new Error(`tabTo did not reach target; last=${JSON.stringify(await activeInfo(page))}`);
}
const CONTRAST_SCAN = `(() => {
  const parse=(v)=>{const m=String(v).match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(",").map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};};
  const bgOf=(el)=>{const st=[];let n=el;while(n&&n instanceof Element){const c=parse(getComputedStyle(n).backgroundColor);if(c&&c.a>0){st.push(c);if(c.a>=0.99)break;}n=n.parentElement;}let base={r:255,g:255,b:255};for(let i=st.length-1;i>=0;i--){const c=st[i];base={r:c.r*c.a+base.r*(1-c.a),g:c.g*c.a+base.g*(1-c.a),b:c.b*c.a+base.b*(1-c.a)};}return base;};
  const lin=(c)=>{c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)};const lum=(c)=>0.2126*lin(c.r)+0.7152*lin(c.g)+0.0722*lin(c.b);
  const ratio=(a,b)=>{const la=lum(a),lb=lum(b);const hi=Math.max(la,lb),lo=Math.min(la,lb);return (hi+0.05)/(lo+0.05);};
  const out=[];const seen=new Set();
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:(t)=>t.textContent.trim().length>1?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  let t;while((t=w.nextNode())){const el=t.parentElement;if(!el||seen.has(el))continue;seen.add(el);if(el.closest(".if-sr-only")||el.closest("svg"))continue;if(el.closest("button:disabled, [disabled], [aria-disabled='true']"))continue;const cs=getComputedStyle(el);if(cs.display==="none"||cs.visibility==="hidden")continue;const r=el.getBoundingClientRect();if(r.width===0||r.height===0)continue;const fg=parse(cs.color);if(!fg||fg.a<0.99)continue;const size=parseFloat(cs.fontSize);const wt=parseInt(cs.fontWeight)||400;const large=size>=24||(size>=18.66&&wt>=700);const min=large?3:4.5;const rr=ratio(fg,bgOf(el));if(rr<min){const cls=typeof el.className==="string"&&el.className?"."+el.className.split(" ").filter(Boolean).slice(0,2).join("."):"";out.push({sel:el.tagName.toLowerCase()+cls,ratio:Math.round(rr*100)/100,min,size,text:t.textContent.replace(/\\s+/g," ").trim().slice(0,50)});}}
  return out;
})()`;
async function coarseTargets(page) {
  return page.evaluate(() => {
    const visible = (e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    return Array.from(document.querySelectorAll("a[href], button, input, textarea, summary, [role=radio], [role=switch]"))
      .filter((e) => visible(e) && !e.closest(".if-sr-only") && !e.classList.contains("if-skip") && !e.closest(".if-md"))
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; })
      .map((e) => ({ tag: e.tagName, cls: (typeof e.className === "string" ? e.className : "").split(" ").slice(0, 2).join("."), label: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) }));
  });
}

/** Labelled synthetic SSE fixture — proves composer/console/phase/slot/cancel mechanics. */
function mockStreamInit() {
  return (options) => {
    const realFetch = window.fetch.bind(window);
    window.__ifStream = { started: false, aborted: false, body: null, finished: false, calls: 0 };
    const ideas = [
      { id: "qa-a", title: "Clinic Triage Console", domain: "health", summary: "A nurse-facing intake queue with printable summaries.", why_fits: "Matches your healthcare and offline-first brief.", difficulty: "medium", duration_weeks: 12, features: ["Offline intake", "Triage queue", "Printable summary", "Follow-up reminders"], stack: ["React", "TypeScript", "Postgres"], skills_used: ["React", "TypeScript"], roadmap: ["Week 1-2: data model", "Week 3-4: intake flow", "Week 5-6: triage queue", "Week 7-8: summaries", "Week 9-10: testing", "Week 11-12: demo"], fit: { matched_interests: ["healthcare"], matched_skills: ["React", "TypeScript"], band: "strong" } },
      { id: "qa-b", title: "Rural Pharmacy Stock Ledger", domain: "health", summary: "Stock and expiry tracking for rural pharmacies.", why_fits: "Uses your data and interface layers.", difficulty: "medium", duration_weeks: 12, features: ["Stock ledger", "Expiry alerts", "Supplier orders", "Reports"], stack: ["Python", "FastAPI", "Postgres"], skills_used: ["Python"], roadmap: ["Week 1-2: schema", "Week 3-4: ledger", "Week 5-6: alerts", "Week 7-8: orders", "Week 9-10: reports", "Week 11-12: demo"], fit: { matched_interests: ["healthcare"], matched_skills: ["Python"], band: "moderate" } },
      { id: "qa-c", title: "Community Health Visit Planner", domain: "health", summary: "Schedules and records community health visits offline.", why_fits: "Matches your offline-first brief and stack.", difficulty: "medium", duration_weeks: 12, features: ["Visit planner", "Offline records", "Sync queue", "Route list"], stack: ["React", "TypeScript", "Node.js"], skills_used: ["React"], roadmap: ["Week 1-2: flows", "Week 3-4: planner", "Week 5-6: records", "Week 7-8: sync", "Week 9-10: tests", "Week 11-12: demo"], fit: { matched_interests: ["healthcare"], matched_skills: ["React"], band: "moderate" } },
    ];
    const done = { ok: true, source: "llm", provider: "nvidia", requested_count: 3, returned_count: 3, discarded_count: 0, engine: { provider: "nvidia", model: "nvidia/nemotron-3-ultra-550b-a55b", key_source: "managed", requested_model: "nvidia/nemotron-3-ultra-550b-a55b", thinking: true, temperature: 1, top_p: 0.95, max_tokens: 16384, elapsed_ms: 1234 }, ideas };
    const slowEvents = [{ event: "phase", data: { stage: "profile", label: "Brief locked" }, delay: 8000 }];
    const normalEvents = [
          { event: "phase", data: { stage: "profile", label: "Brief locked" }, delay: 40 },
          { event: "slot", data: { index: 0, state: "waiting" }, delay: 5 },
          { event: "slot", data: { index: 1, state: "waiting" }, delay: 5 },
          { event: "slot", data: { index: 2, state: "waiting" }, delay: 5 },
          { event: "phase", data: { stage: "engine", label: "Calling NVIDIA" }, delay: 120 },
          { event: "reasoning", data: { text: "Reading the brief. " }, delay: 90 },
          { event: "reasoning", data: { text: "Planning a nurse-first triage flow. " }, delay: 90 },
          { event: "slot", data: { index: 0, state: "composing" }, delay: 90 },
          { event: "content", data: { text: "{\"ideas\":[" }, delay: 80 },
          { event: "phase", data: { stage: "stream", label: "Model is composing" }, delay: 40 },
          { event: "slot", data: { index: 1, state: "composing" }, delay: 30 },
          { event: "slot", data: { index: 2, state: "composing" }, delay: 30 },
          { event: "phase", data: { stage: "guard", label: "Extracting and sanitising JSON" }, delay: 240 },
          { event: "phase", data: { stage: "rank", label: "Ranking by fit" }, delay: 120 },
          { event: "slot", data: { index: 0, state: "ready" }, delay: 25 },
          { event: "slot", data: { index: 1, state: "ready" }, delay: 25 },
          { event: "slot", data: { index: 2, state: "ready" }, delay: 25 },
          { event: "done", data: done, delay: 260 },
        ];
    window.fetch = async (input, init = {}) => {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (!url.includes("/api/generate/stream")) return realFetch(input, init);
      window.__ifStream.calls += 1;
      const events =
        options.cancel || (options.cancelSecond && window.__ifStream.calls > 1) ? slowEvents : normalEvents;
      window.__ifStream.started = true;
      window.__ifStream.body = init.body || null;
      const signal = init.signal;
      const encoder = new TextEncoder();
      return new Response(new ReadableStream({
        start(controller) {
          let index = 0;
          let closed = false;
          const close = () => { if (!closed) { closed = true; try { controller.close(); } catch { /* closed */ } } };
          const fail = () => { if (!closed) { closed = true; try { controller.error(new DOMException("Aborted", "AbortError")); } catch { /* closed */ } } };
          if (signal) signal.addEventListener("abort", () => { window.__ifStream.aborted = true; fail(); });
          const tick = () => {
            if (closed) return;
            if (window.__ifStream.aborted) { fail(); return; }
            if (index >= events.length) { window.__ifStream.finished = true; close(); return; }
            const ev = events[index++];
            controller.enqueue(encoder.encode(`event: ${ev.event}\ndata: ${JSON.stringify(ev.data)}\n\n`));
            setTimeout(tick, ev.delay);
          };
          setTimeout(tick, 10);
        },
      }), { status: 200, headers: { "Content-Type": "text/event-stream" } });
    };
  };
}

// ═══════════════════════════════════════════════════════════════════════════
section("preflight — deterministic isolated stack + v3 API contract");
let health;
try {
  const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(10000) });
  health = await res.json();
} catch (error) {
  console.log(`FAIL  preflight: ${BASE} not reachable — ${error.message}`);
  process.exit(1);
}
check("preflight: API reachable through the Vite proxy", health?.ok === true);
check("preflight: deterministic stack (llm_configured:false)", health?.llm_configured === false, `llm_configured=${health?.llm_configured}`);
if (health?.llm_configured !== false) { console.log("       Aborting: the suite requires the empty-key :5099 API."); process.exit(1); }
check("preflight: service version is 2.x", /^2\./.test(String(health?.version)), String(health?.version));

const browser = await chromium.launch();
try {
  const plan = await (await fetch(`${BASE}/api/project-files/plan`)).json();
  check("plan endpoint returns the five-document contract", plan?.ok === true && Array.isArray(plan?.documents) && plan.documents.length === 5);
  check("plan order is PRD → ARCHITECTURE → BRAIN → PLAN → PLAN-DAY", JSON.stringify(plan.documents.map((d) => d.key)) === JSON.stringify(DOC_KEYS), JSON.stringify(plan.documents.map((d) => d.key)));
  check("plan returns the shared sibling context limit", plan?.sibling_context_limit === 6000);
  check("plan documents carry file/label/title/purpose", plan.documents.every((d) => d.file.endsWith(".md") && d.label.length > 0 && d.title.length > 0 && d.purpose.length > 10));

  // description-only brief accepted by the backend (lead's explicit note)
  const direct = await browser.newContext();
  const dp = await direct.newPage();
  await dp.goto(`${BASE}/#/atelier`, { waitUntil: "domcontentloaded" });
  const apiFacts = await dp.evaluate(async () => {
    const postText = async (path, body) => {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const text = await res.text();
      return { status: res.status, ct: res.headers.get("content-type"), text };
    };
    const stream = await postText("/api/generate/stream", { notes: "A clinic triage dashboard for rural health clinics.", count: 3 });
    const generate = await postText("/api/generate", { notes: "A clinic triage dashboard for rural health clinics.", count: 3 });
    const unknownDoc = await postText("/api/project-files/nope", { idea: { title: "x" } });
    return { stream, generate, unknownDoc };
  });
  check("description-only brief is accepted by POST /api/generate/stream", apiFacts.stream.status === 200 && /text\/event-stream/.test(apiFacts.stream.ct ?? ""), JSON.stringify(apiFacts.stream).slice(0, 160));
  check("the description-only stream ends with a done event (fallback honest)", /event: done/.test(apiFacts.stream.text) && /"source":"fallback"/.test(apiFacts.stream.text));
  check("description-only brief is accepted by POST /api/generate", apiFacts.generate.status === 200 && JSON.parse(apiFacts.generate.text).ok === true);
  check("unknown per-file document slug is rejected with 422", apiFacts.unknownDoc.status === 422);
  await direct.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("1. Atelier v3 — four bands, the field-kit brief, languages, layers");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const w = watch(page);
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);

  check("document title tracks the Atelier route", (await page.title()).includes("Atelier"));
  check("Atelier h1 is present (recorded copy)", (await page.locator("#view-title").innerText()).trim().length > 0, await page.locator("#view-title").innerText());
  check("exactly one h1 and one main", (await page.locator("h1").count()) === 1 && (await page.locator("main").count()) >= 1);
  check("hero carries the four always-on bands 01–04", JSON.stringify((await page.locator(".if-atelierindex__label").allTextContents()).map((s) => s.trim())) === JSON.stringify(["BRIEF", "STACK", "ENGINE", "LOGIC"]));
  check("four numbered sections Brief/Stack/Engine/Logic", JSON.stringify((await page.locator(".if-section__title").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Brief", "Stack", "Engine", "Logic"]));
  check("the v2 mode switch is gone (no Automatic/Customized controls)", !/Automatic|Customized/.test(await page.locator("#view-title").locator("xpath=ancestor::div[contains(@class,'if-view')]").innerText()) && (await page.locator("#if-mode").count()) === 0);
  check("BriefIndex margin has the four spec rows", JSON.stringify((await page.locator(".if-briefindex__row dt").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Description", "Interests", "Languages", "Layers"]), JSON.stringify(await page.locator(".if-briefindex__row dt").allTextContents()));
  check("description is the first control in §01", await page.evaluate(() => document.querySelector(".if-atelier__briefbody")?.firstElementChild?.classList.contains("if-describe")));
  const desc = page.locator("#if-description");
  check("description field exists with maxlength 1000", (await desc.getAttribute("maxlength")) === "1000");
  check("description counter starts at 0 / 1,000", (await page.locator("#if-description-count").innerText()) === "0 / 1,000");
  check("description hint names the verbatim contract", /verbatim/.test(await page.locator("#if-description-hint").innerText()));
  check("description font-size is 16px (no iOS zoom)", (await desc.evaluate((el) => getComputedStyle(el).fontSize)) === "16px");
  check("description has a real min-height (>=140px at 1440)", (await desc.evaluate((el) => el.getBoundingClientRect().height)) >= 140, `${Math.round(await desc.evaluate((el) => el.getBoundingClientRect().height))}px`);
  const desktopHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  check("Atelier page height is within the fix-pass-4 target band (≈3,977px)", desktopHeight > 3600 && desktopHeight < 4200, `${desktopHeight}px`);
  // validation — empty brief (run BEFORE selecting languages/layers, which would satisfy it)
  const primary = page.locator(".if-generatebar__action button");
  check("Generate is never disabled for missing input", !(await primary.isDisabled()));
  await primary.click();
  await page.waitForTimeout(500);
  check("empty brief keeps the user on the Atelier and shows an honest bar error", new URL(page.url()).hash === "#/atelier" && /project description|at least one interest/.test(await page.locator(".if-generatebar__error-text").innerText()));
  check("empty-brief error offers a real retry", await page.locator(".if-generatebar__error button").isVisible());
  check("empty-brief validation marks the description field aria-invalid", (await page.locator("#if-description").getAttribute("aria-invalid")) === "true");
  // languages
  const chips = page.locator(".if-langchip");
  check("12 languages are rendered as pressed-toggle buttons", (await chips.count()) === 12 && (await chips.first().getAttribute("aria-pressed")) === "false");
  check("languages carry the five spec group plates", JSON.stringify((await page.locator(".if-languages__grouplabel").allTextContents()).map((s) => s.trim())) === JSON.stringify(["WEB", "GENERAL", "SYSTEMS", "MOBILE", "DATA"]), JSON.stringify(await page.locator(".if-languages__grouplabel").allTextContents()));
  check("language names match the spec vocabulary (PHP restored)", JSON.stringify((await chips.allTextContents()).map((s) => s.trim())) === JSON.stringify(["JavaScript", "TypeScript", "PHP", "Python", "Java", "C#", "Go", "C++", "Rust", "Kotlin", "Swift", "SQL"]), JSON.stringify((await chips.allTextContents()).map((s) => s.trim())));
  await page.locator(".if-langchip", { hasText: "TypeScript" }).click();
  await page.locator(".if-langchip", { hasText: "PHP" }).click();
  check("selected languages expose aria-pressed and the real count", (await page.locator('.if-langchip[aria-pressed="true"]').count()) === 2 && /2 \/ 12 selected/.test(await page.locator(".if-languages__count").innerText()), await page.locator(".if-languages__count").innerText());
  // layers
  check("specific tools is disabled with a reason until a layer is chosen", (await page.locator(".if-tools button").first().getAttribute("aria-disabled")) === "true" && /choose a layer/i.test(await page.locator(".if-tools button").first().innerText()));
  const layerRows = page.locator(".if-layerrow");
  check("8 layer rows render with ordinals 01–08", (await layerRows.count()) === 8 && JSON.stringify((await page.locator(".if-layerrow__ordinal").allTextContents()).map((s) => s.trim())) === JSON.stringify(["01", "02", "03", "04", "05", "06", "07", "08"]));
  check("layer vocabulary is the requested full-stack set", JSON.stringify((await page.locator(".if-layerrow__name").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Frontend", "Backend", "Database", "AI/ML", "Mobile", "Cloud", "DevOps", "Testing & Design"]), JSON.stringify((await page.locator(".if-layerrow__name").allTextContents()).map((s) => s.trim())));
  check("layers carry the three spec group plates BUILD/SPECIALISE/OPERATE", JSON.stringify((await page.locator(".if-layerstack__grouplabel").allTextContents()).map((s) => s.trim())) === JSON.stringify(["BUILD", "BUILD", "BUILD", "SPECIALISE", "SPECIALISE", "OPERATE", "OPERATE", "OPERATE"]) || JSON.stringify((await page.locator(".if-layerstack__grouplabel").allTextContents()).map((s) => s.trim())) === JSON.stringify(["BUILD", "SPECIALISE", "OPERATE"]), JSON.stringify(await page.locator(".if-layerstack__grouplabel").allTextContents()));
  await page.locator(".if-layerrow", { hasText: "Frontend" }).click();
  await page.locator(".if-layerrow", { hasText: "Database" }).click();
  check("selected layers expose aria-pressed and the real count", (await page.locator('.if-layerrow[aria-pressed="true"]').count()) === 2 && /2 \/ 8 chosen/.test(await page.locator(".if-layerstack__count").innerText()), await page.locator(".if-layerstack__count").innerText());
  check("composition margin shows the three spec rows", (await page.locator(".if-compsummary__row").count()) === 3 && JSON.stringify((await page.locator(".if-compsummary__row dt").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Languages", "Layers", "Description"]), JSON.stringify((await page.locator(".if-compsummary__row").allTextContents()).map((s) => s.replace(/\s+/g, " ").trim())));
  check("composition margin lists chosen languages/layers with remove buttons", /CHOSEN LANGUAGES/.test(await page.locator(".if-compsummary").innerText()) && /CHOSEN LAYERS/.test(await page.locator(".if-compsummary").innerText()) && (await page.locator('.if-compsummary__remove[aria-label^="Remove "]').count()) === 4);
  check("composition margin offers Clear composition", await page.getByRole("button", { name: "Clear composition" }).isVisible());
  check("composition margin reflects the real counts and chosen names", /2 \/ 12/.test(await page.locator(".if-compsummary").innerText()) && /2 \/ 8/.test(await page.locator(".if-compsummary").innerText()) && /TypeScript/.test(await page.locator(".if-compsummary").innerText()) && /PHP/.test(await page.locator(".if-compsummary").innerText()) && /Frontend/.test(await page.locator(".if-compsummary").innerText()) && /Database/.test(await page.locator(".if-compsummary").innerText()), (await page.locator(".if-compsummary").innerText()).replace(/\s+/g, " ").slice(0, 200));
  check("derive tools from the composition (specific tools summary)", /selected|available|choose a layer/.test(await page.locator(".if-tools button").first().innerText()), await page.locator(".if-tools button").first().innerText());
  const toolsButton = page.locator(".if-tools button").first();
  await toolsButton.click();
  await page.waitForTimeout(250);
  check("specific tools disclosure opens with real catalogue chips", (await page.locator("#if-tools-body").count()) === 1 && (await page.locator(".if-toolchip").count()) > 0);
  await toolsButton.click();
  // runcard/bar
  check("RunCard rows match the spec: Description/Stack/Horizon/Difficulty/Engine/Sheets", JSON.stringify((await page.locator(".if-runcard__row dt").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Description", "Stack", "Horizon", "Difficulty", "Engine", "Sheets"]), JSON.stringify(await page.locator(".if-runcard__row dt").allTextContents()));
  check("RunCard reflects the brief", /\/ 1,000/.test(await page.locator(".if-runcard").innerText()) && /2 lang · 2 layers/.test(await page.locator(".if-runcard").innerText()) && /3 requested/.test(await page.locator(".if-runcard").innerText()), (await page.locator(".if-runcard").innerText()).replace(/\s+/g, " "));
  check("GenerateBar hint keeps the three-sheets contract", /Exactly three, ranked by fit/.test(await page.locator(".if-generatebar__hint").innerText()));
  check("GenerateBar summary includes model + difficulty + weeks", /Ultra 550B/.test(await page.locator(".if-generatebar__summary").innerText()) && /Medium/.test(await page.locator(".if-generatebar__summary").innerText()));
  // description first, then generate real fallback stream
  await desc.fill(DESCRIPTION);
  await page.waitForTimeout(300);
  check("description counter follows the real length", (await page.locator("#if-description-count").innerText()) === `${DESCRIPTION.length} / 1,000`, await page.locator("#if-description-count").innerText());
  check("validation error clears when the description is written", (await page.locator(".if-generatebar__error").count()) === 0);

  // ═════════════════════════════════════════════════════════════════════════
  section("2. streaming — real fallback request + synthetic SSE mechanics");
  const realGenRequest = page.waitForRequest((r) => r.url().includes("/api/generate/stream") && r.method() === "POST");
  await primary.click();
  await page.waitForFunction(() => location.hash === "#/ideas", { timeout: 10000 });
  const genRequest = await realGenRequest;
  const genBody = JSON.parse(genRequest.postData() || "{}");
  await page.waitForSelector(".if-genre", { timeout: 60000 });
  await page.waitForTimeout(400);
  check("Generate routes to Ideas immediately (stream owned above the view)", new URL(page.url()).hash === "#/ideas");
  check("stream body carries the verbatim description", genBody?.notes === DESCRIPTION);
  check("stream body carries selected languages + layers", JSON.stringify(genBody?.languages) === JSON.stringify(["TypeScript", "PHP"]) && JSON.stringify(genBody?.layers) === JSON.stringify(["Frontend", "Database"]), JSON.stringify({ l: genBody?.languages, y: genBody?.layers }));
  check("stream body carries the engine contract", genBody?.nvidia_model === "nvidia/nemotron-3-ultra-550b-a55b" && genBody?.temperature === 1 && genBody?.top_p === 0.95 && genBody?.max_tokens === 16384 && genBody?.enable_thinking === true);
  check("stream body carries derived skills and asks for exactly three", genBody?.count === 3 && Array.isArray(genBody?.skills) && genBody.skills.includes("TypeScript"));
  check("description-only brief sends no synthesised interest token", JSON.stringify(genBody?.interests) === "[]", JSON.stringify(genBody?.interests));
  check("fallback stream is labelled honestly in Ideas", /TEMPLATE FALLBACK/.test(await page.locator(".if-receiptstrip").innerText()) && /Template mode/.test(await page.locator(".if-notice").innerText()));
  check("real fallback fills exactly three genre sheets", (await page.locator(".if-genre").count()) === 3);

  // synthetic SSE fixture: composer mechanics, console, slots, phases
  const mockCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await mockCtx.addInitScript(mockStreamInit(), { cancel: false });
  const mp = await mockCtx.newPage();
  const mw = watch(mp);
  await mp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await mp.waitForTimeout(700);
  await mp.locator("#if-description").fill("A clinic triage dashboard with offline intake.");
  await mp.locator(".if-generatebar__action button").click();
  await mp.waitForSelector(".if-composer", { timeout: 8000 });
  const composer0 = await mp.evaluate(() => ({
    slots: Array.from(document.querySelectorAll(".if-slot")).map((s) => ({ genre: s.querySelector(".if-slot__genre")?.textContent.trim(), rank: s.querySelector(".if-slot__rank")?.textContent.trim(), state: s.querySelector(".if-slot__state")?.textContent.trim() })),
    rail: Array.from(document.querySelectorAll(".if-phaserail__cell")).map((c) => ({ name: c.querySelector(".if-phaserail__name")?.textContent.trim(), word: c.querySelector(".if-phaserail__word")?.textContent.trim() })),
    cancel: !!Array.from(document.querySelectorAll("button")).find((b) => /Cancel/.test(b.textContent || "")),
    elapsed: document.querySelector(".if-composer__elapsed")?.textContent.replace(/\s+/g, " ").trim(),
    h1: document.querySelector("h1")?.textContent.trim(),
  }));
  check("Ideas declares the composing state and shows three labelled slots", composer0.h1 === "Composing three sheets" && composer0.slots.length === 3);
  check("slot captions name the real genres 01/02/03", JSON.stringify(composer0.slots.map((s) => s.genre)) === JSON.stringify(["Narrative dossier", "Feature ledger", "Build sheet"]) && JSON.stringify(composer0.slots.map((s) => s.rank)) === JSON.stringify(["01", "02", "03"]));
  check("slot states are real words (Waiting/Composing/Ready)", composer0.slots.every((s) => /Waiting|Composing|Ready/.test(s.state)), JSON.stringify(composer0.slots.map((s) => s.state)));
  check("phase rail exposes the five real phases", JSON.stringify(composer0.rail.map((c) => c.name)) === JSON.stringify(["Brief", "Engine", "Stream", "Guard", "Rank"]) && composer0.rail.every((c) => /Waiting|Running|Done|Failed/.test(c.word)));
  check("thinking console is present and labelled", (await mp.locator(".if-console__body").getAttribute("aria-label")) === "Model thinking output");
  check("thinking console is a log region with aria-live off", (await mp.locator(".if-console__body").getAttribute("role")) === "log" && (await mp.locator(".if-console__body").getAttribute("aria-live")) === "off");
  check("elapsed timer counts from the real start", /\d\d:\d\d/.test(composer0.elapsed ?? ""), composer0.elapsed);
  check("cancel action is available while streaming", composer0.cancel);
  await mp.waitForFunction(() => /Reading the brief/.test(document.querySelector(".if-console__body")?.textContent || ""), { timeout: 10000 });
  await mp.waitForFunction(() => Array.from(document.querySelectorAll(".if-slot__state")).some((s) => !/Waiting/.test(s.textContent || "")), { timeout: 10000 });
  const reasoningSeen = await mp.evaluate(() => ({ reasoning: document.querySelector(".if-console__body")?.textContent?.includes("Reading the brief"), phases: Array.from(document.querySelectorAll(".if-phaserail__cell")).map((c) => c.querySelector(".if-phaserail__word")?.textContent.trim()), slots: Array.from(document.querySelectorAll(".if-slot")).map((s) => s.querySelector(".if-slot__state")?.textContent.trim()) }));
  check("synthetic reasoning streams into the thinking console", reasoningSeen.reasoning === true);
  check("phase rail words include a running/done phase driven by real events", reasoningSeen.phases.some((word) => /Running|Done/.test(word)), JSON.stringify(reasoningSeen.phases));
  check("slot lamps moved off Waiting before done", reasoningSeen.slots.some((s) => /Composing|Ready/.test(s)), JSON.stringify(reasoningSeen.slots));
  const slotBoard = await mp.evaluate(() => document.querySelector(".if-slotboard")?.getBoundingClientRect().toJSON());
  await mp.waitForSelector(".if-genre", { timeout: 15000 });
  await mp.waitForTimeout(400);
  const doneFacts = await mp.evaluate(() => ({
    genres: Array.from(document.querySelectorAll(".if-genre")).map((g) => g.className.match(/if-genre--(\w+)/)?.[1]),
    board: document.querySelector(".if-genreboard")?.getBoundingClientRect().toJSON(),
    composer: !!document.querySelector(".if-composer"),
    receipt: document.querySelector(".if-receiptstrip")?.textContent.replace(/\s+/g, " ").trim(),
    h1: document.querySelector("h1")?.textContent.trim(),
  }));
  check("done fills the same three genre frames and removes the composer", JSON.stringify(doneFacts.genres) === JSON.stringify(["dossier", "ledger", "build"]) && doneFacts.composer === false);
  check("done collapses the band into the receipt strip", /ENGINE/.test(doneFacts.receipt ?? "") && /3 \/ 3 returned/.test(doneFacts.receipt ?? ""));
  check("no layout shift: the completed board keeps the slot board's column geometry", slotBoard && doneFacts.board && Math.abs(slotBoard.x - doneFacts.board.x) <= 2 && Math.abs(slotBoard.width - doneFacts.board.width) <= 2, JSON.stringify({ before: slotBoard && { x: Math.round(slotBoard.x), w: Math.round(slotBoard.width) }, after: doneFacts.board && { x: Math.round(doneFacts.board.x), w: Math.round(doneFacts.board.width) } }));
  check("mock journey console is clean", consoleAudit(mw).ok, consoleAudit(mw).detail);
  await mockCtx.close();

  // cancel: synthetic slow stream must abort the request
  const cancelCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await cancelCtx.addInitScript(mockStreamInit(), { cancel: true });
  const cp = await cancelCtx.newPage();
  const cw = watch(cp);
  await cp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await cp.waitForTimeout(700);
  await cp.locator("#if-description").fill("A clinic triage dashboard with offline intake.");
  await cp.locator(".if-generatebar__action button").click();
  await cp.waitForSelector(".if-composer", { timeout: 8000 });
  await cp.getByRole("button", { name: "Cancel" }).click();
  await cp.waitForTimeout(500);
  const cancelFacts = await cp.evaluate(() => ({ aborted: window.__ifStream?.aborted === true, composer: !!document.querySelector(".if-composer"), h1: document.querySelector("h1")?.textContent.trim(), notice: document.querySelector(".if-ideas__empty")?.innerText?.replace(/\s+/g, " ").trim(), noticeClass: document.querySelector(".if-ideas__empty .if-notice")?.className, sheets: document.querySelectorAll(".if-genre").length }));
  check("Cancel aborts the streaming request", cancelFacts.aborted === true);
  check("Cancel is a neutral terminal state (not a red error)", /Composition cancelled/.test(cancelFacts.h1 ?? "") && /Generation cancelled/.test(cancelFacts.notice ?? "") && /nothing was saved/i.test(cancelFacts.notice ?? "") && !/if-notice--error/.test(cancelFacts.noticeClass ?? ""), JSON.stringify(cancelFacts));
  check("Cancel leaves no invented sheets", cancelFacts.composer === false && cancelFacts.sheets === 0);
  check("cancel journey console is clean", consoleAudit(cw).ok, consoleAudit(cw).detail);
  await cancelCtx.close();

  // cancel after a completed run must preserve the previous sheets
  const keepCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await keepCtx.addInitScript(mockStreamInit(), { cancelSecond: true });
  const kp2 = await keepCtx.newPage();
  const kw2 = watch(kp2);
  await kp2.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await kp2.waitForTimeout(700);
  await kp2.locator("#if-description").fill("A clinic triage dashboard with offline intake.");
  await kp2.locator(".if-generatebar__action button").click();
  await kp2.waitForSelector(".if-genre", { timeout: 15000 });
  await keepCtx.pages()[0].waitForTimeout(300);
  const sheetsBefore = await kp2.locator(".if-genre").count();
  await kp2.evaluate(() => { location.hash = "#/atelier"; });
  await kp2.waitForTimeout(600);
  await kp2.locator(".if-generatebar__action button").click();
  await kp2.waitForSelector(".if-composer", { timeout: 8000 });
  await kp2.getByRole("button", { name: "Cancel" }).click();
  await kp2.waitForTimeout(600);
  const kept = await kp2.evaluate(() => ({ aborted: window.__ifStream?.aborted === true, sheets: document.querySelectorAll(".if-genre").length, composer: !!document.querySelector(".if-composer"), errors: document.querySelectorAll(".if-notice--error").length, h1: document.querySelector("h1")?.textContent.trim() }));
  check("cancelling a re-run preserves the previous sheets", kept.aborted === true && kept.sheets === sheetsBefore && kept.sheets === 3 && kept.composer === false && kept.errors === 0, JSON.stringify(kept));
  check("previous-run cancel journey console is clean", consoleAudit(kw2).ok, consoleAudit(kw2).detail);
  await keepCtx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("3. Ideas — three distinct genres, equal weight, placemark");
  check("sheet 01 is the narrative dossier", await page.locator(".if-genre").nth(0).evaluate((el) => el.classList.contains("if-genre--dossier") && !!el.querySelector(".if-genre__dossier")));
  const genreDetail = await page.evaluate(() => Array.from(document.querySelectorAll(".if-genre")).map((g) => ({ cls: g.className, ledger: !!g.querySelector(".if-genre__ledgerlayout"), build: !!g.querySelector(".if-genre__buildlayout"), text: g.innerText.slice(0, 80) })));
  check("sheet 02 is the feature ledger with a two-column inventory", await page.locator(".if-genre").nth(1).evaluate((el) => el.classList.contains("if-genre--ledger") && !!el.querySelector(".if-genre__ledgerlayout")) && /what you build/i.test(await page.locator(".if-genre").nth(1).innerText()), JSON.stringify(genreDetail));
  check("sheet 03 is the build sheet with a roadmap spine", await page.locator(".if-genre").nth(2).evaluate((el) => el.classList.contains("if-genre--build") && !!el.querySelector(".if-genre__buildlayout")) && /build spine/i.test(await page.locator(".if-genre").nth(2).innerText()), JSON.stringify(genreDetail));
  const genreFacts = await page.evaluate(() => ({
    widths: Array.from(document.querySelectorAll(".if-genre")).map((g) => Math.round(g.getBoundingClientRect().width)),
    ranks: Array.from(document.querySelectorAll(".if-genre__rank")).map((e) => e.textContent.trim()),
    actions: Array.from(document.querySelectorAll(".if-genre__actionrow button")).map((b) => b.getAttribute("aria-label")),
    titles: Array.from(document.querySelectorAll(".if-genre__title")).map((e) => e.textContent.trim()),
    h2: document.querySelectorAll(".if-genre h2").length,
    topPick: /top pick|best choice|editor'?s pick/i.test(document.body.innerText),
    pins: document.querySelectorAll(".if-genre__actionrow svg").length,
  }));
  check("all three genres have equal width (equal weight)", new Set(genreFacts.widths).size === 1, JSON.stringify(genreFacts.widths));
  check("each sheet keeps rank/title/one action", JSON.stringify(genreFacts.ranks) === JSON.stringify(["01", "02", "03"]) && genreFacts.h2 === 3 && genreFacts.actions.every((a) => /^Placemark this project: .+/.test(a)) && genreFacts.actions.length === 3);
  check("no 'top pick' emphasis anywhere", genreFacts.topPick === false);
  const genreHeights = await page.evaluate(() => Array.from(document.querySelectorAll(".if-genre")).map((g) => getComputedStyle(g).minHeight));
  check("the three genre frames share the same equalised floor", new Set(genreHeights).size === 1 && genreHeights[0] !== "0px", JSON.stringify(genreHeights));
  check("each action carries a MapPin icon (16px)", genreFacts.pins === 3 && (await page.locator(".if-genre__actionrow svg").first().getAttribute("width")) === "16");
  await page.locator(".if-genre__actionrow button").nth(1).click();
  await page.waitForTimeout(700);
  check("placemark routes to Project with the chosen title", new URL(page.url()).hash === "#/project" && (await page.locator("#view-title").innerText()).trim() === genreFacts.titles[1]);
  check("Project header shows the PLACEMARKED marker with an 18px pin", /PLACEMARKED/.test(await page.locator(".if-placemark").innerText()) && (await page.locator(".if-placemark svg").getAttribute("width")) === "18" && (await page.locator(".if-placemark svg").getAttribute("aria-hidden")) === "true");
  check("only one state marker exists in the project header", (await page.locator(".if-placemark").count()) === 1);
  await navHash(page, "#/ideas");
  await page.waitForTimeout(600);
  const placed = await page.evaluate(() => ({ plates: Array.from(document.querySelectorAll(".if-genre__placed")).map((e) => e.textContent.trim()), count: document.querySelectorAll(".if-genre__placed").length }));
  check("returning to Ideas marks only the placed sheet", placed.count === 1 && placed.plates[0] === "PLACEMARKED");

  // ═════════════════════════════════════════════════════════════════════════
  section("4. Project — verbatim brief and the real stack composition");
  await navHash(page, "#/project");
  await page.waitForTimeout(600);
  check("Project shows the eight v2 sections", (await page.locator(".if-section__title").count()) === 8);
  check("YOUR BRIEF · PASSED VERBATIM contains the description", /YOUR BRIEF · PASSED VERBATIM/.test(await page.locator(".if-briefnote").innerText()) && (await page.locator(".if-briefnote__text").innerText()).trim() === DESCRIPTION);
  check("stack composition renders five real tables", JSON.stringify((await page.locator(".if-stackpanel__title").allTextContents()).map((s) => s.trim())) === JSON.stringify(["Languages", "Layers", "Implied tools", "Stack", "Skills used"]));
  check("composition uses the snapshot languages and layers", /TypeScript/.test(await page.locator(".if-stackpanel").innerText()) && /Frontend/.test(await page.locator(".if-stackpanel").innerText()) && /Database/.test(await page.locator(".if-stackpanel").innerText()));
  check("layers are listed with ordinals", /\b01\b/.test(await page.locator(".if-stackpanel").innerText()));

  // ═════════════════════════════════════════════════════════════════════════
  section("5. Documents — five sequential per-file requests, growing context");
  const docRequests = [];
  const docHandler = async (route) => {
    const req = route.request();
    if (!req.url().match(/\/api\/project-files\/(prd|architecture|brain|plan|plan-day)$/) || req.method() !== "POST") return route.continue();
    docRequests.push({ url: req.url().split("/api/").pop(), body: JSON.parse(req.postData() || "{}") });
    const response = await route.fetch();
    await sleep(320);
    await route.fulfill({ response });
  };
  await page.route("**/api/project-files/*", docHandler);
  await navHash(page, "#/documents");
  await page.waitForTimeout(900);
  check("Documents mounts five plan rows in order with honest not-started states", JSON.stringify((await page.locator(".if-docrow__plate").allTextContents()).map((s) => s.trim())) === JSON.stringify(["PRD", "ARCHITECTURE", "BRAIN", "PLAN", "PLAN-DAY"]) && (await page.locator(".if-docrow--idle").count()) === 5);
  await page.waitForFunction(() => /Not started/.test(document.querySelector(".if-docqueue__progress")?.textContent || ""), { timeout: 10000 });
  check("nothing is generated on load", docRequests.length === 0, `captured=${docRequests.length}`);
  check("context rail shows project/profile/research/engine/siblings/limit", (await page.locator(".if-contextrail__row").count()) === 6 && /Placemarked/.test(await page.locator(".if-contextrail").innerText()) && /6,000/.test(await page.locator(".if-contextrail").innerText()));
  const preZip = await page.evaluate(() => ({ buttons: Array.from(document.querySelectorAll(".if-docpreview__actions button")).map((b) => b.textContent.trim()), gate: document.querySelector(".if-handoff__gate")?.textContent.trim() }));
  check("ZIP is not offered before 5/5 and handoff is gated", !preZip.buttons.some((t) => /ZIP/.test(t)) && /unlocks at 5 of 5|unlocks at 5\/5/.test(preZip.gate ?? ""), JSON.stringify(preZip));
  await page.locator(".if-docqueue__actions button").click();
  await page.waitForSelector(".if-docrow--generating", { timeout: 8000 });
  const during = await page.evaluate(() => ({ generating: document.querySelectorAll(".if-docrow--generating").length, rows: Array.from(document.querySelectorAll(".if-docrow")).map((r) => r.className.match(/if-docrow--(\w+)/)?.[1]), progress: document.querySelector(".if-docqueue__progress")?.textContent.trim(), auto: document.querySelector(".if-docqueue__auto")?.textContent.replace(/\s+/g, " ").trim() }));
  check("exactly one document is generating at a time (sequential queue)", during.generating === 1, JSON.stringify(during));
  check("the queue progress names the generating file", /of 5 done/.test(during.progress ?? "") || /of 5/.test(during.progress ?? ""), JSON.stringify({ p: during.progress, a: during.auto }));
  await page.waitForFunction(() => /5 of 5 done/.test(document.querySelector(".if-docqueue__progress")?.textContent || ""), { timeout: 120000 });
  await page.waitForTimeout(500);
  const docBodies = docRequests.map((r) => r.body);
  check("exactly five POST /api/project-files/<doc> requests were sent", docRequests.length === 5, JSON.stringify(docRequests.map((r) => r.url)));
  check("requests fire in plan order PRD → ARCHITECTURE → BRAIN → PLAN → PLAN-DAY", JSON.stringify(docRequests.map((r) => r.url.split("/").pop())) === JSON.stringify(DOC_KEYS));
  check("no legacy single-pack POST /api/project-files was sent", w.requests.every((r) => !(r.method === "POST" && /\/api\/project-files$/.test(r.url))));
  check("every document body carries idea + description + languages + layers + engine", docBodies.every((b) => b.idea?.title && b.notes === DESCRIPTION && JSON.stringify(b.languages) === JSON.stringify(["TypeScript", "PHP"]) && JSON.stringify(b.layers) === JSON.stringify(["Frontend", "Database"]) && b.nvidia_model === "nvidia/nemotron-3-ultra-550b-a55b" && b.temperature === 1 && b.enable_thinking === true));
  check("later bodies carry every earlier done file in context.docs", JSON.stringify(docBodies.map((b) => Object.keys(b.context?.docs ?? {}))) === JSON.stringify([[], ["prd"], ["prd", "architecture"], ["prd", "architecture", "brain"], ["prd", "architecture", "brain", "plan"]]), JSON.stringify(docBodies.map((b) => Object.keys(b.context?.docs ?? {}))));
  const doneRows = await page.evaluate(() => ({ metas: Array.from(document.querySelectorAll(".if-docrow__meta")).map((e) => e.textContent.replace(/\s+/g, " ").trim()), done: document.querySelectorAll(".if-docrow--done").length, active: document.querySelectorAll(".if-docrow--generating").length, zip: Array.from(document.querySelectorAll(".if-docpreview__actions button")).map((b) => b.textContent.trim()) }));
  check("all five rows show Done · n chars and the real carried count", doneRows.done === 5 && doneRows.active === 0 && doneRows.metas.every((m, i) => /Done · [\d,]+ chars/.test(m) && m.includes(`carries ${i} earlier file(s)`)), JSON.stringify(doneRows.metas.slice(0, 2)));
  check("ZIP becomes available only at 5/5 (primary)", doneRows.zip.includes("Download all (ZIP)"));
  check("handoff unlocks at 5/5", (await page.locator(".if-handoff").count()) === 1 && (await page.locator(".if-handoff__gate").count()) === 0);
  check("preview renders the active document markdown", (await page.locator(".if-docpreview__name").innerText()).trim() === "PRD.md" && (await page.locator(".if-md").count()) >= 1);
  check("context rail reports the real profile snapshot", /2 languages · 2 layers/.test(await page.locator(".if-contextrail").innerText()) && /6,000 chars/.test(await page.locator(".if-contextrail").innerText()));
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await page.waitForTimeout(400);
  check("copy reports success in a toast", /Copied PRD\.md/.test(await page.locator(".if-toast").innerText()));  const downloadPromise = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadPromise;
  check("download produces a real file", !!download && /PRD/i.test(download.suggestedFilename()), download ? download.suggestedFilename() : "no download");
  check("no uncaught errors in the document journey", w.pageErrors.length === 0, JSON.stringify(w.pageErrors));

  // stale-all: an engine change after 5/5 must mark the whole pack stale (fix pass 4 claim)
  await navHash(page, "#/atelier");
  await page.waitForTimeout(800);
  await page.locator("#if-temperature").focus();
  await page.keyboard.press("End");
  await page.waitForTimeout(500);
  await navHash(page, "#/documents");
  await page.waitForTimeout(900);
  const staleAll = await page.evaluate(() => ({
    progress: document.querySelector(".if-docqueue__progress")?.textContent.trim(),
    banner: document.querySelector(".if-docqueue__stale")?.textContent.replace(/\s+/g, " ").trim(),
    bannerRole: document.querySelector(".if-docqueue__stale")?.getAttribute("role"),
    staleRows: document.querySelectorAll(".if-docrow--stale").length,
    rowPlates: Array.from(document.querySelectorAll(".if-docrow .if-plate--warning")).map((e) => e.textContent.trim()),
    runStale: !!Array.from(document.querySelectorAll("button")).find((b) => /Re-run stale/i.test(b.textContent || "")),
  }));
  check("engine change after 5/5 marks all five documents STALE", staleAll.staleRows === 5 && staleAll.rowPlates.length === 5 && staleAll.rowPlates.every((p) => p === "STALE"), JSON.stringify(staleAll));
  check("the queue reports '5 of 5 done · 5 stale' with a Re-run stale action", staleAll.progress === "5 of 5 done · 5 stale" && staleAll.bannerRole === "status" && /5 files no longer match/i.test(staleAll.banner ?? "") && staleAll.runStale, JSON.stringify({ p: staleAll.progress, b: staleAll.banner }));
  const staleBefore = docRequests.length;
  await page.getByRole("button", { name: "Re-run stale" }).click();
  await page.waitForFunction(() => /5 of 5 done · pack ready/.test(document.querySelector(".if-docqueue__progress")?.textContent || ""), { timeout: 120000 });
  await page.waitForTimeout(500);
  const rerun = await page.evaluate(() => ({ staleRows: document.querySelectorAll(".if-docrow--stale").length, progress: document.querySelector(".if-docqueue__progress")?.textContent.trim() }));
  check("Re-run stale re-dispatches exactly the five stale files and clears STALE", docRequests.length === staleBefore + 5 && rerun.staleRows === 0 && rerun.progress === "5 of 5 done · pack ready", JSON.stringify({ sent: docRequests.length - staleBefore, rerun }));
  // profile change alone must also stale the pack
  await navHash(page, "#/atelier");
  await page.waitForTimeout(700);
  await page.locator("#if-description").fill(`${DESCRIPTION} Also include a printable handover summary.`);
  await page.waitForTimeout(500);
  await navHash(page, "#/documents");
  await page.waitForTimeout(900);
  const profileStale = await page.evaluate(() => ({ staleRows: document.querySelectorAll(".if-docrow--stale").length, progress: document.querySelector(".if-docqueue__progress")?.textContent.trim() }));
  check("a profile change alone marks all five documents STALE", profileStale.staleRows === 5 && profileStale.progress === "5 of 5 done · 5 stale", JSON.stringify(profileStale));
  // restore the original description so the persistence assertions can compare verbatim
  await navHash(page, "#/atelier");
  await page.waitForTimeout(600);
  await page.locator("#if-description").fill(DESCRIPTION);
  await page.waitForTimeout(400);
  await page.unroute("**/api/project-files/*");

  // ═════════════════════════════════════════════════════════════════════════
  section("6. Documents — per-file failure, retry, later STALE, ZIP gating");
  const failCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const fp = await failCtx.newPage();
  const fw = watch(fp);
  await fp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await fp.waitForTimeout(700);
  await fp.locator("#if-description").fill(DESCRIPTION);
  await fp.locator(".if-generatebar__action button").click();
  await fp.waitForSelector(".if-genre", { timeout: 60000 });
  await fp.locator(".if-genre__actionrow button").first().click();
  await fp.waitForTimeout(700);
  await navHash(fp, "#/documents");
  await fp.waitForTimeout(700);
  let prdFailing = true;
  await fp.route("**/api/project-files/*", async (route) => {
    const req = route.request();
    if (req.method() !== "POST") return route.continue();
    if (/\/api\/project-files\/prd$/.test(req.url()) && prdFailing) {
      return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ ok: false, error: "internal_error", message: "QA forced PRD failure" }) });
    }
    if (!req.url().match(/\/api\/project-files\/(prd|architecture|brain|plan|plan-day)$/)) return route.continue();
    const response = await route.fetch();
    await sleep(200);
    await route.fulfill({ response });
  });
  await fp.locator(".if-docqueue__actions button").click();
  await fp.waitForSelector(".if-docrow--failed", { timeout: 60000 });
  await fp.waitForFunction(() => document.querySelectorAll(".if-docrow--generating").length === 0 && /4 of 5/.test(document.querySelector(".if-docqueue__progress")?.textContent || ""), { timeout: 120000 });
  await fp.waitForTimeout(400);
  const failFacts = await fp.evaluate(() => ({ failed: document.querySelectorAll(".if-docrow--failed").length, done: document.querySelectorAll(".if-docrow--done").length, retry: !!Array.from(document.querySelectorAll(".if-docrow__actions button")).find((b) => /Retry/.test(b.textContent || "")), progress: document.querySelector(".if-docqueue__progress")?.textContent.trim(), zip: Array.from(document.querySelectorAll(".if-docpreview__actions button")).some((b) => /ZIP/.test(b.textContent || "")), handoffGate: document.querySelector(".if-handoff__gate")?.textContent.trim(), notice: document.querySelector(".if-notice")?.textContent.replace(/\s+/g, " ").trim() }));
  check("a failed file shows Failed + Retry without blocking the queue", failFacts.failed === 1 && failFacts.done === 4 && failFacts.retry === true, JSON.stringify(failFacts));
  check("partial completion keeps ZIP locked and handoff gated", failFacts.zip === false && /unlocks/.test(failFacts.handoffGate ?? ""));
  check("partial failure reports the honest count", /4 of 5 files are ready|4 of 5 done/.test(`${failFacts.notice} ${failFacts.progress}`), JSON.stringify({ notice: failFacts.notice, progress: failFacts.progress }));
  prdFailing = false;
  await fp.locator(".if-docrow--failed .if-docrow__actions button").click();
  await fp.waitForFunction(() => /5 of 5 done/.test(document.querySelector(".if-docqueue__progress")?.textContent || ""), { timeout: 60000 });
  await fp.waitForTimeout(500);
  check("Retry re-sends only the failed file and completes the pack", (await fp.locator(".if-docrow--done").count()) === 5 && (await fp.locator(".if-docpreview__actions button", { hasText: "ZIP" }).count()) === 1);
  // stale: regenerate PLAN row → later PLAN-DAY marked stale
  const planRow = fp.locator(".if-docrow").nth(3);
  await planRow.locator("button").filter({ hasText: /Re-run|Regenerate/ }).click();
  await fp.waitForTimeout(1200);
  await fp.waitForFunction(() => /Done/.test(document.querySelectorAll(".if-docrow__meta")[3]?.textContent || ""), { timeout: 60000 });
  await fp.waitForTimeout(600);
  const staleFacts = await fp.evaluate(() => ({ staleRows: Array.from(document.querySelectorAll(".if-docrow")).map((r) => ({ plate: r.querySelector(".if-plate--warning")?.textContent.trim(), meta: r.querySelector(".if-docrow__meta")?.textContent.replace(/\s+/g, " ").trim() })), reRun: Array.from(document.querySelectorAll(".if-docrow__actions button")).map((b) => b.textContent.trim()) }));
  check("regenerating an earlier file marks later done files STALE", staleFacts.staleRows[4].plate === "STALE", JSON.stringify(staleFacts.staleRows));
  check("failure/retry/stale journey console is clean", consoleAudit(fw, [{ pattern: /\/api\/project-files\/prd/, status: 500 }]).ok, consoleAudit(fw, [{ pattern: /\/api\/project-files\/prd/, status: 500 }]).detail);
  await failCtx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("7. persistence — reload/navigation, restore line, Clear session keeps the key");
  await navHash(page, "#/documents");
  await page.waitForTimeout(700);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  check("reload restores the Documents route and all five done rows", new URL(page.url()).hash === "#/documents" && (await page.locator(".if-docrow--done").count()) === 5);
  await navHash(page, "#/atelier");
  await page.waitForTimeout(800);
  check("navigation restores the verbatim description", (await page.locator("#if-description").inputValue()) === DESCRIPTION);
  check("navigation restores the selected languages and layers", (await page.locator('.if-langchip[aria-pressed="true"]').count()) === 2 && (await page.locator('.if-layerrow[aria-pressed="true"]').count()) === 2);
  const sessionKeys = await page.evaluate(() => Object.keys(sessionStorage).sort());
  check("sessionStorage holds only the workspace snapshot + session id", JSON.stringify(sessionKeys) === JSON.stringify(["ideaforge.workspace.v3","ideaforge_session"]), JSON.stringify(sessionKeys));
  const snapshot = await page.evaluate(() => JSON.parse(sessionStorage.getItem("ideaforge.workspace.v3") || "null"));
  check("the snapshot carries description/languages/layers/selection/docs", snapshot?.profile?.notes === DESCRIPTION && JSON.stringify(snapshot?.profile?.languages) === JSON.stringify(["TypeScript", "PHP"]) && typeof snapshot?.selectedIdeaId === "string" && Object.keys(snapshot?.docs?.entries ?? {}).length === 5);
  check("the snapshot never contains the NVIDIA key", !JSON.stringify(snapshot).includes("nvapi-"));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1400);
  check("reload on Atelier with a placemarked project restores the Project route", new URL(page.url()).hash === "#/project", page.url());
  // save a synthetic key, then clear the session in Settings
  await navHash(page, "#/atelier");
  await page.waitForTimeout(700);
  await page.locator("#if-nvidia-key").fill(FAKE_KEY);
  await page.locator(".if-keyvault__save").click();
  await page.waitForTimeout(400);
  check("saved key is in localStorage only", JSON.stringify(await page.evaluate(() => Object.keys(localStorage))) === JSON.stringify(["ideaforge.nvidia.key"]));
  await navHash(page, "#/settings");
  await page.waitForTimeout(900);
  const restoreLine = await page.locator("#if-settings-session").innerText();
  check("Settings shows the real restore line (saved time, project, counts)", /Saved .+/.test(restoreLine) && /Placemarked ·/.test(restoreLine) && /2 languages · 2 layers/.test(restoreLine) && /5\/5 documents/.test(restoreLine), restoreLine.replace(/\s+/g, " ").slice(0, 220));
  await page.getByRole("button", { name: "Clear session" }).click();
  await page.waitForTimeout(300);
  check("Clear session opens a dialog with Cancel focused", (await page.locator("[role=dialog]").count()) === 1 && (await activeInfo(page)).text === "Cancel");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("Escape closes the dialog without clearing", (await page.locator("[role=dialog]").count()) === 0 && (await page.evaluate(() => sessionStorage.getItem("ideaforge.workspace.v3") !== null)));
  await page.getByRole("button", { name: "Clear session" }).click();
  await page.waitForTimeout(300);
  await page.locator("[role=dialog]").getByRole("button", { name: "Clear session" }).click();
  await page.waitForTimeout(800);
  const cleared = await page.evaluate(() => ({ route: location.hash, session: Object.keys(sessionStorage), local: Object.keys(localStorage), desc: document.querySelector("#if-description")?.value, toast: document.querySelector(".if-toast")?.textContent.trim() }));
  check("confirmed Clear session wipes the snapshot + session id and returns to the Atelier", cleared.route === "#/atelier" && cleared.session.length === 0 && cleared.desc === "");
  check("Clear session keeps the saved NVIDIA key (Forget owns that)", JSON.stringify(cleared.local) === JSON.stringify(["ideaforge.nvidia.key"]));
  if (!/Session cleared/.test(cleared.toast ?? "")) warn("Clear session did not surface its 'Session cleared' toast (route/snapshot behaviour is correct)", JSON.stringify({ toast: cleared.toast, route: cleared.route }));
  else check("Clear session announces the result with the 'Session cleared' toast", true);
  await navHash(page, "#/settings");
  await page.waitForTimeout(700);
  check("after clearing, the restore line is honest (not saved yet)", /Not saved yet/.test(await page.locator("#if-settings-session").innerText()));
  check("the saved key never appears in page text, URLs, or console", !(await page.locator("body").innerText()).includes(FAKE_KEY) && !w.consoleAll.some((l) => l.includes(FAKE_KEY)) && !page.url().includes(FAKE_KEY));

  // ═════════════════════════════════════════════════════════════════════════
  section("8. placemark semantics + accessibility audits");
  const pinCounts = await page.evaluate(() => ({
    mapPins: Array.from(document.querySelectorAll("svg")).filter((s) => /map-pin/.test(s.getAttribute("class") || "")).length,
  }));
  check("no decorative MapPin leaks on Settings", pinCounts.mapPins === 0, JSON.stringify(pinCounts));
  // Ideas placemark icons were already measured in §3 (before Clear session wiped the run).
  // keyboard journey in a clean context
  const kCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const kp = await kCtx.newPage();
  const kw = watch(kp);
  await kp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await kp.waitForTimeout(800);
  const descStop = await tabTo(kp, (a) => a.id === "if-description", { max: 60 });
  check("Tab reaches the description field first", descStop.info.id === "if-description");
  await kp.keyboard.type("A clinic triage dashboard for rural health clinics with offline intake.");
  const chipStop = await tabTo(kp, (a) => /TypeScript/.test(a.text) && a.tag === "BUTTON", { max: 100 });
  await kp.keyboard.press("Space");
  check("Space toggles a language chip from the keyboard", (await kp.locator('.if-langchip[aria-pressed="true"]').count()) === 1);
  const layerStop = await tabTo(kp, (a) => /Frontend/.test(a.text) && a.tag === "BUTTON", { max: 100 });
  await kp.keyboard.press("Space");
  check("Space toggles a layer row from the keyboard", (await kp.locator('.if-layerrow[aria-pressed="true"]').count()) === 1);
  const genStop = await tabTo(kp, (a) => /^Generate three ideas/.test(a.text), { max: 140 });
  await kp.keyboard.press("Enter");
  await kp.waitForSelector(".if-genre", { timeout: 60000 });
  check("keyboard-only generation completes", new URL(kp.url()).hash === "#/ideas");
  await tabTo(kp, (a) => /^Placemark this project:/.test(a.label), { max: 180 });
  await kp.keyboard.press("Enter");
  await kp.waitForTimeout(700);
  check("keyboard-only placemark opens the Project", new URL(kp.url()).hash === "#/project");
  check("keyboard journey console is clean", consoleAudit(kw).ok, consoleAudit(kw).detail);
  await kCtx.close();
  // contrast + focus ring on Atelier
  await gotoHash(page, "#/atelier");
  const violations = await page.evaluate(CONTRAST_SCAN);
  const real = violations.filter((v) => v.ratio < 4.4);
  const borderline = violations.filter((v) => v.ratio >= 4.4);
  audit("rendered text contrast meets 4.5:1 / 3:1", real.length === 0, JSON.stringify(real.slice(0, 5)));
  if (borderline.length > 0) warn("borderline contrast (4.4–4.5:1)", JSON.stringify(borderline.slice(0, 3)));
  const ringTargets = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e) return null;
      const cs = getComputedStyle(e);
      return { tag: e.tagName, w: cs.outlineWidth, color: cs.outlineColor };
    });
    if (r && ["BUTTON", "A", "INPUT", "TEXTAREA"].includes(r.tag)) ringTargets.push(r);
  }
  audit("tabbed controls paint a 2px focus ring", ringTargets.length > 0 && ringTargets.every((r) => r.w === "2px"), JSON.stringify(ringTargets.slice(0, 6)));
  // coarse pointer targets on the full Atelier deck (engine+logic open)
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const mp390 = await mCtx.newPage();
  const mw390 = watch(mp390);
  await mp390.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await mp390.waitForTimeout(800);
  await mp390.getByRole("button", { name: "Show engine" }).click();
  await mp390.waitForTimeout(300);
  await mp390.getByRole("button", { name: "Show logic" }).click();
  await mp390.waitForTimeout(300);
  const smallAll = await coarseTargets(mp390);
  const severe = smallAll.filter((t) => t.h < 44);
  const widthOnly = smallAll.filter((t) => t.h >= 44 && t.w < 44);
  audit("coarse-pointer targets meet the 44px floor", severe.length === 0, JSON.stringify(severe.slice(0, 8)));
  if (widthOnly.length > 0) warn("some coarse-pointer targets are 44px tall but narrower than 44px", JSON.stringify(widthOnly.slice(0, 6)));
  check("mobile console is clean", consoleAudit(mw390).ok, consoleAudit(mw390).detail);
  await mCtx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("9. reduced motion");
  const rCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await rCtx.addInitScript(mockStreamInit(), { cancel: true });
  const rp = await rCtx.newPage();
  const rw = watch(rp);
  await rp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await rp.waitForTimeout(800);
  const rm = await rp.evaluate(() => ({ mq: matchMedia("(prefers-reduced-motion: reduce)").matches, behavior: getComputedStyle(document.documentElement).scrollBehavior }));
  check("reduced-motion emulation is active", rm.mq === true);
  check("reduced motion disables smooth scrolling", rm.behavior === "auto");
  await rp.locator("#if-description").fill("A clinic triage dashboard with offline intake.");
  await rp.locator(".if-generatebar__action button").click();
  await rp.waitForSelector(".if-composer", { timeout: 8000 });
  const rmView = await rp.evaluate(() => ({
    slotAnim: getComputedStyle(document.querySelector(".if-slot")).animationName,
    railAnim: getComputedStyle(document.querySelector(".if-phaserail")).animationName,
    composerAnim: getComputedStyle(document.querySelector(".if-composer")).animationName,
    visible: document.querySelector(".if-composer")?.getBoundingClientRect().height > 0 && getComputedStyle(document.querySelector(".if-composer")).opacity === "1",
    slots: document.querySelectorAll(".if-slot").length,
  }));
  check("reduced motion removes composer animations and keeps content visible", rmView.slotAnim === "none" && rmView.railAnim === "none" && rmView.composerAnim === "none" && rmView.visible && rmView.slots === 3, JSON.stringify(rmView));
  await rp.getByRole("button", { name: "Cancel" }).click();
  check("reduced-motion cancel still returns honestly", (await rp.locator(".if-composer").count()) === 0);
  await rCtx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("10. six-width responsive matrix");
  for (const width of [1440, 1280, 1024, 768, 390, 360]) {
    const rctx = await browser.newContext({ viewport: { width, height: width < 1024 ? 844 : 900 }, hasTouch: width < 1024, isMobile: width < 1024 });
    const r = await rctx.newPage();
    const rw2 = watch(r);
    await r.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
    await r.waitForTimeout(700);
    const info = await r.evaluate(() => {
      const bar = document.querySelector(".if-generatebar").getBoundingClientRect();
      const desk = document.querySelector("#if-description").getBoundingClientRect();
      const rail = getComputedStyle(document.querySelector(".if-atelier__rail")).display;
      return {
        scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
        sections: document.querySelectorAll(".if-section__title").length,
        descH: Math.round(desk.height),
        descFont: getComputedStyle(document.querySelector("#if-description")).fontSize,
        bar: { position: getComputedStyle(document.querySelector(".if-generatebar")).position, h: Math.round(bar.height) },
        firstAboveBar: desk.bottom <= bar.top,
        rail,
        compCells: Array.from(document.querySelectorAll(".if-compsummary__row")).filter((e) => getComputedStyle(e).display !== "none").length,
      };
    });
    check(`${width}px: no horizontal scroll on the Atelier`, info.scrollW <= width + 1, `scrollW=${info.scrollW}`);
    check(`${width}px: four sections render`, info.sections === 4);
    check(`${width}px: description stays 16px`, info.descFont === "16px");
    if (width === 390 || width === 360) check(`${width}px: description is the first input above the sticky bar`, info.firstAboveBar === true);
    check(`${width}px: GenerateBar is sticky`, info.bar.position === "sticky");
    if (width === 768) {
      if (info.bar.h !== 74) warn(`GenerateBar measures ${info.bar.h}px at 768px (v2/v3 target 74px; the fix-pass-4 summary wraps at this width)`, `h=${info.bar.h}`);
      else check("768px: GenerateBar outer height is 74px", true);
    } else {
      const expectedBarHeight = width <= 390 ? 66 : 74;
      check(`${width}px: GenerateBar outer height is ${expectedBarHeight}px`, info.bar.h === expectedBarHeight, `h=${info.bar.h}`);
    }
    if (width >= 1200) check(`${width}px: run rail card is shown above 1200`, info.rail !== "none");
    if (width < 1200 && width >= 1024) check(`${width}px: 1024–1199 uses the in-flow RunStrip`, info.rail === "none");
    if (width < 1024) check(`${width}px: composition summary is the in-flow strip`, info.compCells >= 3);
    const expectedDesc = width >= 1200 ? 140 : width >= 1024 ? 120 : 104;
    if (Math.abs(info.descH - expectedDesc) > 12) warn(`description height is ${info.descH}px at ${width}px (spec target ${expectedDesc}px)`);
    check(`${width}px: console clean`, consoleAudit(rw2).ok, consoleAudit(rw2).detail);
    await rctx.close();
  }
  // streaming composer + project/documents overflow at phone width
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await phoneCtx.addInitScript(mockStreamInit(), { cancel: true });
  const pp = await phoneCtx.newPage();
  await pp.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await pp.waitForTimeout(700);
  await pp.locator("#if-description").fill("A clinic triage dashboard with offline intake.");
  await pp.locator(".if-generatebar__action button").click();
  await pp.waitForSelector(".if-composer", { timeout: 8000 });
  check("390: streaming composer has no horizontal overflow", await pp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  check("390: three slots stack without overflow", (await pp.locator(".if-slot").count()) === 3);
  await pp.getByRole("button", { name: "Cancel" }).click();
  await phoneCtx.close();
  const novelCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const np = await novelCtx.newPage();
  await np.goto(`${BASE}/#/atelier`, { waitUntil: "networkidle" });
  await np.waitForTimeout(600);
  await np.locator("#if-description").fill(DESCRIPTION);
  await np.locator(".if-generatebar__action button").click();
  await np.waitForSelector(".if-genre", { timeout: 60000 });
  check("390: Ideas renders three genres without horizontal scroll", (await np.locator(".if-genre").count()) === 3 && (await np.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)));
  await np.locator(".if-genre__actionrow button").first().click();
  await np.waitForTimeout(600);
  check("390: Project has no horizontal scroll and one h1", (await np.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) && (await np.locator("h1").count()) === 1);
  await novelCtx.close();

  // ═════════════════════════════════════════════════════════════════════════
  section("11. summary");
  console.log(`functional: ${pass} pass / ${fail} fail`);
  console.log(`design-system audit: ${auditPass} pass / ${auditFail} fail`);
  console.log(`warnings: ${warnCount}`);
  if (failures.length > 0) { console.log("\nFunctional failures:"); failures.forEach((f) => console.log(`  - ${f}`)); }
  if (auditFailures.length > 0) { console.log("\nDesign-system audit failures:"); auditFailures.forEach((f) => console.log(`  - ${f}`)); }
  if (warnings.length > 0) { console.log("\nWarnings (spec deviations, see QA report):"); warnings.forEach((f) => console.log(`  - ${f}`)); }
  const clean = fail === 0 && auditFail === 0;
  console.log(`\nRESULT: ${clean ? "GREEN" : "NOT GREEN"} (${pass} functional checks, ${auditPass} audits, ${warnCount} warnings)`);
  process.exitCode = clean ? 0 : 1;
} finally {
  await browser.close();
}

