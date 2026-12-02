import type {
  ClientIdea,
  Difficulty,
  MentorIntent,
  ResearchDossier,
} from "@/lib/types";
import { DEFAULT_ENGINE_PARAMS, NVIDIA_DEFAULT_MODEL, type NvidiaModelSpec } from "@/lib/models";
import { readStoredKey, type StoredNvidiaKey } from "@/lib/nvidia";
import { DOC_PLAN, SIBLING_DOC_CONTEXT_LIMIT, type DocKey, type DocSpec } from "@/lib/docs";

export type ViewId = "atelier" | "ideas" | "project" | "documents" | "guide" | "settings";
export type Source = "llm" | "fallback";

export interface Profile {
  interests: string[];
  /** Explicitly chosen tools from the derived catalogue (languages/layers add more). */
  skills: string[];
  /** Atelier v3 material: languages the project is built with. */
  languages: string[];
  /** Atelier v3 structure: full-stack layers, ordered. */
  layers: string[];
  difficulty: Difficulty;
  duration_weeks: number;
  /** Project description, passed verbatim into every prompt (max 1,000 chars). */
  notes: string;
}

export interface EngineSettings {
  model: string;
  temperature: number;
  top_p: number;
  max_tokens: number;
  enable_thinking: boolean;
}

export interface EngineReceipt {
  provider: string | null;
  model: string | null;
  key_source: string | null;
  requested_model: string | null;
  thinking: boolean;
  temperature: number;
  top_p: number;
  max_tokens: number;
  elapsed_ms: number;
}

export interface ModelCatalogue {
  base_url: string;
  default_model: string;
  models: NvidiaModelSpec[];
}

export const DEFAULT_ENGINE: EngineSettings = {
  model: NVIDIA_DEFAULT_MODEL,
  temperature: DEFAULT_ENGINE_PARAMS.temperature,
  top_p: DEFAULT_ENGINE_PARAMS.topP,
  max_tokens: DEFAULT_ENGINE_PARAMS.maxTokens,
  enable_thinking: DEFAULT_ENGINE_PARAMS.thinking,
};

export const DEFAULT_PROFILE: Profile = {
  interests: [],
  skills: [],
  languages: [],
  layers: [],
  difficulty: "medium",
  duration_weeks: 12,
  notes: "",
};

export type Async<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string; code: number; retryable: boolean };

export interface GeneratedResult {
  ideas: ClientIdea[];
  source: Source;
  provider: string | null;
  requestedCount: number;
  returnedCount: number;
  discardedCount: number;
  profile: Profile;
  engine: EngineSettings;
  receipt: EngineReceipt;
}

export type GenerationState =
  | { status: "idle" }
  | { status: "loading"; previous: GeneratedResult | null }
  | { status: "ready"; data: GeneratedResult }
  | { status: "error"; message: string; code: number; retryable: boolean };

/* ═══ Streaming generation (Ideas owns the workspace; App owns the stream) ═══ */

export type StreamStage = "profile" | "engine" | "stream" | "guard" | "rank";
export type PhaseStatus = "waiting" | "running" | "done" | "error";
export type SlotState = "waiting" | "composing" | "ready" | "failed";
export const STREAM_STAGES: StreamStage[] = ["profile", "engine", "stream", "guard", "rank"];

export interface StreamState {
  status: "idle" | "streaming" | "done" | "cancelled" | "error";
  phases: Record<StreamStage, PhaseStatus>;
  phaseLabels: string[];
  reasoning: string;
  reasoningChars: number;
  contentChars: number;
  slots: [SlotState, SlotState, SlotState];
  fallback: boolean;
  error: { message: string; code: number } | null;
  startedAt: number | null;
}

export function initialStream(): StreamState {
  return {
    status: "idle",
    phases: { profile: "waiting", engine: "waiting", stream: "waiting", guard: "waiting", rank: "waiting" },
    phaseLabels: [],
    reasoning: "",
    reasoningChars: 0,
    contentChars: 0,
    slots: ["waiting", "waiting", "waiting"],
    fallback: false,
    error: null,
    startedAt: null,
  };
}

/* ═══ Documents: five separate requests, five honest states ═══ */

export interface DocEntry {
  status: "idle" | "queued" | "generating" | "done" | "failed";
  content: string | null;
  source: Source | null;
  provider: string | null;
  error: string | null;
  chars: number;
  elapsedMs: number | null;
  stale: boolean;
  /** Earlier documents carried in this request's `context.docs`. */
  carriedFiles: string[];
}

