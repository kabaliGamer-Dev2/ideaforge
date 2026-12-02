import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { VALID_DIFFICULTY } from "../src/lib/types.ts";
import { DOC_PLAN, resolveDocFile, docSpecFor, SIBLING_DOC_CONTEXT_LIMIT } from "../src/lib/docs.ts";
import {
  NVIDIA_BASE_URL,
  NVIDIA_DEFAULT_MODEL,
  NVIDIA_MODELS,
  isValidModelId,
  isValidNvidiaKey,
  clampNumber,
} from "../src/lib/models.ts";
import { parseJsonObject, sanitizeIdea, rankIdeas } from "../lib/sanitize.ts";
import { generateFallbackIdeas, mentorFallbackReply, fallbackResearch, fallbackProjectFiles } from "../lib/fallback.ts";
import { buildGeneratePrompt, buildMentorPrompt, classifyIntent, buildResearchPrompt, buildProjectFilesPrompt, buildDocPrompt } from "../lib/prompt.ts";
import { callLlm, callLlmStream } from "../lib/llm.ts";
import { getSupabase, dbConfigured } from "./supabase.mjs";

const app = express();
app.use(express.json({ limit: "1mb" }));

// Async route failures must never take the demo server down silently. Log loudly,
// let the route's own catch respond when it has one, and stay serving.
process.on("unhandledRejection", (reason) => {
  console.log("[server] unhandled rejection:", reason instanceof Error ? reason.message : String(reason));
});

const PORT = process.env.PORT ?? 4000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env.local loader — values already set in the environment win.
// Safe when the file is absent (e.g. Vercel, where env vars come from the dashboard).
const envPath = path.join(__dirname, "..", ".env.local");
if (fs.existsSync(envPath)) {
  for (const rawLine of fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "").split("\n")) {
    // Tolerate CRLF and a UTF-8 BOM so a Windows-edited file still loads.
    const line = rawLine.replace(/\r$/, "");
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// ---------------------------------------------------------------- /api/health
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "ideaforge",
    version: "2.1.0",
    time: new Date().toISOString(),
    llm_configured:
      typeof process.env.NVIDIA_API_KEY === "string" && process.env.NVIDIA_API_KEY.length > 0,
    provider_policy: "nvidia-only",
    db_configured: dbConfigured(),
    nvidia_default_model: NVIDIA_DEFAULT_MODEL,
    nvidia_key_present:
      typeof process.env.NVIDIA_API_KEY === "string" && process.env.NVIDIA_API_KEY.length > 0,
  });
});

// ------------------------------------------------------------- /api/generate
const MAX_COUNT = 20;
const MAX_DURATION = 52;

// --------------------------------------------------------------- engine request
// The browser may send the visitor's own NVIDIA key plus generation settings.
// The key is validated, forwarded per request, never logged and never stored.
function parseEngine(body) {
  const b = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const rawKey = typeof b.nvidia_api_key === "string" ? b.nvidia_api_key.trim() : "";
  if (rawKey.length > 0 && !isValidNvidiaKey(rawKey)) {
    return {
      error: {
        message: "That NVIDIA key does not look valid.",
        fields: { nvidia_api_key: "Expected an nvapi- key: 20-200 characters, no spaces." },
      },
    };
  }
  const rawModel = typeof b.nvidia_model === "string" ? b.nvidia_model.trim() : "";
  if (rawModel.length > 0 && !isValidModelId(rawModel)) {
    return {
      error: {
        message: "That model id is not valid.",
        fields: { nvidia_model: "Expected the exact vendor/model id, e.g. nvidia/nemotron-3-ultra-550b-a55b." },
      },
    };
  }
  return {
    engine: {
      nvidiaApiKey: rawKey.length > 0 ? rawKey : undefined,
      model: rawModel.length > 0 ? rawModel : NVIDIA_DEFAULT_MODEL,
      temperature: clampNumber(b.temperature, 0, 2, 1),
      topP: clampNumber(b.top_p, 0, 1, 0.95),
      maxTokens: Math.round(clampNumber(b.max_tokens, 256, 16384, 16384)),
      thinking: b.enable_thinking !== false,
      prefer: typeof b.user_model === "string" ? b.user_model : "auto",
    },
  };
}

