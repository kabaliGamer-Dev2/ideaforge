import { scopePresetOf } from "@/lib/scope";
import { difficultyLabel, weeksLabel } from "@/lib/format";
import type { EngineSettings, Profile, GenerationState } from "@/lib/workspace";

export type EngineBandState = "managed" | "untested" | "testing" | "armed" | "invalid";

const BAND_WORD: Record<EngineBandState, string> = {
  managed: "Managed",
  untested: "Untested",
  testing: "Testing",
  armed: "Primed",
  invalid: "Invalid",
};

/**
 * The run's live spec sheet: six real readouts and an honest readiness line.
 * `variant="card"` is the persistent sticky rail ≥1024 (the Atelier's one
 * paper-stacked sheet); `variant="strip"` is the in-flow 4-cell strip <1024.
 * Never fabricates a run id or count — "3 requested" is the only fixed number.
 */
export default function RunCard({
  variant,
  profile,
  engine,
  modelLabel,
  band,
  generation,
  stale,
  onRegenerate,
}: {
  variant: "card" | "strip";
  profile: Profile;
  engine: EngineSettings;
  modelLabel: string;
  band: EngineBandState;
  generation: GenerationState;
  stale: boolean;
  onRegenerate: () => void;
}) {
  const preset = scopePresetOf(profile.duration_weeks, profile.difficulty);
  const scope = preset ? preset.label : profile.mode === "automatic" ? "—" : "Custom";
  const readiness = generation.status === "loading"
    ? "Composing…"
    : generation.status === "error"
      ? "Run failed — see bar"
      : profile.interests.length === 0 && profile.skills.length === 0
        ? "Add one interest or technology"
        : "Ready to compose";
  const readinessTone = generation.status === "loading"
    ? "live"
    : generation.status === "error"
      ? "error"
      : profile.interests.length === 0 && profile.skills.length === 0
        ? "warning"
        : "live";
  const modelShort = modelLabel.replace(/^Nemotron\s+\d+\s+/, "");

  if (variant === "strip") {
    return (
      <div className="if-runstrip" aria-label="Run summary">
        <div className="if-runstrip__cells">
          <div className="if-runstrip__cell">
            <span className="if-runstrip__label">Scope</span>
            <span className="if-runstrip__value">{scope}</span>
          </div>
          <div className="if-runstrip__cell">
            <span className="if-runstrip__label">Horizon</span>
            <span className="if-runstrip__value">{weeksLabel(profile.duration_weeks)}</span>
          </div>
          <div className="if-runstrip__cell">
            <span className="if-runstrip__label">Engine</span>
            <span className="if-runstrip__value">{BAND_WORD[band]}</span>
          </div>
          <div className="if-runstrip__cell">
            <span className="if-runstrip__label">Sheets</span>
            <span className="if-runstrip__value">3 requested</span>
          </div>
        </div>
        {stale ? (
          <div className="if-runstrip__stale">
            <span className="if-plate if-plate--warning">STALE</span>
            <p className="if-runstrip__stale-text">Profile or engine changed</p>
            <button
              type="button"
              className="if-btn if-btn--secondary if-btn--sm"
              onClick={onRegenerate}
            >
              Regenerate
            </button>
          </div>
        ) : (
          <p className="if-runstrip__foot">
            {readiness} · {modelShort}
          </p>
        )}
      </div>
    );
  }

  const rows: Array<{ label: string; value: string }> = [
    { label: "Mode", value: profile.mode === "automatic" ? "Automatic" : "Customized" },
    { label: "Scope", value: scope },
    { label: "Horizon", value: weeksLabel(profile.duration_weeks) },
    { label: "Difficulty", value: difficultyLabel(profile.difficulty) },
    { label: "Engine", value: BAND_WORD[band] },
    { label: "Sheets", value: "3 requested" },
  ];

  return (
    <aside
      className="if-runcard"
      aria-label="Run summary"
      aria-busy={generation.status === "loading"}
    >
      <div className="if-runcard__head">
        <span className="if-plate">RUN</span>
        <span className={`if-lamp if-lamp--${readinessTone}`} aria-hidden="true" />
      </div>
      <dl className="if-runcard__rows">
        {rows.map((row) => (
          <div className="if-runcard__row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="if-runcard__foot">
        <p className="if-runcard__readiness" role="status">
          <span className={`if-lamp if-lamp--${readinessTone}`} aria-hidden="true" />
          {readiness}
        </p>
        <p className="if-runcard__contract">
          {modelShort} · temp {engine.temperature.toFixed(2)} · top-p {engine.top_p.toFixed(2)} ·{" "}
          {engine.enable_thinking ? "thinking on" : "thinking off"}
        </p>
        {stale ? (
          <div className="if-runcard__stale" role="status">
            <span className="if-plate if-plate--warning">STALE</span>
            <p className="if-runcard__stale-text">Profile or engine changed since these sheets</p>
            <button
              type="button"
              className="if-btn if-btn--secondary if-btn--sm"
              onClick={onRegenerate}
            >
              Regenerate
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
