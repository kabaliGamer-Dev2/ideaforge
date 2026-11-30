import { getSessionId } from "@/lib/session";
import type {
  ClientIdea,
  MentorIntent,
  MentorMessage,
  ProjectFiles,
  ResearchDossier,
} from "@/lib/types";
import type { GeneratedResult, Profile, Source } from "@/lib/workspace";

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

function profileBody(profile: Profile): Record<string, unknown> {
  return {
    interests: profile.interests,
    skills: profile.skills,
    difficulty: profile.difficulty,
    duration_weeks: profile.duration_weeks,
    count: 3,
    user_model: "nvidia",
  };
}

export async function generateIdeas(profile: Profile): Promise<GeneratedResult> {
  const payload = await postJson<{
    source: Source;
    provider: string | null;
    requested_count: number;
    returned_count: number;
    discarded_count: number;
    ideas: ClientIdea[];
  }>("/api/generate", {
    ...profileBody(profile),
    session_id: getSessionId(),
  });
  return {
    ideas: payload.ideas,
    source: payload.source,
    provider: payload.provider ?? null,
    requestedCount: payload.requested_count ?? 3,
    returnedCount: payload.returned_count ?? payload.ideas.length,
    discardedCount: payload.discarded_count ?? 0,
    // The request profile is the immutable snapshot for this generation; later
    // form edits must never change research/files/handoff payloads.
    profile,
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
): Promise<{ dossier: ResearchDossier; source: Source; provider: string | null }> {
  const payload = await postJson<{
    source: Source;
    provider: string | null;
    dossier: ResearchDossier;
  }>("/api/research", {
    ...profileBody(profile),
    idea,
  });
  return { dossier: payload.dossier, source: payload.source, provider: payload.provider ?? null };
}

export async function generateProjectFiles(
  idea: ClientIdea,
  profile: Profile,
  research?: ResearchDossier,
): Promise<{ files: ProjectFiles; source: Source; provider: string | null }> {
  const payload = await postJson<{
    source: Source;
    provider: string | null;
    files: ProjectFiles;
  }>("/api/project-files", {
    ...profileBody(profile),
    idea,
    ...(research ? { research } : {}),
  });
  return { files: payload.files, source: payload.source, provider: payload.provider ?? null };
}

export async function askMentor(input: {
  ideaId: string;
  message: string;
  history: MentorMessage[];
}): Promise<{ reply: string; source: Source; intent: MentorIntent }> {
  const payload = await postJson<{ reply: string; source: Source; intent: MentorIntent }>(
    "/api/mentor",
    {
      idea_id: input.ideaId,
      session_id: getSessionId(),
      message: input.message,
      history: input.history,
    },
  );
  return { reply: payload.reply, source: payload.source, intent: payload.intent };
}

export interface Health {
  ok: boolean;
  service: string;
  version: string;
  time: string;
  llm_configured: boolean;
  db_configured: boolean;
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