export interface DocsState {
  plan: DocSpec[];
  planStatus: "idle" | "loading" | "ready" | "error";
  planError: string | null;
  siblingLimit: number;
  entries: Record<DocKey, DocEntry>;
  activeKey: DocKey | null;
}

export function emptyDocEntry(): DocEntry {
  return {
    status: "idle",
    content: null,
    source: null,
    provider: null,
    error: null,
    chars: 0,
    elapsedMs: null,
    stale: false,
    carriedFiles: [],
  };
}

export function initialDocs(): DocsState {
  return {
    plan: DOC_PLAN as DocSpec[],
    planStatus: "idle",
    planError: null,
    siblingLimit: SIBLING_DOC_CONTEXT_LIMIT,
    entries: Object.fromEntries(DOC_PLAN.map((spec) => [spec.key, emptyDocEntry()])) as Record<DocKey, DocEntry>,
    activeKey: null,
  };
}

export type SaveState =
  | { status: "idle" }
  | { status: "loading"; clientId: string }
  | { status: "ready"; clientId: string; dbId: string }
  | { status: "error"; clientId: string | null; message: string };

export type ResearchState =
  | { status: "idle" }
  | { status: "loading"; ideaId: string }
  | {
      status: "ready";
      ideaId: string;
      dossier: ResearchDossier;
      source: Source;
      provider: string | null;
    }
  | { status: "error"; ideaId: string; message: string };

export interface MentorTurn {
  role: "user" | "assistant";
  content: string;
  pending?: boolean;
  source?: Source;
  intent?: MentorIntent;
}

export interface MentorState {
  turns: MentorTurn[];
  pending: boolean;
  error: string | null;
}

export interface ToastState {
  id: number;
  message: string;
  tone: "info" | "success" | "error";
}

export interface WorkspaceState {
  profile: Profile;
  engine: EngineSettings;
  key: StoredNvidiaKey | null;
  models: Async<ModelCatalogue>;
  generation: GenerationState;
  generationError: { message: string; code: number; retryable: boolean } | null;
  stream: StreamState;
  selectedIdeaId: string | null;
  save: SaveState;
  research: ResearchState;
  docs: DocsState;
  mentor: MentorState;
  toast: ToastState | null;
}

export interface Gates {
  ideas: boolean;
  project: boolean;
  documents: boolean;
  mentor: boolean;
}

const storedKeyAtStart = readStoredKey();

export const initialWorkspace: WorkspaceState = {
  profile: { ...DEFAULT_PROFILE },
  engine: { ...DEFAULT_ENGINE },
  key: storedKeyAtStart,
  models: { status: "idle" },
  generation: { status: "idle" },
  generationError: null,
  stream: initialStream(),
  selectedIdeaId: null,
  save: { status: "idle" },
  research: { status: "idle" },
  docs: initialDocs(),
  mentor: { turns: [], pending: false, error: null },
  toast: null,
};

export function selectedIdeaOf(state: WorkspaceState): ClientIdea | null {
  if (state.generation.status !== "ready") return null;
  if (state.selectedIdeaId === null) return null;
  return state.generation.data.ideas.find((idea) => idea.id === state.selectedIdeaId) ?? null;
}

export function generationProfileOf(state: WorkspaceState): Profile | null {
  if (state.generation.status === "ready") return state.generation.data.profile;
  return null;
}

export function generationEngineOf(state: WorkspaceState): EngineSettings | null {
  if (state.generation.status === "ready") return state.generation.data.engine;
  return null;
}

function sameList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a.map((item) => item.toLowerCase()));
  return b.every((item) => set.has(item.toLowerCase()));
}

export function profilesEqual(a: Profile, b: Profile): boolean {
  return (
    a.difficulty === b.difficulty &&
    a.duration_weeks === b.duration_weeks &&
    sameList(a.interests, b.interests) &&
    sameList(a.skills, b.skills) &&
    sameList(a.languages, b.languages) &&
    sameList(a.layers, b.layers) &&
    (a.notes ?? "").trim() === (b.notes ?? "").trim()
  );
}

export function enginesEqual(a: EngineSettings, b: EngineSettings): boolean {
  return (
    a.model === b.model &&
    a.temperature === b.temperature &&
    a.top_p === b.top_p &&
    a.max_tokens === b.max_tokens &&
    a.enable_thinking === b.enable_thinking
  );
}

