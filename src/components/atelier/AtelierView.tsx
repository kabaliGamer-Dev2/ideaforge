import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import AtelierHero from "./AtelierHero";
import AtelierIndex from "./AtelierIndex";
import BriefIndex from "./BriefIndex";
import EngineContract from "./EngineContract";
import EngineControls from "./EngineControls";
import EngineStatusBand from "./EngineStatusBand";
import GenerateBar from "./GenerateBar";
import GenerationReceipt from "./GenerationReceipt";
import InterestComposer from "./InterestComposer";
import KeyVault from "./KeyVault";
import LogicPipeline, { PipelineIndex, pipelineStatuses } from "./LogicPipeline";
import ModelDeck from "./ModelDeck";
import NotesBrief from "./NotesBrief";
import PreferenceControls from "./PreferenceControls";
import RunCard, { type EngineBandState } from "./RunCard";
import ScopePresets from "./ScopePresets";
import SkillSummary from "./SkillSummary";
import TechPalette from "./TechPalette";
import Button from "@/components/shared/Button";
import SectionRule from "@/components/shared/SectionRule";
import { verifyKey } from "@/lib/api";
import { difficultyLabel, weeksLabel } from "@/lib/format";
import { displayModelShort, isValidNvidiaKey, modelLabel } from "@/lib/models";
import { INITIAL_KEY_TEST, keyTail, type KeyTestState, type StoredNvidiaKey } from "@/lib/nvidia";
import { isPresetNote, type ScopePreset } from "@/lib/scope";
import { TECH_TOTAL } from "@/lib/tech";
import {
  effectiveProfile,
  type Async,
  type EngineSettings,
  type GenerationState,
  type GenMode,
  type ModelCatalogue,
  type Profile,
} from "@/lib/workspace";

function validate(profile: Profile): string | null {
  if (profile.interests.length === 0 && profile.skills.length === 0) {
    return "Add at least one interest or select at least one technology before generating.";
  }
  return null;
}

function FoldRow({
  id,
  open,
  summary,
  label,
  variant,
  onToggle,
}: {
  id: string;
  open: boolean;
  summary: string;
  label: string;
  variant: "engine" | "logic";
  onToggle: () => void;
}) {
  return (
    <div className={`if-atelier__foldrow if-atelier__foldrow--${variant}`}>
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        iconRight={
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={`if-atelier__chevron${open ? " if-atelier__chevron--open" : ""}`}
          />
        }
      >
        {label}
      </Button>
      <p className="if-atelier__foldsummary">{summary}</p>
    </div>
  );
}

const LOGIC_SESSION_KEY = "ideaforge.atelier.logic-open";