/** Response-side receipt: what actually answered, and whether the visitor's key did. */
function engineReceipt(engine, llmResult, elapsedMs) {
  const ok = llmResult && typeof llmResult.text === "string";
  return {
    provider: ok ? llmResult.provider : null,
    model: ok ? llmResult.model : null,
    key_source: ok ? llmResult.keySource : null,
    requested_model: engine.model ?? null,
    thinking: Boolean(engine.thinking),
    temperature: engine.temperature,
    top_p: engine.topP,
    max_tokens: engine.maxTokens,
    elapsed_ms: Math.max(0, Math.round(elapsedMs)),
  };
}

function parseGenerateInput(body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { error: { message: "Request body must be a JSON object.", fields: {} } };
  }
  const toList = (v) =>
    (Array.isArray(v) ? v : []).map((x) => String(x).trim()).filter((x) => x.length > 0);

  const interests = toList(body.interests);
  const skills = toList(body.skills);
  // Atelier v3: explicit language + full-stack-layer selections travel with the brief.
  const languages = toList(body.languages).map((value) => value.slice(0, 40)).slice(0, 12);
  const layers = toList(body.layers).map((value) => value.slice(0, 40)).slice(0, 12);
  const notes = typeof body.notes === "string" ? body.notes.slice(0, 1000) : undefined;

  // A brief can come from a written project description, from explicit
  // interests/skills, or from the language/layer selections alone.
  const hasProfile = interests.length > 0 || skills.length > 0;
  const hasStack = languages.length > 0 || layers.length > 0;
  const hasDescription = typeof notes === "string" && notes.trim().length >= 10;
  if (!hasProfile && !hasStack && !hasDescription) {
    return {
      error: {
        message: "Describe the project or choose at least one interest, technology, language or layer.",
        fields: {
          notes: "Add a short project description (at least 10 characters), or select at least one interest, technology, language or layer.",
        },
      },
    };
  }

  let difficulty = "medium";
  if (typeof body.difficulty === "string") {
    const lower = body.difficulty.toLowerCase();
    const normalized = lower === "intermediate" ? "medium" : lower;
    if (VALID_DIFFICULTY.includes(normalized)) difficulty = normalized;
  }

  let durationWeeks = 12;
  if (typeof body.duration_weeks === "number" && Number.isFinite(body.duration_weeks)) {
    durationWeeks = Math.min(MAX_DURATION, Math.max(1, Math.round(body.duration_weeks)));
  }

  let count = 4;
  if (typeof body.count === "number" && Number.isFinite(body.count)) {
    count = Math.min(MAX_COUNT, Math.max(3, Math.round(body.count)));
  }

  return {
    input: {
      interests,
      skills,
      difficulty,
      duration_weeks: durationWeeks,
      count,
      ...(notes !== undefined && notes.length > 0 ? { notes } : {}),
      ...(languages.length > 0 ? { languages } : {}),
      ...(layers.length > 0 ? { layers } : {}),
    },
  };
}

