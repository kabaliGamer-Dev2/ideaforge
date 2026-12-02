import { getSessionId } from "@/lib/session";
import type {
  ClientIdea,
  MentorIntent,
  MentorMessage,
  ProjectFiles,
  ResearchDossier,
} from "@/lib/types";
import type {
  GeneratedResult,
  EngineReceipt,
  EngineSettings,
  ModelCatalogue,
  Profile,
  Source,
} from "@/lib/workspace";

export class ApiError extends Error {
  readonly code: number;
  readonly retryable: boolean;

  constructor(code: number, message: string, retryable: boolean) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.retryable = retryable;
  }
}

export interface Failure {
  message: string;
  code: number;
  retryable: boolean;
}

export function toFailure(error: unknown): Failure {
  if (error instanceof ApiError) {
    return { message: error.message, code: error.code, retryable: error.retryable };
  }
  return {
    message: "Something went wrong while talking to the server. Try again.",
    code: 0,
    retryable: true,
  };
}

const REQUEST_FAILED = "The server could not complete the request.";
const VALIDATION_FAILED = "Some profile details were rejected. Check the fields and try again.";

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check the connection and try again.", true);
  }
  let payload: { ok?: boolean; message?: string } | null = null;
  try {
    payload = (await response.json()) as { ok?: boolean; message?: string };
  } catch {
    payload = null;
  }
  if (!response.ok || payload === null || payload.ok !== true) {
    const message =
      payload?.message ??
      (response.status === 422 ? VALIDATION_FAILED : REQUEST_FAILED);
    throw new ApiError(response.status, message, response.status === 429 || response.status >= 500);
  }
  return payload as T;
}

/**
 * The engine contract sent with every model-backed request. The visitor's key is
 * included ONLY by the caller that owns a stored key and ONLY for a real request;
 * this helper never persists or logs it.
 */
function engineBody(engine: EngineSettings, apiKey: string | null): Record<string, unknown> {
  return {
    nvidia_model: engine.model,
    temperature: engine.temperature,
    top_p: engine.top_p,
    max_tokens: engine.max_tokens,
    enable_thinking: engine.enable_thinking,
    ...(apiKey && apiKey.length > 0 ? { nvidia_api_key: apiKey } : {}),
  };
}

function profileBody(profile: Profile): Record<string, unknown> {
  return {
    interests: profile.interests,
    skills: profile.skills,
    difficulty: profile.difficulty,
    duration_weeks: profile.duration_weeks,
    count: 3,
    user_model: "nvidia",
    ...(profile.notes.trim().length > 0 ? { notes: profile.notes } : {}),
  };
}

interface GenerateResponse {
  source: Source;
  provider: string | null;
  requested_count: number;
  returned_count: number;
  discarded_count: number;
  engine: EngineReceipt;
  ideas: ClientIdea[];
}

export async function generateIdeas(
  profile: Profile,
  engine: EngineSettings,
  apiKey: string | null,
): Promise<GeneratedResult> {
  const payload = await postJson<GenerateResponse>("/api/generate", {
    ...profileBody(profile),
    ...engineBody(engine, apiKey),
    session_id: getSessionId(),
  });
  return {
    ideas: payload.ideas,
    source: payload.source,
    provider: payload.provider ?? null,
    requestedCount: payload.requested_count ?? 3,
    returnedCount: payload.returned_count ?? payload.ideas.length,
    discardedCount: payload.discarded_count ?? 0,
    // The request profile/engine are the immutable snapshots for this generation;
    // later form edits must never change research/files/handoff payloads.
    profile,
    engine,
    receipt: payload.engine,
  };
}

export async function saveIdea(idea: ClientIdea): Promise<{ id: string }> {
  const payload = await postJson<{ id: string }>("/api/ideas", {
    session_id: getSessionId(),
    idea,
  });
  return { id: payload.id };
}

export async function researchIdea(
  idea: ClientIdea,
  profile: Profile,
  engine: EngineSettings,
  apiKey: string | null,
): Promise<{ dossier: ResearchDossier; source: Source; provider: string | null }> {
  const payload = await postJson<{
    source: Source;
    provider: string | null;
    engine: EngineReceipt;
    dossier: ResearchDossier;
  }>("/api/research", {
    ...profileBody(profile),
    ...engineBody(engine, apiKey),
    idea,
  });
  return { dossier: payload.dossier, source: payload.source, provider: payload.provider ?? null };
}