export default function AtelierView({
  profile,
  engine,
  storedKey,
  models,
  generation,
  generationError,
  stale,
  onChange,
  onEngineChange,
  onSaveKey,
  onForgetKey,
  onRetryModels,
  onGenerate,
  onRegenerate,
}: {
  profile: Profile;
  engine: EngineSettings;
  storedKey: StoredNvidiaKey | null;
  models: Async<ModelCatalogue>;
  generation: GenerationState;
  generationError: { message: string; code: number; retryable: boolean } | null;
  stale: boolean;
  onChange: (profile: Profile) => void;
  onEngineChange: (engine: EngineSettings) => void;
  onSaveKey: (key: string) => boolean;
  onForgetKey: () => void;
  onRetryModels: () => void;
  onGenerate: (profile: Profile) => void;
  onRegenerate: () => void;
}) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [presetStatus, setPresetStatus] = useState("");
  const [practiceStatus, setPracticeStatus] = useState("");
  const [draft, setDraft] = useState(storedKey?.key ?? "");
  const [revealed, setRevealed] = useState(false);
  const [test, setTest] = useState<KeyTestState>(INITIAL_KEY_TEST);
  const [engineOpen, setEngineOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(min-width: 768px)").matches;
  });
  // D4: Logic starts collapsed on the first visit (the fold row summarises it)
  // and the choice is remembered for the session, not forever.
  const [logicOpen, setLogicOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(LOGIC_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [practiceHeadingFocus, setPracticeHeadingFocus] = useState(0);

  const customized = profile.mode === "customized";
  const pending = generation.status === "loading";
  const effective = effectiveProfile(profile);

  useEffect(() => {
    if (storedKey) setDraft(storedKey.key);
  }, [storedKey]);

  useEffect(() => {
    if (practiceHeadingFocus === 0) return;
    document.getElementById("if-atelier-practice-heading")?.focus();
  }, [practiceHeadingFocus]);

  useEffect(() => {
    try {
      if (logicOpen) window.sessionStorage.setItem(LOGIC_SESSION_KEY, "1");
      else window.sessionStorage.removeItem(LOGIC_SESSION_KEY);
    } catch {
      /* session storage unavailable: the fold still works, it just is not remembered */
    }
  }, [logicOpen]);

  function update(next: Profile): void {
    setValidationError(null);
    onChange(next);
  }

  function changeMode(mode: GenMode): void {
    setValidationError(null);
    onChange({ ...profile, mode });
    setPracticeStatus(mode === "automatic" ? "Mode: Automatic." : "Mode: Customized.");
  }

  function handleGenerate(): void {
    if (pending) return;
    const problem = validate(effective);
    setValidationError(problem);
    if (problem) {
      // The bar owns the single role="alert"; the field itself is marked invalid
      // through aria-invalid/aria-describedby and receives focus for correction.
      window.requestAnimationFrame(() => {
        document.getElementById("if-interests")?.focus();
      });
      return;
    }
    onGenerate(effective);
  }

  function applyPreset(preset: ScopePreset): void {
    let next: Profile = {
      ...profile,
      difficulty: preset.difficulty,
      duration_weeks: preset.weeks,
    };
    let announcement = `Preset applied: ${preset.label} — ${preset.weeks} weeks, ${preset.difficulty}.`;
    if (profile.mode === "automatic") {
      next = { ...next, mode: "customized" };
      announcement += " Switched to Customized.";
    }
    if (profile.notes.trim().length === 0 || isPresetNote(profile.notes)) {
      next = { ...next, notes: preset.note };
      announcement += " Suggested note added — edit freely.";
    } else {
      announcement += " Your notes were kept.";
    }
    setPresetStatus(announcement);
    update(next);
  }

  function chooseStack(): void {
    onChange({ ...profile, mode: "customized" });
    setPracticeStatus("Customized mode: choose a stack and constraints.");
    setPracticeHeadingFocus((tick) => tick + 1);
  }

  async function runKeyTest(): Promise<void> {
    const draftValid = isValidNvidiaKey(draft);
    const testedKey = draftValid ? draft.trim() : storedKey?.key;
    if (!testedKey) return;
    setTest({
      ...INITIAL_KEY_TEST,
      status: "testing",
      testedKey,
      testedModel: engine.model,
    });
    const result = await verifyKey(testedKey, engine.model);
    if (result.kind === "valid") {
      setTest({
        status: "valid",
        message: null,
        modelsCount: result.modelsCount,
        modelListed: result.modelListed,
        rateLimited: result.rateLimited,
        testedKey,
        testedModel: engine.model,
        testedTail: keyTail(testedKey),
      });
      return;
    }
    if (result.kind === "invalid_key") {
      setTest({
        ...INITIAL_KEY_TEST,
        status: "invalid",
        message: "NVIDIA rejected this key (invalid_key). Check it and try again.",
        testedKey,
        testedModel: engine.model,
        testedTail: keyTail(testedKey),
      });
      return;
    }
    if (result.kind === "model_unavailable") {
      setTest({
        ...INITIAL_KEY_TEST,
        status: "invalid",
        message: result.message,
        testedKey,
        testedModel: engine.model,
        testedTail: keyTail(testedKey),
      });
      return;
    }
    setTest({
      ...INITIAL_KEY_TEST,
      status: "unreachable",
      message: result.message,
      testedKey,
      testedModel: engine.model,
      testedTail: keyTail(testedKey),
    });
  }

  function handleDraftChange(next: string): void {
    setDraft(next);
    // A test result belongs to the exact key it tested; any edit returns to untouched.
    if (test.status !== "idle") setTest(INITIAL_KEY_TEST);
  }

  function handleSaveKey(): boolean {
    const ok = onSaveKey(draft.trim());
    if (ok) setTest(INITIAL_KEY_TEST);
    return ok;
  }

  function handleForgetKey(): void {
    onForgetKey();
    setDraft("");
    setTest(INITIAL_KEY_TEST);
  }

  function handleEngineChange(next: EngineSettings): void {
    // A verification result belongs to the model it tested: changing the model
    // returns the test to untouched so the plate can never claim it still holds.
    if (next.model !== engine.model && test.status !== "idle") setTest(INITIAL_KEY_TEST);
    onEngineChange(next);
  }

  const band: EngineBandState =
    test.status === "testing"
      ? "testing"
      : test.status === "invalid" || test.status === "forbidden"
        ? "invalid"
        : !storedKey
          ? "managed"
          : test.status === "valid" &&
              test.testedKey === storedKey.key &&
              test.testedModel === engine.model
            ? "armed"
            : "untested";

  const modelShort = displayModelShort(engine.model);
  const currentModelLabel =
    models.status === "ready"
      ? (models.data.models.find((model) => model.id === engine.model)?.label ??
        modelLabel(engine.model))
      : modelLabel(engine.model);
  const statuses = pipelineStatuses(generation);
  const summary = `3 sheets · ${difficultyLabel(effective.difficulty)} · ${weeksLabel(
    effective.duration_weeks,
  )} · ${modelShort}`;
  const logicSummary =
    generation.status === "ready"
      ? "5 steps · last run complete"
      : generation.status === "loading"
        ? "5 steps · run in flight"
        : "5 steps · no run yet";

  return (
    <div className="if-view if-atelier">
      <div className="if-atelier__frame">
        <div className="if-atelier__main">
          <AtelierHero mode={profile.mode} onModeChange={changeMode} />
          <AtelierIndex mode={profile.mode} />

          <SectionRule
            id="if-atelier-brief"
            numeral="01"
            title="Brief"
            margin={<BriefIndex profile={profile} />}
          >
            <p className="if-section__lead">
              A brief is the only thing the engine reads: interests, a stack and the scope you can defend.
            </p>
            <div className="if-atelier__briefbody">
              <InterestComposer
                value={profile.interests}
                error={validationError}
                onChange={(interests) => update({ ...profile, interests })}
              />
              <ScopePresets profile={profile} onApply={applyPreset} />
              <NotesBrief value={profile.notes} onChange={(notes) => update({ ...profile, notes })} />
              {!customized ? (
                <div className="if-autostack">
                  <span className="if-plate">STACK</span>
                  <p className="if-autostack__text">
                    Automatic — the engine chooses from all {TECH_TOTAL} technologies; medium,
                    12 weeks.
                  </p>
                  <Button variant="secondary" size="sm" onClick={chooseStack}>
                    Choose stack &amp; constraints
                  </Button>
                </div>
              ) : null}
              <p className="if-sr-only" role="status">
                {presetStatus}
              </p>
            </div>
          </SectionRule>

          {customized ? (
            <SectionRule
              id="if-atelier-practice"
              numeral="02"
              title="Practice"
              margin={
                <SkillSummary
                  selected={profile.skills}
                  onRemove={(skill) =>
                    update({ ...profile, skills: profile.skills.filter((item) => item !== skill) })
                  }
                  onClear={() => update({ ...profile, skills: [] })}
                />
              }
            >
              <p className="if-section__lead">
                The stack is evidence — it is matched against every idea and printed in the fit chips.
              </p>
              <div className="if-atelier__palette">
                <TechPalette
                  selected={profile.skills}
                  onToggle={(skill) =>
                    update({
                      ...profile,
                      skills: profile.skills.includes(skill)
                        ? profile.skills.filter((item) => item !== skill)
                        : [...profile.skills, skill],
                    })
                  }
                />
              </div>
              <div className="if-atelier__constraints" id="if-atelier-constraints">
                <PreferenceControls
                  difficulty={profile.difficulty}
                  weeks={profile.duration_weeks}
                  onChange={(partial) => update({ ...profile, ...partial })}
                />
              </div>
              <p className="if-sr-only" role="status">
                {practiceStatus}
              </p>
            </SectionRule>
          ) : (
            <p className="if-sr-only" role="status">
              {practiceStatus}
            </p>
          )}

          <SectionRule
            id="if-atelier-engine"
            numeral={customized ? "03" : "02"}
            title="Engine"
            margin={<EngineContract engine={engine} profile={profile} />}
          >
            <p className="if-section__lead">
              The engine is a contract: key source, model, and parameters. Nothing is sent until Generate.
            </p>
            <FoldRow
              id="if-atelier-engine-body"
              open={engineOpen}
              summary={`${storedKey ? "Key stored" : "Key not stored"} · ${modelShort} · thinking ${
                engine.enable_thinking ? "on" : "off"
              }`}
              label={engineOpen ? "Hide engine" : "Show engine"}
              variant="engine"
              onToggle={() => setEngineOpen((open) => !open)}
            />
            <div
              className="if-atelier__foldcontent if-atelier__foldcontent--engine"
              id="if-atelier-engine-body"
              hidden={!engineOpen}
            >
              <EngineStatusBand band={band} model={engine.model} modelLabel={modelShort} />
              <KeyVault
                draft={draft}
                revealed={revealed}
                storedKey={storedKey}
                test={test}
                modelLabel={modelShort}
                onDraftChange={handleDraftChange}
                onRevealChange={setRevealed}
                onSave={handleSaveKey}
                onForget={handleForgetKey}
                onTest={() => {
                  void runKeyTest();
                }}
              />
              <ModelDeck
                models={models}
                value={engine.model}
                onSelect={(model) => handleEngineChange({ ...engine, model })}
                onRetry={onRetryModels}
              />
              <EngineControls engine={engine} onChange={handleEngineChange} />
            </div>
          </SectionRule>

          <SectionRule
            id="if-atelier-logic"
            numeral={customized ? "04" : "03"}
            title="Logic"
            margin={<PipelineIndex statuses={statuses} />}
          >
            <p className="if-section__lead">
              The whole machine: brief → contract → engine → guard → rank. Nothing hidden behind a spinner.
            </p>
            <FoldRow
              id="if-atelier-logic-body"
              open={logicOpen}
              summary={logicSummary}
              label={logicOpen ? "Hide logic" : "Show logic"}
              variant="logic"
              onToggle={() => setLogicOpen((open) => !open)}
            />
            <div
              className="if-atelier__foldcontent if-atelier__foldcontent--logic"
              id="if-atelier-logic-body"
              hidden={!logicOpen}
            >
              <LogicPipeline
                profile={effective}
                engine={engine}
                keyStored={storedKey !== null}
                generation={generation}
                generationError={generationError}
              />
              <GenerationReceipt generation={generation} />
            </div>
          </SectionRule>

          <RunCard
            variant="strip"
            profile={effective}
            engine={engine}
            modelLabel={currentModelLabel}
            band={band}
            generation={generation}
            stale={stale}
            onRegenerate={onRegenerate}
          />
        </div>

        <div className="if-atelier__rail">
          <RunCard
            variant="card"
            profile={effective}
            engine={engine}
            modelLabel={currentModelLabel}
            band={band}
            generation={generation}
            stale={stale}
            onRegenerate={onRegenerate}
          />
        </div>
      </div>

      <GenerateBar
        pending={pending}
        error={validationError ?? generationError?.message ?? null}
        summary={summary}
        onGenerate={handleGenerate}
      />
    </div>
  );
}