app.post("/api/generate", async (req, res) => {
  const parsed = parseGenerateInput(req.body);
  if (parsed.error) {
    return res.status(422).json({ ok: false, error: "validation_failed", ...parsed.error });
  }
  const input = parsed.input;

  const parsedEngine = parseEngine(req.body);
  if (parsedEngine.error) {
    return res.status(422).json({ ok: false, error: "validation_failed", ...parsedEngine.error });
  }
  const engine = parsedEngine.engine;
  const engineStartedAt = Date.now();

  let source = "llm";
  let provider = null;
  let candidates = null;

  const { system, user } = buildGeneratePrompt(input);
  const llmResult = await callLlm(system, user, engine);
  if ("text" in llmResult) {
    provider = llmResult.provider;
    const parsedModel = parseJsonObject(llmResult.text);
    const rawIdeas = parsedModel?.ideas;
    if (Array.isArray(rawIdeas) && rawIdeas.length > 0) {
      candidates = rawIdeas;
    } else {
      console.log("[generate] model returned no valid ideas array — falling back");
      source = "fallback";
    }
  } else {
    console.log(`[generate] llm error ${llmResult.error} — falling back`);
    source = "fallback";
  }

  if (candidates === null) {
    candidates = generateFallbackIdeas(input);
    source = "fallback";
  }

  let discardedCount = 0;
  const clean = [];
  for (const idea of candidates) {
    const s = sanitizeIdea(idea);
    if (s) clean.push(s);
    else discardedCount++;
  }
  if (clean.length === 0) {
    console.log("[generate] zero ideas survived sanitisation — re-generating from fallback");
    for (const idea of generateFallbackIdeas(input)) {
      const s = sanitizeIdea(idea);
      if (s) clean.push(s);
    }
    source = "fallback";
  }

  const ranked = rankIdeas(clean, input.interests, input.skills);
  const ideas = ranked.map(
    ({ id, title, domain, summary, why_fits, difficulty, duration_weeks, features, stack, skills_used, roadmap, fit }) => ({
      id, title, domain, summary, why_fits, difficulty, duration_weeks, features, stack, skills_used, roadmap, fit,
    })
  );

  // Training dataset: persist the full research record. Fire-and-forget.
  const sessionId = typeof req.body?.session_id === "string" && req.body.session_id.length > 0 ? req.body.session_id : "";
  if (dbConfigured()) {
    try {
      const { error: persistError } = await getSupabase().from("generations").insert({
        session_id: sessionId,
        interests: input.interests,
        skills: input.skills,
        difficulty: input.difficulty,
        duration_weeks: input.duration_weeks,
        count: input.count,
        source,
        provider,
        ideas: ranked.map((r) => ({ ...r, fit: r.fit ?? null })),
        returned_count: ideas.length,
        discarded_count: discardedCount,
      });
      // supabase-js resolves with { error } instead of throwing — log it, never fail the request.
      if (persistError) console.log(`[generate] dataset persist failed: ${persistError.message}`);
    } catch (err) {
      console.log(`[generate] dataset persist skipped: ${err.message}`);
    }
  }

  res.json({
    ok: true,
    source,
    provider,
    requested_count: input.count,
    returned_count: ideas.length,
    discarded_count: discardedCount,
    engine: engineReceipt(engine, llmResult, Date.now() - engineStartedAt),
    ideas,
  });
});

// ----------------------------------------------------------------- /api/ideas
app.post("/api/ideas", async (req, res) => {
  const sessionId = typeof req.body?.session_id === "string" && req.body.session_id.length > 0 ? req.body.session_id : "";
  if (sessionId.length === 0) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "Missing session id.", fields: { session_id: "Required." } });
  }

  const clean = sanitizeIdea(req.body?.idea);
  if (clean === null) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "Idea is not valid.", fields: { idea: "Required." } });
  }

  try {
    const { data, error } = await getSupabase()
      .from("ideas")
      .insert({
        session_id: sessionId,
        title: clean.title,
        domain: clean.domain,
        summary: clean.summary,
        why_fits: clean.why_fits,
        difficulty: clean.difficulty,
        duration_weeks: clean.duration_weeks,
        score: clean.score,
        features: clean.features,
        stack: clean.stack,
        skills_used: clean.skills_used,
        roadmap: clean.roadmap,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    res.status(201).json({ ok: true, id: data.id });
  } catch (err) {
    console.log(`[ideas] insert failed: ${err.message}`);
    res.status(500).json({ ok: false, error: "internal_error", message: "Could not save the idea." });
  }
});

app.get("/api/ideas", async (req, res) => {
  const sessionId = typeof req.query.session_id === "string" ? req.query.session_id : "";
  if (sessionId.length === 0) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "Missing session id.", fields: { session_id: "Required." } });
  }
  try {
    const { data, error } = await getSupabase()
      .from("ideas")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ideas = data.map((row) => {
      const { score: _score, ...rest } = row;
      return rest;
    });
    res.json({ ok: true, count: data.length, ideas });
  } catch (err) {
    console.log(`[ideas] list failed: ${err.message}`);
    res.status(500).json({ ok: false, error: "internal_error", message: "Could not load ideas." });
  }
});

