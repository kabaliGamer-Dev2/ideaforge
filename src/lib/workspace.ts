import type { ClientIdea, Difficulty, MentorIntent, ProjectFiles, ResearchDossier } from "@/lib/types";

export type ViewId = "atelier" | "ideas" | "project" | "documents" | "guide" | "settings";
export type GenMode = "automatic" | "customized";
export type Source = "llm" | "fallback";

export interface Profile {
  mode: GenMode;
  interests: string[];
  skills: string[];
  difficulty: Difficulty;
  duration_weeks: number;
}

export const DEFAULT_PROFILE: Profile = {
  mode: "automatic",
  interests: [],
  skills: [],
  difficulty: "medium",
  duration_weeks: 12,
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
  /** Immutable profile snapshot used for this generation (research/files/handoff). */
  profile: Profile;
}

export type GenerationState =
  | { status: "idle" }
  | { status: "loading"; previous: GeneratedResult | null }
  | { status: "ready"; data: GeneratedResult }
  | { status: "error"; message: string; code: number; retryable: boolean };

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

export type FilesState =
  | { status: "idle" }
  | { status: "loading"; ideaId: string }
  | {
      status: "ready";
      ideaId: string;
      files: ProjectFiles;
      source: Source;
      provider: string | null;
      generatedAt: number;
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
  generation: GenerationState;
  generationError: { message: string; code: number; retryable: boolean } | null;
  selectedIdeaId: string | null;
  save: SaveState;
  research: ResearchState;
  files: FilesState;
  mentor: MentorState;
  toast: ToastState | null;
}

export interface Gates {
  ideas: boolean;
  project: boolean;
  documents: boolean;
  mentor: boolean;
}

export const initialWorkspace: WorkspaceState = {
  profile: { ...DEFAULT_PROFILE, interests: [], skills: [] },
  generation: { status: "idle" },
  generationError: null,
  selectedIdeaId: null,
  save: { status: "idle" },
  research: { status: "idle" },
  files: { status: "idle" },
  mentor: { turns: [], pending: false, error: null },
  toast: null,
};

export function selectedIdeaOf(state: WorkspaceState): ClientIdea | null {
  if (state.generation.status !== "ready") return null;
  if (state.selectedIdeaId === null) return null;
  return state.generation.data.ideas.find((idea) => idea.id === state.selectedIdeaId) ?? null;
}

/** Automatic mode is interests-only by contract: medium difficulty, 12 weeks, no skills. */
export function effectiveProfile(profile: Profile): Profile {
  if (profile.mode === "automatic") {
    return { ...profile, skills: [], difficulty: "medium", duration_weeks: 12 };
  }
  return profile;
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
    sameList(a.skills, b.skills)
  );
}

/** The immutable profile snapshot attached to the current generation, if any. */
export function generationProfileOf(state: WorkspaceState): Profile | null {
  if (state.generation.status === "ready") return state.generation.data.profile;
  if (state.generation.status === "loading" && state.generation.previous) {
    return state.generation.previous.profile;
  }
  return null;
}

/** True when the form profile has been edited since the sheets were generated. */
export function isGenerationStale(state: WorkspaceState): boolean {
  if (state.generation.status !== "ready") return false;
  return !profilesEqual(effectiveProfile(state.profile), state.generation.data.profile);
}

export function gatesFor(state: WorkspaceState): Gates {
  const generationReady =
    state.generation.status === "ready" && state.generation.data.ideas.length > 0;
  // Ideas is reachable while a generation is composing so its skeleton state can
  // render (03 §4.2); Project/Documents still require a completed generation.
  const ideas = generationReady || state.generation.status === "loading";
  const idea = selectedIdeaOf(state);
  const project = generationReady && idea !== null;
  const saveReady = state.save.status === "ready" && idea !== null && state.save.clientId === idea.id;
  const documents = project && state.files.status === "ready" && idea !== null && state.files.ideaId === idea.id;
  return { ideas, project, documents, mentor: saveReady };
}

let toastSeq = 0;
export function nextToastId(): number {
  toastSeq += 1;
  return toastSeq;
}

