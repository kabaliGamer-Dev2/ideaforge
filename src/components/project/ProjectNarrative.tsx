import FitMeter from "@/components/ideas/FitMeter";
import SignalChips from "@/components/ideas/SignalChips";
import SectionRule from "@/components/shared/SectionRule";
import type { ClientIdea } from "@/lib/types";

/**
 * §01 Brief and §02 Why it fits. Every string here is a real payload field; the
 * fit claim is paired with its evidence (band + matched signals) beside it.
 */
export default function ProjectNarrative({ idea }: { idea: ClientIdea }) {
  return (
    <>
      <SectionRule id="if-project-brief" numeral="01" title="Brief">
        <p className="if-prose">{idea.summary}</p>
      </SectionRule>

      <SectionRule id="if-project-fit" numeral="02" title="Why it fits">
        <div className="if-narrative">
          <div className="if-narrative__prose">
            {idea.why_fits ? (
              <p className="if-prose">{idea.why_fits}</p>
            ) : (
              <p className="if-prose if-prose--muted">
                No fit explanation was returned for this sheet.
              </p>
            )}
          </div>
          <div className="if-narrative__evidence">
            {idea.fit ? (
              <FitMeter band={idea.fit.band} />
            ) : (
              <p className="if-prose if-prose--muted">Fit explanation unavailable for this sheet.</p>
            )}
            <SignalChips
              interests={idea.fit?.matched_interests ?? []}
              skills={idea.fit?.matched_skills ?? []}
            />
          </div>
        </div>
      </SectionRule>
    </>
  );
}