// ----------------------------------------------------------------- /api/mentor
const MAX_HISTORY = 20;

app.post("/api/mentor", async (req, res) => {
  const b = req.body ?? {};
  const ideaId = typeof b.idea_id === "string" ? b.idea_id : "";
  const sessionId = typeof b.session_id === "string" ? b.session_id : "";
  const message = typeof b.message === "string" ? b.message.slice(0, 2000).trim() : "";
  const parsedEngine = parseEngine(b);
  if (parsedEngine.error) {
    return res.status(422).json({ ok: false, error: "validation_failed", ...parsedEngine.error });
  }
  const engine = parsedEngine.engine;
  const engineStartedAt = Date.now();

  if (ideaId.length === 0 || sessionId.length === 0 || message.length === 0) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "idea_id, session_id and message are required.", fields: {} });
  }

  let history = [];
  if (Array.isArray(b.history)) {
    history = b.history
      .filter((h) => {
        if (typeof h !== "object" || h === null) return false;
        return (h.role === "user" || h.role === "assistant") && typeof h.content === "string" && h.content.length > 0;
      })
      .slice(-MAX_HISTORY);
  }

  let idea;
  try {
    const { data, error } = await getSupabase().from("ideas").select("*").eq("id", ideaId).maybeSingle();
    if (error || !data) {
      return res.status(404).json({ ok: false, error: "idea_not_found", message: "Save this idea before asking about it." });
    }
    idea = data;
  } catch (err) {
    console.log(`[mentor] load failed: ${err.message}`);
    return res.status(500).json({ ok: false, error: "internal_error", message: "Could not reach the idea store." });
  }

  const intent = classifyIntent(message);
  const { system, user } = buildMentorPrompt(idea, message, history, intent);

  let reply;
  let source = "llm";
  const llmResult = await callLlm(system, user, engine);
  if ("text" in llmResult) {
    reply = llmResult.text;
  } else {
    console.log(`[mentor] llm error ${llmResult.error} — using intent-keyed fallback`);
    source = "fallback";
    reply = mentorFallbackReply(intent, idea);
  }

  try {
    await getSupabase().from("messages").insert([
      { idea_id: ideaId, session_id: sessionId, role: "user", content: message },
      { idea_id: ideaId, session_id: sessionId, role: "assistant", content: reply },
    ]);
  } catch (err) {
    console.log(`[mentor] message persist failed: ${err.message}`);
  }

  res.json({
    ok: true,
    source,
    intent,
    reply,
    message_id: randomUUID(),
    engine: engineReceipt(engine, llmResult, Date.now() - engineStartedAt),
  });
});

// -------------------------------------------------------------- /api/research
app.post("/api/research", async (req, res) => {
  const b = req.body ?? {};
  const input = parseGenerateInput(b).input ?? {
    interests: [], skills: [], difficulty: "medium", duration_weeks: 12, count: 3,
  };
  const idea = sanitizeIdea(b.idea);
  if (!idea) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "Idea is not valid.", fields: {} });
  }

  const parsedEngine = parseEngine(b);
  if (parsedEngine.error) {
    return res.status(422).json({ ok: false, error: "validation_failed", ...parsedEngine.error });
  }
  const engine = parsedEngine.engine;
  const engineStartedAt = Date.now();

  const { system, user } = buildResearchPrompt(input, idea);
  const llmResult = await callLlm(system, user, engine);

  let dossier;
  let source = "llm";
  let provider = null;
  if ("text" in llmResult) {
    provider = llmResult.provider;
    const parsed = parseJsonObject(llmResult.text);
    if (parsed && Array.isArray(parsed.summary) === false && typeof parsed.summary === "string") {
      dossier = {
        summary: parsed.summary ?? "",
        market_context: Array.isArray(parsed.market_context) ? parsed.market_context : [],
        existing_solutions: Array.isArray(parsed.existing_solutions) ? parsed.existing_solutions : [],
        gap: typeof parsed.gap === "string" ? parsed.gap : "",
        advanced_features: Array.isArray(parsed.advanced_features) ? parsed.advanced_features : [],
        validation_plan: Array.isArray(parsed.validation_plan) ? parsed.validation_plan : [],
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
      };
    } else {
      console.log("[research] model returned unusable dossier — falling back");
      source = "fallback";
    }
  } else {
    console.log(`[research] llm error ${llmResult.error} — falling back`);
    source = "fallback";
  }
  if (!dossier) {
    dossier = fallbackResearch(input, idea);
    source = "fallback";
  }

  res.json({
    ok: true,
    source,
    provider,
    engine: engineReceipt(engine, llmResult, Date.now() - engineStartedAt),
    dossier,
  });
});