export function isGenerationStale(state: WorkspaceState): boolean {
  if (state.generation.status !== "ready") return false;
  return (
    !profilesEqual(state.profile, state.generation.data.profile) ||
    !enginesEqual(state.engine, state.generation.data.engine)
  );
}

export function gatesFor(state: WorkspaceState): Gates {
  const generationReady =
    state.generation.status === "ready" && state.generation.data.ideas.length > 0;
  const streaming = state.stream.status === "streaming";
  const streamFailed = state.stream.status === "error" || state.stream.status === "cancelled";
  const ideas = generationReady || streaming || streamFailed;
  const project = generationReady && selectedIdeaOf(state) !== null;
  const saveReady =
    state.save.status === "ready" && selectedIdeaOf(state) !== null && state.save.clientId === state.selectedIdeaId;
  return { ideas, project, documents: project, mentor: saveReady };
}

let toastSeq = 0;
export function nextToastId(): number {
  toastSeq += 1;
  return toastSeq;
}

export type WorkspaceAction =
  | { type: "profile/changed"; profile: Profile }
  | { type: "engine/changed"; engine: EngineSettings }
  | { type: "key/saved"; key: StoredNvidiaKey }
  | { type: "key/forgotten" }
  | { type: "models/load" }
  | { type: "models/success"; catalogue: ModelCatalogue }
  | { type: "models/error"; message: string; code: number; retryable: boolean }
  | { type: "stream/start" }
  | { type: "stream/phase"; stage: string; label: string }
  | { type: "stream/reasoning"; text: string }
  | { type: "stream/content"; text: string }
  | { type: "stream/slot"; index: 0 | 1 | 2; state: "waiting" | "composing" | "ready" }
  | { type: "stream/done"; result: GeneratedResult }
  | { type: "stream/error"; message: string; code: number }
  | { type: "stream/cancel" }
  | { type: "idea/select"; id: string }
  | { type: "save/start"; clientId: string }
  | { type: "save/success"; dbId: string; clientId: string }
  | { type: "save/error"; message: string; clientId: string }
  | { type: "research/start"; ideaId: string }
  | {
      type: "research/success";
      ideaId: string;
      dossier: ResearchDossier;
      source: Source;
      provider: string | null;
    }
  | { type: "research/error"; ideaId: string; message: string }
  | { type: "docs/plan/loading" }
  | { type: "docs/plan/success"; plan: DocSpec[]; siblingLimit: number }
  | { type: "docs/plan/error"; message: string }
  | { type: "docs/reset" }
  | { type: "docs/select"; key: DocKey }
  | { type: "docs/start"; key: DocKey; carriedFiles: string[] }
  | {
      type: "docs/success";
      key: DocKey;
      content: string;
      source: Source;
      provider: string | null;
      chars: number;
      elapsedMs: number | null;
    }
  | { type: "docs/error"; key: DocKey; message: string; elapsedMs: number | null }
  | { type: "docs/stale-all" }
  | { type: "mentor/start"; message: string }
  | { type: "mentor/success"; reply: string; source: Source; intent: MentorIntent }
  | { type: "mentor/error"; message: string }
  | { type: "toast/show"; message: string; tone: ToastState["tone"] }
  | { type: "toast/clear"; id: number }
  | { type: "workspace/reset" };

function laterKeys(plan: DocSpec[], key: DocKey): Set<DocKey> {
  const index = plan.findIndex((spec) => spec.key === key);
  if (index < 0) return new Set();
  return new Set(plan.slice(index + 1).map((spec) => spec.key));
}

