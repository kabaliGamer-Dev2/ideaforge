import { useState } from "react";
import AtelierHero from "./AtelierHero";
import GenerateBar from "./GenerateBar";
import InterestComposer from "./InterestComposer";
import ModeSwitch from "./ModeSwitch";
import PreferenceControls from "./PreferenceControls";
import SessionLedger from "./SessionLedger";
import SkillSummary from "./SkillSummary";
import TechPalette from "./TechPalette";
import SectionRule from "@/components/shared/SectionRule";
import { difficultyLabel, weeksLabel } from "@/lib/format";
import { effectiveProfile, type GenMode, type GenerationState, type Profile } from "@/lib/workspace";

function validate(profile: Profile): string | null {
  if (profile.interests.length === 0 && profile.skills.length === 0) {
    return "Add at least one interest or select at least one technology before generating.";
  }
  return null;
}

export default function AtelierView({
  profile,
  generation,
  generationError,
  onChange,
  onGenerate,
}: {
  profile: Profile;
  generation: GenerationState;
  generationError: { message: string; code: number; retryable: boolean } | null;
  onChange: (profile: Profile) => void;
  onGenerate: (profile: Profile) => void;
}) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const customized = profile.mode === "customized";
  const pending = generation.status === "loading";
  const effective = effectiveProfile(profile);

  function update(next: Profile): void {
    setValidationError(null);
    onChange(next);
  }

  function changeMode(mode: GenMode): void {
    setValidationError(null);
    onChange({ ...profile, mode });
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

  const summary = `3 sheets · ${difficultyLabel(effective.difficulty)} · ${weeksLabel(
    effective.duration_weeks,
  )}`;

  return (
    <div className="if-view if-atelier">
      <div className="if-grid if-atelier__top">
        <div className="if-atelier__hero">
          <AtelierHero />
        </div>
        <div className="if-atelier__side">
          <ModeSwitch mode={profile.mode} onChange={changeMode} />
          <SessionLedger
            mode={profile.mode}
            difficulty={effective.difficulty}
            weeks={effective.duration_weeks}
          />
        </div>
      </div>

      <SectionRule id="if-atelier-interests" numeral="01" title="Your practice">
        <InterestComposer
          value={profile.interests}
          error={validationError}
          onChange={(interests) => update({ ...profile, interests })}
        />
      </SectionRule>

      {/* Progressive disclosure: the two Customized-only sections mount together
          and fade in as one block (opacity only — the layout swap is instant). */}
      {customized ? (
        <div className="if-atelier__custom">
          <SectionRule
            id="if-atelier-technology"
            numeral="02"
            title="Technology palette"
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
          </SectionRule>

          <SectionRule id="if-atelier-constraints" numeral="03" title="Constraints">
            <PreferenceControls
              difficulty={profile.difficulty}
              weeks={profile.duration_weeks}
              onChange={(partial) => update({ ...profile, ...partial })}
            />
          </SectionRule>
        </div>
      ) : null}

      <GenerateBar
        pending={pending}
        error={validationError ?? generationError?.message ?? null}
        summary={summary}
        onGenerate={handleGenerate}
      />
    </div>
  );
}