// --------------------------------------------------------- /api/project-files
app.post("/api/project-files", async (req, res) => {
  const b = req.body ?? {};
  const input = parseGenerateInput(b).input ?? {
    interests: [], skills: [], difficulty: "medium", duration_weeks: 12, count: 3,
  };
  const idea = sanitizeIdea(b.idea);
  if (!idea) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "Idea is not valid.", fields: {} });
  }
  const research = (b.research ?? {}) || {};

  const parsedEngine = parseEngine(b);
  if (parsedEngine.error) {
    return res.status(422).json({ ok: false, error: "validation_failed", ...parsedEngine.error });
  }
  const engine = parsedEngine.engine;
  const engineStartedAt = Date.now();

  const { system, user } = buildProjectFilesPrompt(input, idea, research);
  const llmResult = await callLlm(system, user, engine);

  let files;
  let source = "llm";
  let provider = null;
  const wanted = ["PRD.md", "BRAIN.md", "ARCHITECTURE.md", "PLAN.md", "PLAN-DAY.md"];
  if ("text" in llmResult) {
    provider = llmResult.provider;
    const parsed = parseJsonObject(llmResult.text);
    const fallbackPack = fallbackProjectFiles(input, idea, research);
    if (parsed) {
      // Merge: accept what the model produced, complete the rest from the fallback pack.
      const merged = {};
      for (const k of wanted) {
        merged[k] = typeof parsed[k] === "string" && parsed[k].length > 100 ? parsed[k] : fallbackPack[k];
      }
      files = merged;
    } else {
      console.log("[files] model returned unusable documents — falling back");
      source = "fallback";
    }
  } else {
    console.log(`[files] llm error ${llmResult.error} — falling back`);
    source = "fallback";
  }
  if (!files) {
    files = fallbackProjectFiles(input, idea, research);
    source = "fallback";
  }

  res.json({
    ok: true,
    source,
    provider,
    engine: engineReceipt(engine, llmResult, Date.now() - engineStartedAt),
    files,
  });
});

// ----------------------------------------------------------------- /api/models
app.get("/api/models", (_req, res) => {
  res.json({
    ok: true,
    base_url: NVIDIA_BASE_URL,
    default_model: NVIDIA_DEFAULT_MODEL,
    models: NVIDIA_MODELS,
  });
});

