import { useCallback, useEffect, useReducer, useRef, type ReactNode } from "react";
import AtelierView from "./components/atelier/AtelierView";
import DocumentsView from "./components/documents/DocumentsView";
import GuideView from "./components/guide/GuideView";
import IdeasView from "./components/ideas/IdeasView";
import ProjectView from "./components/project/ProjectView";
import SettingsView from "./components/settings/SettingsView";
import AppShell from "./components/shell/AppShell";
import GatedView from "./components/shell/GatedView";
import {
  askMentor,
  generateDocDocument,
  getDocPlan,
  getModels,
  researchIdea,
  saveIdea,
  streamIdeas,
  toFailure,
} from "@/lib/api";
import type { DocKey, DocSpec } from "@/lib/docs";
import { clearStoredKey, writeStoredKey } from "@/lib/nvidia";
import {
  clearWorkspaceSnapshot,
  loadWorkspaceSnapshot,
  saveWorkspaceSnapshot,
  snapshotSavedAt,
} from "@/lib/persistence";
import { routeFor, useHashRoute } from "@/lib/routes";import { clearSessionId } from "@/lib/session";
import {
  gatesFor,
  generationEngineOf,
  generationProfileOf,
  initialDocs,
  initialWorkspace,
  isGenerationStale,
  selectedIdeaOf,
  workspaceReducer,
  type EngineSettings,
  type ModelCatalogue,
  type Profile,
  type ToastState,
  type WorkspaceState,
} from "@/lib/workspace";

function hydrateWorkspace(base: WorkspaceState): WorkspaceState {
  const snapshot = loadWorkspaceSnapshot();
  if (!snapshot) return base;
  return {
    ...base,
    profile: { ...base.profile, ...snapshot.profile },
    engine: { ...base.engine, ...snapshot.engine },
    generation: snapshot.generation,
    selectedIdeaId: snapshot.selectedIdeaId,
    research: snapshot.research,
    docs: { ...initialDocs(), ...snapshot.docs },
  };
}