export async function generateProjectFiles(
  idea: ClientIdea,
  profile: Profile,
  engine: EngineSettings,
  apiKey: string | null,
  research?: ResearchDossier,
): Promise<{ files: ProjectFiles; source: Source; provider: string | null }> {
  const payload = await postJson<{
    source: Source;
    provider: string | null;
    engine: EngineReceipt;
    files: ProjectFiles;
  }>("/api/project-files", {
    ...profileBody(profile),
    ...engineBody(engine, apiKey),
    idea,
    ...(research ? { research } : {}),
  });
  return { files: payload.files, source: payload.source, provider: payload.provider ?? null };
}

export async function askMentor(input: {
  ideaId: string;
  message: string;
  history: MentorMessage[];
  engine: EngineSettings;
  apiKey: string | null;
}): Promise<{ reply: string; source: Source; intent: MentorIntent }> {
  const payload = await postJson<{ reply: string; source: Source; intent: MentorIntent }>(
    "/api/mentor",
    {
      idea_id: input.ideaId,
      session_id: getSessionId(),
      message: input.message,
      history: input.history,
      ...engineBody(input.engine, input.apiKey),
    },
  );
  return { reply: payload.reply, source: payload.source, intent: payload.intent };
}

export async function getModels(signal?: AbortSignal): Promise<ModelCatalogue> {
  let response: Response;
  try {
    response = await fetch("/api/models", { signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Could not load the model catalogue.", true);
  }
  if (!response.ok) throw new ApiError(response.status, "Could not load the model catalogue.", true);
  const payload = (await response.json()) as {
    ok?: boolean;
    base_url?: string;
    default_model?: string;
    models?: ModelCatalogue["models"];
  };
  if (payload.ok !== true || !Array.isArray(payload.models) || typeof payload.default_model !== "string") {
    throw new ApiError(response.status, "The model catalogue was not valid.", false);
  }
  return {
    base_url: payload.base_url ?? "",
    default_model: payload.default_model,
    models: payload.models,
  };
}

export type VerifyResult =
  | {
      kind: "valid";
      modelsCount: number | null;
      modelListed: boolean | null;
      rateLimited: boolean;
    }
  | {
      kind: "invalid_key" | "model_unavailable" | "unreachable" | "invalid_request";
      message: string;
    };

/**
 * Real completion probe (`POST /api/nvidia/verify`). The draft key is used for
 * this call only; the backend never logs or stores it and sets no-store.
 */
export async function verifyKey(apiKey: string, model: string): Promise<VerifyResult> {
  let response: Response;
  try {
    response = await fetch("/api/nvidia/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, model }),
    });
  } catch {
    return { kind: "unreachable", message: "Could not reach the server. Check the connection." };
  }
  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }
  if (payload === null) {
    return { kind: "unreachable", message: "The verification endpoint did not answer." };
  }
  if (payload.ok === true) {
    return {
      kind: "valid",
      modelsCount: typeof payload.models_count === "number" ? payload.models_count : null,
      modelListed: typeof payload.model_listed === "boolean" ? payload.model_listed : null,
      rateLimited: payload.rate_limited === true,
    };
  }
  const error = typeof payload.error === "string" ? payload.error : "unreachable";
  const message =
    typeof payload.message === "string"
      ? payload.message
      : "The key could not be verified. Try again.";
  if (error === "invalid_key" || error === "model_unavailable" || error === "invalid_request") {
    return { kind: error, message };
  }
  return { kind: "unreachable", message };
}

export interface Health {
  ok: boolean;
  service: string;
  version: string;
  time: string;
  llm_configured: boolean;
  db_configured: boolean;
  provider_policy?: string;
  nvidia_default_model?: string;
  nvidia_key_present?: boolean;
}

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  let response: Response;
  try {
    response = await fetch("/api/health", { signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Status unavailable. The server did not answer.", true);
  }
  if (!response.ok) throw new ApiError(response.status, "Status unavailable.", true);
  return (await response.json()) as Health;
}