// -------------------------------------------------------- /api/nvidia/verify
// Validates a visitor-supplied NVIDIA key without ever logging or storing it.
// GET /models is public on NVIDIA and does NOT prove a key — a real completion
// probe is the only honest check. Listing models is attached best-effort after
// the probe succeeds.
app.post("/api/nvidia/verify", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const key = typeof req.body?.api_key === "string" ? req.body.api_key.trim() : "";
  const model = typeof req.body?.model === "string" && isValidModelId(req.body.model) ? req.body.model.trim() : NVIDIA_DEFAULT_MODEL;

  if (!isValidNvidiaKey(key)) {
    return res.status(422).json({
      ok: false,
      error: "invalid_request",
      message: "Expected an NVIDIA key: 20-200 characters, no spaces.",
    });
  }

  const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

  let probeStatus = 0;
  try {
    const probe = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with the single word: ready" }],
        max_tokens: 8,
        temperature: 0,
        stream: false,
      }),
      signal: AbortSignal.timeout(20000),
    });
    probeStatus = probe.status;
    if (probe.status === 401 || probe.status === 403) {
      return res.json({ ok: false, error: "invalid_key", message: "NVIDIA rejected this key (401/403)." });
    }
    if (probe.status === 404) {
      return res.json({
        ok: false,
        error: "model_unavailable",
        message: `The key may be valid, but NVIDIA does not serve ${model} for this account.`,
        checked_model: model,
      });
    }
    if (probe.status === 429) {
      // The key authenticated; the account is rate limited right now.
      return res.json({ ok: true, rate_limited: true, models_count: null, sample_models: [], model_listed: null, checked_model: model });
    }
    if (!probe.ok) {
      return res.json({ ok: false, error: "unreachable", message: `NVIDIA answered ${probe.status} for this model.` });
    }
  } catch {
    return res.json({ ok: false, error: "unreachable", message: "Could not reach NVIDIA. Check your connection." });
  }

  // Key authenticated. Model catalogue is best-effort (public endpoint).
  let modelsCount = null;
  let sampleModels = [];
  let modelListed = null;
  try {
    const modelsRes = await fetch(`${NVIDIA_BASE_URL}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(12000) });
    if (modelsRes.ok) {
      const data = await modelsRes.json().catch(() => null);
      const ids = Array.isArray(data?.data)
        ? data.data.map((entry) => (typeof entry?.id === "string" ? entry.id : "")).filter(Boolean)
        : [];
      modelsCount = ids.length;
      sampleModels = ids.slice(0, 12);
      modelListed = ids.length > 0 ? ids.includes(model) : null;
    }
  } catch {
    /* listing is optional */
  }

  return res.json({
    ok: true,
    status: probeStatus,
    models_count: modelsCount,
    sample_models: sampleModels,
    model_listed: modelListed,
    checked_model: model,
  });
});

// ------------------------------------------------- /api/generate/stream (SSE)
// Live generation: streams the model's reasoning/content while it composes, drives
// the three labelled idea slots, and ends with the same payload as /api/generate.
// A provider failure still ends with `done` + deterministic ideas (honest fallback).
app.post("/api/generate/stream", async (req, res) => {
  const parsed = parseGenerateInput(req.body);
  if (parsed.error) return res.status(422).json({ ok: false, error: "validation_failed", ...parsed.error });
  const parsedEngine = parseEngine(req.body);
  if (parsedEngine.error) return res.status(422).json({ ok: false, error: "validation_failed", ...parsedEngine.error });

  const input = parsed.input;
  const engine = parsedEngine.engine;

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders?.();

  const send = (event, payload) => {
    if (res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const abort = new AbortController();
  res.on("close", () => abort.abort());

  send("phase", { stage: "profile", label: "Brief locked" });
  send("slot", { index: 0, state: "waiting" });
  send("slot", { index: 1, state: "waiting" });
  send("slot", { index: 2, state: "waiting" });

  let reasoningBuffer = "";
  let contentBuffer = "";
  let announced = false;
  const announceComposing = () => {
    if (announced) return;
    announced = true;
    send("phase", { stage: "stream", label: "Model is composing" });
    send("slot", { index: 0, state: "composing" });
    send("slot", { index: 1, state: "composing" });
    send("slot", { index: 2, state: "composing" });
  };
  const flush = () => {
    if (reasoningBuffer.length > 0) {
      send("reasoning", { text: reasoningBuffer });
      reasoningBuffer = "";
    }
    if (contentBuffer.length > 0) {
      send("content", { text: contentBuffer });
      contentBuffer = "";
    }
  };
  const flusher = setInterval(flush, 80);
  const engineStartedAt = Date.now();

  try {
    send("phase", { stage: "engine", label: "Calling NVIDIA" });
    const { system, user } = buildGeneratePrompt(input);
    const llmResult = await callLlmStream(
      system,
      user,
      engine,
      {
        onReasoning: (chunk) => {
          announceComposing();
          reasoningBuffer += chunk;
        },
        onContent: (chunk) => {
          announceComposing();
          contentBuffer += chunk;
        },
      },
      16384,
      abort.signal,
    );

    clearInterval(flusher);
    flush();

    let source = "llm";
    let provider = null;
    let candidates = null;
    if ("text" in llmResult) {
      provider = llmResult.provider;
      const parsedModel = parseJsonObject(llmResult.text);
      const rawIdeas = parsedModel?.ideas;
      if (Array.isArray(rawIdeas) && rawIdeas.length > 0) candidates = rawIdeas;
    }
    if (candidates === null) {
      source = "fallback";
      send("phase", { stage: "fallback", label: "Provider unavailable — deterministic templates" });
      candidates = generateFallbackIdeas(input);
    }

    send("phase", { stage: "guard", label: "Extracting and sanitising JSON" });
    let discardedCount = 0;
    const clean = [];
    for (const idea of candidates) {
      const sanitized = sanitizeIdea(idea);
      if (sanitized) clean.push(sanitized);
      else discardedCount++;
    }
    if (clean.length === 0) {
      for (const idea of generateFallbackIdeas(input)) {
        const sanitized = sanitizeIdea(idea);
        if (sanitized) clean.push(sanitized);
      }
      source = "fallback";
    }

    send("phase", { stage: "rank", label: "Ranking by fit" });
    const ranked = rankIdeas(clean, input.interests, input.skills);
    const ideas = ranked.map(({ id, title, domain, summary, why_fits, difficulty, duration_weeks, features, stack, skills_used, roadmap, fit }) => ({
      id, title, domain, summary, why_fits, difficulty, duration_weeks, features, stack, skills_used, roadmap, fit,
    }));

    for (let index = 0; index < Math.min(3, ideas.length); index++) {
      send("slot", { index, state: "ready" });
    }

    send("done", {
      ok: true,
      source,
      provider,
      requested_count: input.count,
      returned_count: ideas.length,
      discarded_count: discardedCount,
      engine: engineReceipt(engine, llmResult, Date.now() - engineStartedAt),
      ideas,
    });
  } catch (error) {
    clearInterval(flusher);
    console.log(`[generate/stream] failed: ${error.message}`);
    try {
      const fallbackIdeas = generateFallbackIdeas(input).map((idea) => sanitizeIdea(idea)).filter(Boolean);
      const ranked = rankIdeas(fallbackIdeas, input.interests, input.skills);
      send("done", {
        ok: true,
        source: "fallback",
        provider: null,
        requested_count: input.count,
        returned_count: ranked.length,
        discarded_count: 0,
        engine: engineReceipt(engine, { error: "stream_failed" }, Date.now() - engineStartedAt),
        ideas: ranked.map(({ id, title, domain, summary, why_fits, difficulty, duration_weeks, features, stack, skills_used, roadmap, fit }) => ({
          id, title, domain, summary, why_fits, difficulty, duration_weeks, features, stack, skills_used, roadmap, fit,
        })),
      });
    } catch {
      send("error", { message: "Generation failed before any ideas were produced.", code: "stream_failed" });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

// ---------------------------------------------------- /api/project-files/plan
// The ordered request plan the Documents workspace follows (server truth).
app.get("/api/project-files/plan", (_req, res) => {
  res.json({
    ok: true,
    sibling_context_limit: SIBLING_DOC_CONTEXT_LIMIT,
    documents: DOC_PLAN.map((spec) => ({
      file: spec.file,
      key: spec.key,
      label: spec.label,
      title: spec.title,
      purpose: spec.purpose,
    })),
  });
});

// ------------------------------------------- /api/project-files/:doc (per file)
// One AI request per document. Every request receives the COMPLETE project context
// plus the already-generated sibling documents, so nothing is lost between files.
function parseDocInput(body) {
  const parsed = parseGenerateInput(body);
  if (parsed.input) return parsed.input;
  const list = (value) =>
    (Array.isArray(value) ? value : []).map((item) => String(item).trim()).filter((item) => item.length > 0);
  return {
    interests: list(body?.interests),
    skills: list(body?.skills),
    languages: list(body?.languages).slice(0, 12),
    layers: list(body?.layers).slice(0, 12),
    difficulty: "medium",
    duration_weeks:
      typeof body?.duration_weeks === "number" && Number.isFinite(body.duration_weeks)
        ? Math.min(52, Math.max(1, Math.round(body.duration_weeks)))
        : 12,
    count: 3,
    ...(typeof body?.notes === "string" && body.notes.trim().length > 0 ? { notes: body.notes.slice(0, 1000) } : {}),
  };
}

function cleanDocument(text, spec) {
  let out = String(text).trim();
  const fence = out.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
  if (fence) out = fence[1].trim();
  out = out.replace(/^<think>[\s\S]*?<\/think>\s*/i, "");
  if (!/^#{1,2}\s/.test(out)) {
    out = `# ${spec.file.replace(/\.md$/i, "")} — ${spec.title}\n\n${out}`;
  }
  return out;
}