export function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.type) {
    case "profile/changed":
      return { ...state, profile: action.profile };

    case "engine/changed":
      return { ...state, engine: action.engine };

    case "key/saved":
      return { ...state, key: action.key };

    case "key/forgotten":
      return { ...state, key: null };

    case "models/load":
      return { ...state, models: { status: "loading" } };

    case "models/success":
      return { ...state, models: { status: "ready", data: action.catalogue } };

    case "models/error":
      return {
        ...state,
        models: { status: "error", message: action.message, code: action.code, retryable: action.retryable },
      };

    case "stream/start":
      return {
        ...state,
        stream: { ...initialStream(), status: "streaming", startedAt: Date.now(), phases: { ...initialStream().phases } },
        generation: {
          status: "loading",
          previous: state.generation.status === "ready" ? state.generation.data : null,
        },
        generationError: null,
      };

    case "stream/phase": {
      const stage = action.stage as StreamStage | "fallback";
      const phases = { ...state.stream.phases };
      if (stage === "fallback") {
        phases.stream = "done";
        phases.guard = "done";
      } else if (STREAM_STAGES.includes(stage as StreamStage)) {
        const known = stage as StreamStage;
        // Everything before the new stage is done; the new stage runs.
        for (const candidate of STREAM_STAGES) {
          if (candidate === known) break;
          if (phases[candidate] !== "error") phases[candidate] = "done";
        }
        if (phases[known] !== "done") phases[known] = "running";
      }
      return {
        ...state,
        stream: {
          ...state.stream,
          phases,
          fallback: state.stream.fallback || stage === "fallback",
          phaseLabels: action.label ? [...state.stream.phaseLabels, action.label] : state.stream.phaseLabels,
        },
      };
    }

    case "stream/reasoning": {
      const reasoning = state.stream.reasoning + action.text;
      return {
        ...state,
        stream: {
          ...state.stream,
          reasoning,
          reasoningChars: reasoning.length,
        },
      };
    }

    case "stream/content":
      return {
        ...state,
        stream: { ...state.stream, contentChars: state.stream.contentChars + action.text.length },
      };

    case "stream/slot": {
      const slots = [...state.stream.slots] as StreamState["slots"];
      slots[action.index] = action.state;
      return { ...state, stream: { ...state.stream, slots } };
    }

    case "stream/done": {
      const returned = action.result.returnedCount;
      const slots: StreamState["slots"] = [0, 1, 2].map((index) =>
        index < returned ? "ready" : "failed",
      ) as StreamState["slots"];
      const phases: Record<StreamStage, PhaseStatus> = {
        profile: "done",
        engine: "done",
        stream: "done",
        guard: "done",
        rank: "done",
      };
      return {
        ...state,
        generation: { status: "ready", data: action.result },
        generationError: null,
        selectedIdeaId: null,
        save: { status: "idle" },
        research: { status: "idle" },
        docs: initialDocs(),
        mentor: { turns: [], pending: false, error: null },
        stream: {
          ...state.stream,
          status: "done",
          phases,
          slots,
          fallback: action.result.source === "fallback",
        },
      };
    }

    case "stream/error": {
      const previous = state.generation.status === "loading" ? state.generation.previous : null;
      return {
        ...state,
        generation: previous
          ? { status: "ready", data: previous }
          : { status: "error", message: action.message, code: action.code, retryable: true },
        generationError: { message: action.message, code: action.code, retryable: true },
        stream: {
          ...state.stream,
          status: "error",
          slots: ["failed", "failed", "failed"],
          error: { message: action.message, code: action.code },
        },
      };
    }

    case "stream/cancel":
      return {
        ...state,
        generation:
          state.generation.status === "loading" && state.generation.previous
            ? { status: "ready", data: state.generation.previous }
            : { status: "idle" },
        stream: {
          ...initialStream(),
          status: "cancelled",
          error: { message: "Generation cancelled — nothing was saved.", code: 0 },
        },
      };

    case "idea/select":
      if (state.selectedIdeaId === action.id) return state;
      return {
        ...state,
        selectedIdeaId: action.id,
        save: { status: "idle" },
        research: { status: "idle" },
        docs: initialDocs(),
        mentor: { turns: [], pending: false, error: null },
      };

    case "save/start":
      return { ...state, save: { status: "loading", clientId: action.clientId } };

    case "save/success":
      if (state.selectedIdeaId !== action.clientId) return state;
      return { ...state, save: { status: "ready", clientId: action.clientId, dbId: action.dbId } };

    case "save/error":
      return { ...state, save: { status: "error", clientId: action.clientId, message: action.message } };

    case "research/start":
      return { ...state, research: { status: "loading", ideaId: action.ideaId } };

    case "research/success":
      if (state.selectedIdeaId !== action.ideaId) return state;
      return {
        ...state,
        research: {
          status: "ready",
          ideaId: action.ideaId,
          dossier: action.dossier,
          source: action.source,
          provider: action.provider,
        },
        docs: {
          ...state.docs,
          entries: Object.fromEntries(
            Object.entries(state.docs.entries).map(([key, entry]) => [
              key,
              entry.status === "done" ? { ...entry, stale: true } : entry,
            ]),
          ) as Record<DocKey, DocEntry>,
        },
      };

    case "research/error":
      if (state.selectedIdeaId !== action.ideaId) return state;
      return { ...state, research: { status: "error", ideaId: action.ideaId, message: action.message } };

    case "docs/plan/loading":
      return { ...state, docs: { ...state.docs, planStatus: "loading", planError: null } };

    case "docs/plan/success":
      return {
        ...state,
        docs: {
          ...state.docs,
          plan: action.plan,
          planStatus: "ready",
          planError: null,
          siblingLimit: action.siblingLimit,
          entries: Object.fromEntries(
            action.plan.map((spec) => [spec.key, state.docs.entries[spec.key] ?? emptyDocEntry()]),
          ) as Record<DocKey, DocEntry>,
        },
      };

    case "docs/plan/error":
      return { ...state, docs: { ...state.docs, planStatus: "error", planError: action.message } };

    case "docs/reset":
      return { ...state, docs: { ...initialDocs(), plan: state.docs.plan, planStatus: state.docs.planStatus, siblingLimit: state.docs.siblingLimit } };

    case "docs/select":
      return { ...state, docs: { ...state.docs, activeKey: action.key } };

    case "docs/start":
      return {
        ...state,
        docs: {
          ...state.docs,
          activeKey: action.key,
          entries: {
            ...state.docs.entries,
            [action.key]: {
              ...state.docs.entries[action.key],
              status: "generating",
              error: null,
              carriedFiles: action.carriedFiles,
            },
          },
        },
      };

    case "docs/success": {
      const later = laterKeys(state.docs.plan, action.key);
      const entries = Object.fromEntries(
        Object.entries(state.docs.entries).map(([key, entry]) => {
          if (key === action.key) {
            return [
              key,
              {
                ...entry,
                status: "done",
                content: action.content,
                source: action.source,
                provider: action.provider,
                error: null,
                chars: action.chars,
                elapsedMs: action.elapsedMs,
                stale: false,
              },
            ];
          }
          if (later.has(key as DocKey) && entry.status === "done") {
            return [key, { ...entry, stale: true }];
          }
          return [key, entry];
        }),
      ) as Record<DocKey, DocEntry>;
      return { ...state, docs: { ...state.docs, entries } };
    }

    case "docs/error": {
      const entry = state.docs.entries[action.key];
      return {
        ...state,
        docs: {
          ...state.docs,
          entries: {
            ...state.docs.entries,
            [action.key]: {
              ...entry,
              status: "failed",
              error: action.message,
              elapsedMs: action.elapsedMs,
              stale: entry.content !== null ? true : entry.stale,
            },
          },
        },
      };
    }

    case "docs/stale-all":
      return {
        ...state,
        docs: {
          ...state.docs,
          entries: Object.fromEntries(
            Object.entries(state.docs.entries).map(([key, entry]) => [
              key,
              entry.status === "done" ? { ...entry, stale: true } : entry,
            ]),
          ) as Record<DocKey, DocEntry>,
        },
      };

    case "mentor/start": {
      const trimmed = action.message.trim();
      if (trimmed.length === 0) return state;
      const turns = state.mentor.turns;
      const last = turns[turns.length - 1];
      const retrying = last !== undefined && last.role === "user" && last.content === trimmed;
      const nextTurns: MentorTurn[] = retrying
        ? turns.map((turn, index) => (index === turns.length - 1 ? { ...turn, pending: true } : turn))
        : [
            ...turns.map((turn) => (turn.pending ? { ...turn, pending: false } : turn)),
            { role: "user", content: trimmed, pending: true },
          ];
      return { ...state, mentor: { turns: nextTurns, pending: true, error: null } };
    }

    case "mentor/success": {
      const settled = state.mentor.turns.map((turn) => (turn.pending ? { ...turn, pending: false } : turn));
      return {
        ...state,
        mentor: {
          turns: [
            ...settled,
            { role: "assistant", content: action.reply, source: action.source, intent: action.intent },
          ],
          pending: false,
          error: null,
        },
      };
    }

    case "mentor/error":
      return {
        ...state,
        mentor: {
          turns: state.mentor.turns.map((turn) => (turn.pending ? { ...turn, pending: false } : turn)),
          pending: false,
          error: action.message,
        },
      };

    case "toast/show":
      return { ...state, toast: { id: nextToastId(), message: action.message, tone: action.tone } };

    case "toast/clear":
      return state.toast?.id === action.id ? { ...state, toast: null } : state;

    case "workspace/reset":
      return {
        ...initialWorkspace,
        key: state.key,
        models: state.models,
        docs: { ...initialDocs(), plan: state.docs.plan, planStatus: state.docs.planStatus, siblingLimit: state.docs.siblingLimit },
      };

    default:
      return state;
  }
}