export type WorkspaceAction =
  | { type: "profile/changed"; profile: Profile }
  | { type: "generate/start" }
  | { type: "generate/success"; result: GeneratedResult }
  | { type: "generate/error"; message: string; code: number; retryable: boolean }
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
  | { type: "files/start"; ideaId: string }
  | {
      type: "files/success";
      ideaId: string;
      files: ProjectFiles;
      source: Source;
      provider: string | null;
    }
  | { type: "files/error"; ideaId: string; message: string }
  | { type: "mentor/start"; message: string }
  | { type: "mentor/success"; reply: string; source: Source; intent: MentorIntent }
  | { type: "mentor/error"; message: string }
  | { type: "toast/show"; message: string; tone: ToastState["tone"] }
  | { type: "toast/clear"; id: number }
  | { type: "workspace/reset" };

export function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.type) {
    case "profile/changed":
      return { ...state, profile: action.profile };

    case "generate/start":
      return {
        ...state,
        generationError: null,
        generation: {
          status: "loading",
          previous: state.generation.status === "ready" ? state.generation.data : null,
        },
      };

    case "generate/success":
      return {
        ...state,
        generation: { status: "ready", data: action.result },
        generationError: null,
        selectedIdeaId: null,
        save: { status: "idle" },
        research: { status: "idle" },
        files: { status: "idle" },
        mentor: { turns: [], pending: false, error: null },
      };

    case "generate/error": {
      const previous = state.generation.status === "loading" ? state.generation.previous : null;
      return {
        ...state,
        generation: previous
          ? { status: "ready", data: previous }
          : {
              status: "error",
              message: action.message,
              code: action.code,
              retryable: action.retryable,
            },
        generationError: { message: action.message, code: action.code, retryable: action.retryable },
      };
    }

    case "idea/select": {
      if (state.selectedIdeaId === action.id) return state;
      return {
        ...state,
        selectedIdeaId: action.id,
        save: { status: "idle" },
        research: { status: "idle" },
        files: { status: "idle" },
        mentor: { turns: [], pending: false, error: null },
      };
    }

    case "save/start":
      return { ...state, save: { status: "loading", clientId: action.clientId } };

    case "save/success":
      if (state.selectedIdeaId !== action.clientId) return state;
      return { ...state, save: { status: "ready", clientId: action.clientId, dbId: action.dbId } };

    case "save/error":
      return {
        ...state,
        save: { status: "error", clientId: action.clientId, message: action.message },
      };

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
      };

    case "research/error":
      if (state.selectedIdeaId !== action.ideaId) return state;
      return { ...state, research: { status: "error", ideaId: action.ideaId, message: action.message } };

    case "files/start":
      return { ...state, files: { status: "loading", ideaId: action.ideaId } };

    case "files/success":
      if (state.selectedIdeaId !== action.ideaId) return state;
      return {
        ...state,
        files: {
          status: "ready",
          ideaId: action.ideaId,
          files: action.files,
          source: action.source,
          provider: action.provider,
          generatedAt: Date.now(),
        },
      };

    case "files/error":
      if (state.selectedIdeaId !== action.ideaId) return state;
      return { ...state, files: { status: "error", ideaId: action.ideaId, message: action.message } };

    case "mentor/start": {
      const trimmed = action.message.trim();
      if (trimmed.length === 0) return state;
      const turns = state.mentor.turns;
      const last = turns[turns.length - 1];
      const retrying = last !== undefined && last.role === "user" && last.content === trimmed;
      // A retry re-marks the existing failed user turn as pending instead of
      // appending a duplicate turn (and therefore a duplicate history entry).
      const nextTurns: MentorTurn[] = retrying
        ? turns.map((turn, index) =>
            index === turns.length - 1 ? { ...turn, pending: true } : turn,
          )
        : [
            ...turns.map((turn) => (turn.pending ? { ...turn, pending: false } : turn)),
            { role: "user", content: trimmed, pending: true },
          ];
      return {
        ...state,
        mentor: { turns: nextTurns, pending: true, error: null },
      };
    }

    case "mentor/success": {
      const settled = state.mentor.turns.map((turn) =>
        turn.pending ? { ...turn, pending: false } : turn,
      );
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
      return { ...initialWorkspace, profile: { ...DEFAULT_PROFILE, interests: [], skills: [] } };

    default:
      return state;
  }
}
