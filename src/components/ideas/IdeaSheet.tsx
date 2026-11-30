import { ArrowRight, Check } from "lucide-react";
import FitMeter from "./FitMeter";
import SignalChips from "./SignalChips";
import Button from "@/components/shared/Button";
import StatusPill from "@/components/shell/StatusPill";
import { difficultyLabel, truncateStack, weeksLabel } from "@/lib/format";
import type { ClientIdea } from "@/lib/types";

/**
 * One idea as an editorial ledger sheet: rank margin, narrative column, evidence
 * ledger. No card, no shadow, no paper-stack edge — the three sheets are equal.
 * DOM order is title → action (03 §9), so screen-reader and keyboard users hear
 * the sheet name before its unique "Open sheet" control.
 */
export default function IdeaSheet({
  idea,
  rank,
  selected,
  onSelect,
}: {
  idea: ClientIdea;
  rank: number;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const stack = truncateStack(idea.stack, 6);
  const rankLabel = String(rank).padStart(2, "0");
  const open = (): void => onSelect(idea.id);

  return (
    <article
      className={`if-ideasheet${selected ? " if-ideasheet--selected" : ""}`}
      aria-labelledby={`if-idea-${rank}-title`}
    >
      <div className="if-ideasheet__narrative">
        <h2 className="if-ideasheet__title" id={`if-idea-${rank}-title`}>
          <a
            href="#/project"
            className="if-ideasheet__link"
            onClick={(event) => {
              event.preventDefault();
              open();
            }}
          >
            {idea.title}
          </a>
        </h2>
        <p className="if-ideasheet__summary">{idea.summary}</p>
        {idea.why_fits ? (
          <div className="if-ideasheet__why">
            <p className="if-ideasheet__why-label">Why it fits</p>
            <p className="if-ideasheet__why-text">{idea.why_fits}</p>
          </div>
        ) : (
          <p className="if-ideasheet__why-missing">
            No fit explanation was returned for this sheet.
          </p>
        )}
      </div>

      <div className="if-ideasheet__margin">
        <span className="if-ideasheet__rank" aria-hidden="true">
          {rankLabel}
        </span>
        <p className="if-ideasheet__meta">
          {idea.domain} · {difficultyLabel(idea.difficulty)}
        </p>
        <p className="if-ideasheet__duration">{weeksLabel(idea.duration_weeks)}</p>
        {selected ? <StatusPill tone="live" label="Selected" /> : null}
      </div>

      <div className="if-ideasheet__ledger">
        {idea.fit ? (
          <FitMeter band={idea.fit.band} />
        ) : (
          <p className="if-ideasheet__ledger-missing">Fit explanation unavailable for this sheet.</p>
        )}
        <SignalChips
          interests={idea.fit?.matched_interests ?? []}
          skills={idea.fit?.matched_skills ?? []}
        />
        {idea.stack.length > 0 ? (
          <div className="if-ideasheet__stack">
            <p className="if-signals__label">Stack</p>
            <ul className="if-signals__chips">
              {stack.shown.map((item, index) => (
                <li key={`${index}-${item}`} className="if-tag if-tag--quiet">
                  {item}
                </li>
              ))}
              {stack.more > 0 ? <li className="if-tag if-tag--quiet">+{stack.more} more</li> : null}
            </ul>
          </div>
        ) : null}
        {selected ? (
          <p className="if-ideasheet__selected-note">
            <Check size={14} strokeWidth={1.75} aria-hidden="true" /> This sheet is open in Project.
          </p>
        ) : null}
      </div>

      <Button
        variant="secondary"
        size="sm"
        iconRight={<ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />}
        onClick={open}
        className="if-ideasheet__open"
        aria-label={`Open sheet ${rankLabel}: ${idea.title}`}
      >
        Open sheet
      </Button>
    </article>
  );
}
