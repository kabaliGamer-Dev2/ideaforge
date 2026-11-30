import { useCallback, useEffect, useReducer, type ReactNode } from "react";
import AtelierView from "./components/atelier/AtelierView";
import DocumentsView from "./components/documents/DocumentsView";
import GuideView from "./components/guide/GuideView";
import IdeasView from "./components/ideas/IdeasView";
import ProjectView from "./components/project/ProjectView";
import SettingsView from "./components/settings/SettingsView";
import AppShell from "./components/shell/AppShell";
import GatedView from "./components/shell/GatedView";
import { askMentor, generateIdeas, generateProjectFiles, researchIdea, saveIdea, toFailure } from "@/lib/api";
import { gateFor, routeFor, useHashRoute } from "@/lib/routes";
import {
  effectiveProfile,
  gatesFor,
  generationProfileOf,
  initialWorkspace,
  isGenerationStale,
  selectedIdeaOf,
  workspaceReducer,
  type Profile,
  type ToastState,
} from "@/lib/workspace";

export default function App() {
  const { view, navigate } = useHashRoute();
  const [state, dispatch] = useReducer(workspaceReducer, initialWorkspace);

  const gates = gatesFor(state);
  const selectedIdea = selectedIdeaOf(state);
  const route = routeFor(view);
  const generationProfile = generationProfileOf(state);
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

  const handleProfileChange = useCallback((profile: Profile) => {
    dispatch({ type: "profile/changed", profile });
  }, []);

  const handleGenerate = useCallback(
    async (profile: Profile) => {
      dispatch({ type: "generate/start" });
      try {
        // The API layer attaches the request profile as the immutable snapshot.
        const result = await generateIdeas(profile);
        dispatch({ type: "generate/success", result });
        navigate("ideas");
      } catch (error) {
        const failure = toFailure(error);
        dispatch({
          type: "generate/error",
          message: failure.message,
          code: failure.code,
          retryable: failure.retryable,
        });
      }
    },
    [navigate],
  );

  const handleRegenerate = useCallback(() => {
    void handleGenerate(effectiveProfile(state.profile));
  }, [handleGenerate, state.profile]);

  const handleSelect = useCallback(
    (id: string) => {
      dispatch({ type: "idea/select", id });
      navigate("project");
    },
    [navigate],
  );

  const handleSave = useCallback(async () => {
    if (!selectedIdea) return;
    const clientId = selectedIdea.id;
    dispatch({ type: "save/start", clientId });
    try {
      const { id } = await saveIdea(selectedIdea);
      dispatch({ type: "save/success", dbId: id, clientId });
      dispatch({ type: "toast/show", message: "Idea saved â€” the mentor is unlocked", tone: "success" });
    } catch (error) {
      dispatch({ type: "save/error", clientId, message: toFailure(error).message });
    }
  }, [selectedIdea]);

  /** Research and documents always use the generation snapshot, never live edits. */
  const requestProfile = generationProfile ?? state.profile;

  const handleRunResearch = useCallback(async () => {
    if (!selectedIdea) return;
    const ideaId = selectedIdea.id;
    dispatch({ type: "research/start", ideaId });
    try {
      const { dossier, source, provider } = await researchIdea(selectedIdea, requestProfile);
      dispatch({ type: "research/success", ideaId, dossier, source, provider });
    } catch (error) {
      dispatch({ type: "research/error", ideaId, message: toFailure(error).message });
    }
  }, [selectedIdea, requestProfile]);

  const handleGenerateFiles = useCallback(
    async (regenerate: boolean) => {
      if (!selectedIdea) return;
      const ideaId = selectedIdea.id;
      dispatch({ type: "files/start", ideaId });
      try {
        const dossier =
          state.research.status === "ready" && state.research.ideaId === ideaId
            ? state.research.dossier
            : undefined;
        const { files, source, provider } = await generateProjectFiles(
          selectedIdea,
          requestProfile,
          dossier,
        );
        dispatch({ type: "files/success", ideaId, files, source, provider });
        dispatch({
          type: "toast/show",
          message: regenerate ? "Documents regenerated" : "Starter pack generated",
          tone: "success",
        });
      } catch (error) {
        dispatch({ type: "files/error", ideaId, message: toFailure(error).message });
      }
    },
    [selectedIdea, requestProfile, state.research],
  );

  const handleAskMentor = useCallback(
    async (message: string) => {
      if (!selectedIdea || state.save.status !== "ready") return;
      const history = state.mentor.turns
        .filter((turn) => !turn.pending)
        .map((turn) => ({ role: turn.role, content: turn.content }));
      // A retry re-marks the failed turn rather than appending a duplicate; drop
      // it from the history payload so the model does not receive it twice.
      const last = history[history.length - 1];
      if (last !== undefined && last.role === "user" && last.content === message) history.pop();
      dispatch({ type: "mentor/start", message });
      try {
        const { reply, source, intent } = await askMentor({
          ideaId: state.save.dbId,
          message,
          history,
        });
        dispatch({ type: "mentor/success", reply, source, intent });
      } catch (error) {
        dispatch({ type: "mentor/error", message: toFailure(error).message });
      }
    },
    [selectedIdea, state.save, state.mentor.turns],
  );

  const handleReset = useCallback(() => {
    dispatch({ type: "workspace/reset" });
    dispatch({ type: "toast/show", message: "Session cleared", tone: "info" });
    // Stay on Settings: the confirmation is visible where the action was taken, and
    // no toast can ever float over the Atelier's sticky GenerateBar.
  }, []);

  // A toast belongs to the view that produced it. Navigating away dismisses it, so a
  // confirmation can never overlay a different screen's sticky action bar or CTA.
  useEffect(() => {
    if (state.toast) dispatch({ type: "toast/clear", id: state.toast.id });
    // Only route changes matter here; showing a toast must not dismiss itself.
  }, [view]);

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
          generation={state.generation}
          generationError={state.generationError}
          onChange={handleProfileChange}
          onGenerate={(profile) => {
            void handleGenerate(profile);
          }}
        />
      );
    }

    if (view === "guide") return <GuideView />;

    if (view === "settings") {
      return (
        <SettingsView
          onReset={handleReset}
          onNotify={handleNotify}
          onNavigate={navigate}
        />
      );
    }

    const gate = gateFor(view, gates);
    if (!gate.allowed) {
      return (
        <GatedView
          index={route.navIndex}
          title={route.label}
          heading={gate.heading}
          body={gate.body}
          cta={gate.cta}
          onNavigate={navigate}
        />
      );
    }

    if (view === "ideas") {
      return (
        <IdeasView
          generation={state.generation}
          generationError={state.generationError}
          selectedIdeaId={state.selectedIdeaId}
          stale={stale}
          onSelect={handleSelect}
          onRegenerate={handleRegenerate}
          onNavigate={navigate}
        />
      );
    }

    if (view === "project" && selectedIdea) {
      return (
        <ProjectView
          idea={selectedIdea}
          rank={rank}
          save={state.save}
          research={state.research}
          mentor={state.mentor}
          onSave={() => {
            void handleSave();
          }}
          onRunResearch={() => {
            void handleRunResearch();
          }}
          onAskMentor={(message) => {
            void handleAskMentor(message);
          }}
        />
      );
    }

    if (view === "documents" && selectedIdea) {
      return (
        <DocumentsView
          idea={selectedIdea}
          files={state.files}
          profile={requestProfile}
          onGenerate={() => {
            void handleGenerateFiles(false);
          }}
          onRegenerate={() => {
            void handleGenerateFiles(true);
          }}
          onNotify={handleNotify}
        />
      );
    }

    return (
      <GatedView
        index={route.navIndex}
        title={route.label}
        heading="No sheet to open"
        body="Start from the Atelier to generate a profile, then open one of the three ranked sheets."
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