app.post("/api/project-files/:doc", async (req, res) => {
  try {
  const file = resolveDocFile(req.params.doc);
  if (!file) {
    return res.status(422).json({
      ok: false,
      error: "validation_failed",
      message: "Unknown document.",
      fields: { doc: `Expected one of: ${DOC_PLAN.map((spec) => spec.key).join(", ")}.` },
    });
  }
  const parsedEngine = parseEngine(req.body);
  if (parsedEngine.error) {
    return res.status(422).json({ ok: false, error: "validation_failed", ...parsedEngine.error });
  }
  const body = req.body ?? {};
  const idea = sanitizeIdea(body.idea);
  if (!idea) {
    return res.status(422).json({ ok: false, error: "validation_failed", message: "Idea is not valid.", fields: { idea: "Required." } });
  }

  const input = parseDocInput(body);
  const research = (body.research ?? {}) || {};
  const spec = docSpecFor(file);

  // Sibling documents: only canonical names, each truncated by the shared budget.
  const siblings = {};
  const supplied = body.context && typeof body.context === "object" ? body.context.docs : null;
  if (supplied && typeof supplied === "object") {
    for (const siblingSpec of DOC_PLAN) {
      const content = supplied[siblingSpec.file];
      if (typeof content === "string" && content.trim().length > 0) {
        siblings[siblingSpec.file] = content.length > SIBLING_DOC_CONTEXT_LIMIT
          ? content.slice(0, SIBLING_DOC_CONTEXT_LIMIT)
          : content;
      }
    }
  }

  const engine = parsedEngine.engine;
  const engineStartedAt = Date.now();
  const { system, user } = buildDocPrompt(file, idea, input, research, siblings);
  const llmResult = await callLlm(system, user, engine);

  let source = "llm";
  let provider = null;
  let content = null;
  if ("text" in llmResult) {
    provider = llmResult.provider;
    content = cleanDocument(llmResult.text, spec);
  }
  if (!content || content.length < 120) {
    console.log(`[project-files/${spec.key}] model output unusable — template fallback`);
    const pack = fallbackProjectFiles(input, idea, research);
    content = pack[spec.file] ?? null;
    source = "fallback";
  }
  if (!content) {
    return res.status(500).json({ ok: false, error: "internal_error", message: "Could not produce this document." });
  }

  res.json({
    ok: true,
    doc: spec.file,
    content,
    source,
    provider,
    engine: engineReceipt(engine, llmResult, Date.now() - engineStartedAt),
  });
  } catch (error) {
    console.log(`[project-files] failed: ${error.message}`);
    if (!res.headersSent) {
      res.status(500).json({ ok: false, error: "internal_error", message: "Could not produce this document." });
    }
  }
});

// -------------------------------------------------------- static client build
const dist = path.join(__dirname, "..", "dist");
app.use(express.static(dist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(dist, "index.html"), (err) => err && next());
});

// Only listen when executed directly (not in serverless environment like Vercel)
if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`[ideaforge] server on :${PORT} (db:${dbConfigured() ? "on" : "off"})`);
  });
}

export { app };
export default app;