export default function App() {
  const { view, navigate } = useHashRoute();
  const [state, dispatch] = useReducer(workspaceReducer, initialWorkspace, hydrateWorkspace);
  const stateRef = useRef(state);
  stateRef.current = state;
  const streamController = useRef<AbortController | null>(null);
  const docsRunning = useRef(false);
  const restoredRoute = useRef(false);
  const skipNextPersist = useRef(false);

  const gates = gatesFor(state);
  const selectedIdea = selectedIdeaOf(state);
  const route = routeFor(view);
  const generationProfile = generationProfileOf(state);
  const generationEngine = generationEngineOf(state);
  const stale = isGenerationStale(state);
  const rank =
    state.generation.status === "ready" && selectedIdea
      ? state.generation.data.ideas.findIndex((idea) => idea.id === selectedIdea.id) + 1
      : 1;

  // Route change: instant scroll reset and focus to the view's single h1.
  useEffect(() => {
    window.scrollTo(0, 0);
    const heading = document.getElementById("view-title");
    heading?.focus();
  }, [view]);

  // Restore the last working context's route once, after a reload.
  useEffect(() => {
    if (restoredRoute.current) return;
    restoredRoute.current = true;
    const snapshot = loadWorkspaceSnapshot();
    if (snapshot?.selectedIdeaId && (view === "atelier" || view === "ideas")) {
      if (snapshot.generation.status === "ready") navigate("project");
    }
  }, [navigate, view]);

  // Persist the temporary workspace in sessionStorage (never the NVIDIA key).
  useEffect(() => {
    if (skipNextPersist.current) {
      skipNextPersist.current = false;
      return;
    }
    saveWorkspaceSnapshot({
      profile: state.profile,
      engine: state.engine,
      generation: state.generation,
      selectedIdeaId: state.selectedIdeaId,
      research: state.research,
      docs: state.docs,
    });
  }, [state.profile, state.engine, state.generation, state.selectedIdeaId, state.research, state.docs]);

  const loadModels = useCallback(async () => {
    dispatch({ type: "models/load" });
    try {
      const catalogue: ModelCatalogue = await getModels();
      dispatch({ type: "models/success", catalogue });
    } catch (error) {
      const failure = toFailure(error);
      dispatch({
        type: "models/error",
        message: failure.message,
        code: failure.code,
        retryable: failure.retryable,
      });
    }
  }, []);

  const loadDocPlan = useCallback(async () => {
    dispatch({ type: "docs/plan/loading" });
    try {
      const plan = await getDocPlan();
      dispatch({
        type: "docs/plan/success",
        plan: plan.map((item) => item.spec),
        siblingLimit: plan[0]?.siblingContextLimit ?? 6000,
      });
    } catch (error) {
      dispatch({ type: "docs/plan/error", message: toFailure(error).message });
    }
  }, []);

  useEffect(() => {
    void loadModels();
    void loadDocPlan();
  }, [loadModels, loadDocPlan]);

  const handleProfileChange = useCallback((profile: Profile) => {
    dispatch({ type: "profile/changed", profile });
    if (Object.values(stateRef.current.docs.entries).some((entry) => entry.content !== null)) {
      dispatch({ type: "docs/stale-all" });
    }
  }, []);

  const handleEngineChange = useCallback((engine: EngineSettings) => {
    dispatch({ type: "engine/changed", engine });
    if (Object.values(stateRef.current.docs.entries).some((entry) => entry.content !== null)) {
      dispatch({ type: "docs/stale-all" });
    }
  }, []);

  const handleSaveKey = useCallback((key: string): boolean => {
    const stored = writeStoredKey(key);
    if (!stored) return false;
    dispatch({ type: "key/saved", key: stored });
    return true;
  }, []);

  const handleForgetKey = useCallback(() => {
    clearStoredKey();
    dispatch({ type: "key/forgotten" });
  }, []);

  /** Streams generation; the Ideas view is opened immediately so the console is visible. */
  const handleGenerate = useCallback(
    async (profile: Profile) => {
      streamController.current?.abort();
      const controller = new AbortController();
      streamController.current = controller;
      navigate("ideas");
      dispatch({ type: "stream/start" });
      try {
        const engine = stateRef.current.engine;
        const result = await streamIdeas(
          profile,
          engine,
          stateRef.current.key?.key ?? null,
          {
            onPhase: (stage, label) => dispatch({ type: "stream/phase", stage, label }),
            onReasoning: (text) => dispatch({ type: "stream/reasoning", text }),
            onContent: (text) => dispatch({ type: "stream/content", text }),
            onSlot: (index, slotState) => dispatch({ type: "stream/slot", index, state: slotState }),
            onError: (message, code) => dispatch({ type: "stream/error", message, code }),
          },
          controller.signal,
        );
        dispatch({ type: "stream/done", result });
      } catch (error) {
        // A user cancel aborts the fetch. Some browsers/runtimes surface that as
        // a plain TypeError or a closed body rather than AbortError, so the
        // controller's signal is the authority: never overwrite the neutral
        // cancelled state with an error.
        if (controller.signal.aborted) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        const failure = toFailure(error);
        dispatch({ type: "stream/error", message: failure.message, code: failure.code });
      } finally {
        if (streamController.current === controller) streamController.current = null;
      }
    },
    [navigate],
  );

  const handleCancelStream = useCallback(() => {
    streamController.current?.abort();
    streamController.current = null;
    dispatch({ type: "stream/cancel" });
  }, []);

  const handleRegenerate = useCallback(() => {
    void handleGenerate(stateRef.current.profile);
  }, [handleGenerate]);

  const handleSelectIdea = useCallback(
    (id: string) => {
      dispatch({ type: "idea/select", id });
      navigate("project");
    },
    [navigate],
  );

  const handleSaveIdea = useCallback(async () => {
    const idea = selectedIdeaOf(stateRef.current);
    if (!idea) return;
    dispatch({ type: "save/start", clientId: idea.id });
    try {
      const saved = await saveIdea(idea);
      dispatch({ type: "save/success", dbId: saved.id, clientId: idea.id });
    } catch (error) {
      dispatch({ type: "save/error", message: toFailure(error).message, clientId: idea.id });
    }
  }, []);

  const handleResearch = useCallback(async () => {
    const idea = selectedIdeaOf(stateRef.current);
    if (!idea) return;
    const profile = generationProfileOf(stateRef.current) ?? stateRef.current.profile;
    const engine = generationEngineOf(stateRef.current) ?? stateRef.current.engine;
    dispatch({ type: "research/start", ideaId: idea.id });
    try {
      const result = await researchIdea(idea, profile, engine, stateRef.current.key?.key ?? null);
      dispatch({
        type: "research/success",
        ideaId: idea.id,
        dossier: result.dossier,
        source: result.source,
        provider: result.provider,
      });
    } catch (error) {
      dispatch({ type: "research/error", ideaId: idea.id, message: toFailure(error).message });
    }
  }, []);

  const handleAskMentor = useCallback(async (message: string) => {
    const idea = selectedIdeaOf(stateRef.current);
    if (!idea) return;
    const history = stateRef.current.mentor.turns
      .filter((turn) => !turn.pending)
      .map((turn) => ({ role: turn.role, content: turn.content }));
    dispatch({ type: "mentor/start", message });
    try {
      const result = await askMentor({
        ideaId: idea.id,
        message,
        history,
        engine: stateRef.current.engine,
        apiKey: stateRef.current.key?.key ?? null,
      });
      dispatch({ type: "mentor/success", reply: result.reply, source: result.source, intent: result.intent });
    } catch (error) {
      dispatch({ type: "mentor/error", message: toFailure(error).message });
    }
  }, []);

  /** Sequential per-file runner: exactly one request at a time, context grows. */
  const runDocumentQueue = useCallback(
    async (keys: DocKey[]) => {
      if (docsRunning.current) return;
      const idea = selectedIdeaOf(stateRef.current);
      if (!idea) return;
      const profile = generationProfileOf(stateRef.current) ?? stateRef.current.profile;
      const engine = generationEngineOf(stateRef.current) ?? stateRef.current.engine;
      const research = stateRef.current.research;
      // Keep a local ordered copy of what succeeded: React state is updated by
      // dispatch asynchronously, and the next request must carry the latest text.
      const generated: Partial<Record<DocKey, string>> = {};
      for (const spec of stateRef.current.docs.plan) {
        const entry = stateRef.current.docs.entries[spec.key];
        if (entry?.status === "done" && entry.content) generated[spec.key] = entry.content;
      }
      docsRunning.current = true;
      try {
        for (const key of keys) {
          const current = stateRef.current;
          const plan = current.docs.plan;
          const index = plan.findIndex((spec) => spec.key === key);
          const earlier = index < 0 ? [] : plan.slice(0, index);
          const carried = earlier.filter((spec) => generated[spec.key] !== undefined);
          const contextDocs: Partial<Record<DocKey, string>> = {};
          carried.forEach((spec) => {
            const content = generated[spec.key];
            if (content) contextDocs[spec.key] = content;
          });
          dispatch({
            type: "docs/start",
            key,
            carriedFiles: carried.map((spec) => spec.file),
          });
          const startedAt = Date.now();
          try {
            const result = await generateDocDocument({
              key,
              idea,
              profile,
              research: research.status === "ready" ? research.dossier : undefined,
              contextDocs,
              engine,
              apiKey: stateRef.current.key?.key ?? null,
            });
            generated[key] = result.content;
            dispatch({
              type: "docs/success",
              key,
              content: result.content,
              source: result.source,
              provider: result.provider,
              chars: result.content.length,
              elapsedMs: Date.now() - startedAt,
            });
          } catch (error) {
            dispatch({
              type: "docs/error",
              key,
              message: toFailure(error).message,
              elapsedMs: Date.now() - startedAt,
            });
          }
        }
      } finally {
        docsRunning.current = false;
      }
    },
    [],
  );

  const handleRunAllDocs = useCallback(() => {
    const plan: DocSpec[] = stateRef.current.docs.plan;
    void runDocumentQueue(plan.map((spec) => spec.key));
  }, [runDocumentQueue]);

  const handleRunOneDoc = useCallback(
    (key: DocKey) => {
      void runDocumentQueue([key]);
    },
    [runDocumentQueue],
  );

  const handleRunStaleDocs = useCallback(() => {
    const staleKeys = stateRef.current.docs.plan
      .filter((spec) => {
        const entry = stateRef.current.docs.entries[spec.key];
        return entry?.content !== null && entry?.content !== undefined && entry.stale;
      })
      .map((spec) => spec.key);
    if (staleKeys.length === 0) return;
    void runDocumentQueue(staleKeys);
  }, [runDocumentQueue]);

  const handleClearSession = useCallback(() => {
    streamController.current?.abort();
    streamController.current = null;
    clearWorkspaceSnapshot();
    clearSessionId();
    skipNextPersist.current = true;
    dispatch({ type: "workspace/reset" });
    navigate("atelier");
  }, [navigate]);

  const handleNotify = useCallback((message: string, tone: ToastState["tone"]) => {
    dispatch({ type: "toast/show", message, tone });
  }, []);

  const handleDismissToast = useCallback((id: number) => {
    dispatch({ type: "toast/clear", id });
  }, []);

  function renderView(): ReactNode {
    if (view === "atelier") {
      return (
        <AtelierView
          profile={state.profile}
          engine={state.engine}
          storedKey={state.key}
          models={state.models}
          generation={state.generation}
          generationError={state.generationError}
          stale={stale}
          onChange={handleProfileChange}
          onEngineChange={handleEngineChange}
          onSaveKey={handleSaveKey}
          onForgetKey={handleForgetKey}
          onRetryModels={() => {
            void loadModels();
          }}
          onGenerate={(profile) => {
            void handleGenerate(profile);
          }}
          onRegenerate={handleRegenerate}
          onViewStream={() => navigate("ideas")}
        />
      );
    }

    if (view === "ideas") {
      return gates.ideas ? (
        <IdeasView
          generation={state.generation}
          generationError={state.generationError}
          stream={state.stream}
          selectedIdeaId={state.selectedIdeaId}
          stale={stale}
          onPlacemark={handleSelectIdea}
          onRegenerate={handleRegenerate}
          onCancel={handleCancelStream}
          onNavigate={navigate}
        />
      ) : (
        <GatedView
          index={route.navIndex}
          title={route.label}
          heading="No sheets yet"
          body="The Ideas workspace opens as soon as a generation starts. Describe the project and press Generate."
          cta={{ label: "Configure the atelier", view: "atelier" }}
          onNavigate={navigate}
        />
      );
    }

    if (view === "project") {
      if (selectedIdea) {
        return (
          <ProjectView
            idea={selectedIdea}
            rank={rank}
            save={state.save}
            research={state.research}
            mentor={state.mentor}
            profileNote={generationProfile?.notes ?? null}
            languages={generationProfile?.languages ?? state.profile.languages}
            layers={generationProfile?.layers ?? state.profile.layers}
            onSave={() => {
              void handleSaveIdea();
            }}
            onRunResearch={() => {
              void handleResearch();
            }}
            onAskMentor={(message) => {
              void handleAskMentor(message);
            }}
            onOpenAtelier={() => navigate("atelier")}
          />
        );
      }
      return (
        <GatedView
          index={route.navIndex}
          title={route.label}
          heading="No project placed"
          body="Placemark one of the three sheets on Ideas to open its project page."
          cta={{ label: "Open the sheets", view: "ideas" }}
          onNavigate={navigate}
        />
      );
    }

    if (view === "documents") {
      if (selectedIdea) {
        return (
          <DocumentsView
            idea={selectedIdea}
            docs={state.docs}
            profile={generationProfile ?? state.profile}
            research={state.research}
            engine={generationEngine ?? state.engine}
            running={state.docs.plan.some((spec) => state.docs.entries[spec.key]?.status === "generating")}
            onRunAll={handleRunAllDocs}
            onRunOne={handleRunOneDoc}
            onRunStale={handleRunStaleDocs}
            onNotify={handleNotify}
          />
        );
      }
      return (
        <GatedView
          index={route.navIndex}
          title={route.label}
          heading="No project placed"
          body="Placemark a sheet first, then dispatch its five documents."
          cta={{ label: "Open the sheets", view: "ideas" }}
          onNavigate={navigate}
        />
      );
    }

    if (view === "guide") {
      return <GuideView />;
    }

    if (view === "settings") {
      return (
        <SettingsView
          onClearSession={handleClearSession}
          onNotify={handleNotify}
          onNavigate={navigate}
          session={{
            savedAt: snapshotSavedAt(),
            ideaTitle: selectedIdea?.title ?? null,
            docCount: Object.values(state.docs.entries).filter((entry) => entry.status === "done").length,
            descriptionChars: state.profile.notes.trim().length,
            languages: state.profile.languages.length,
            layers: state.profile.layers.length,
          }}
        />
      );
    }

    return (
      <GatedView
        index={route.navIndex}
        title={route.label}
        heading="Nothing here yet"
        body="Start from the Atelier to write the brief and generate three sheets."
        cta={{ label: "Configure the atelier", view: "atelier" }}
        onNavigate={navigate}
      />
    );
  }

  return (
    <AppShell
      view={view}
      gates={gates}
      onNavigate={navigate}
      toast={state.toast}
      onDismissToast={handleDismissToast}
    >
      {renderView()}
    </AppShell>
  );
}
