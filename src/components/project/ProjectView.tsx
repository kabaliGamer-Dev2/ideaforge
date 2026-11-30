import FeatureLedger from "./FeatureLedger";
import FeasibilitySpec from "./FeasibilitySpec";
import MentorStation from "./MentorStation";
import ProjectHeader from "./ProjectHeader";
import ProjectNarrative from "./ProjectNarrative";
import ResearchStation from "./ResearchStation";
import RoadmapSpine from "./RoadmapSpine";
import StackPanel from "./StackPanel";
import SectionRule from "@/components/shared/SectionRule";
import type { ClientIdea } from "@/lib/types";
import type { MentorState, ResearchState, SaveState } from "@/lib/workspace";

/**
 * §01–§08 deep dive on the selected sheet. Sections map only to real payload
 * fields; research and mentor are stations with honest states.
 */
export default function ProjectView({
  idea,
  rank,
  save,
  research,
  mentor,
  onSave,
  onRunResearch,
  onAskMentor,
}: {
  idea: ClientIdea;
  rank: number;
  save: SaveState;
  research: ResearchState;
  mentor: MentorState;
  onSave: () => void;
  onRunResearch: () => void;
  onAskMentor: (message: string) => void;
}) {
  const saveStatus: "idle" | "loading" | "ready" | "error" =
    save.status === "loading" && save.clientId === idea.id
      ? "loading"
      : save.status === "ready" && save.clientId === idea.id
        ? "ready"
        : save.status === "error" && save.clientId === idea.id
          ? "error"
          : "idle";
  const saveMessage =
    save.status === "error" && save.clientId === idea.id ? save.message : null;

  return (
    <div className="if-view if-project">
      <ProjectHeader idea={idea} rank={rank} save={save} onSave={onSave} />
      <ProjectNarrative idea={idea} />

      <SectionRule id="if-project-features" numeral="03" title="What you build">
        <FeatureLedger features={idea.features} />
      </SectionRule>

      <SectionRule id="if-project-stack" numeral="04" title="Stack">
        <StackPanel stack={idea.stack} skillsUsed={idea.skills_used} />
      </SectionRule>

      <SectionRule id="if-project-feasibility" numeral="05" title="Feasibility">
        <FeasibilitySpec idea={idea} />
      </SectionRule>

      <SectionRule id="if-project-journey" numeral="06" title="Build journey">
        <RoadmapSpine roadmap={idea.roadmap} weeks={idea.duration_weeks} />
      </SectionRule>

      <SectionRule id="if-project-research" numeral="07" title="Research dossier">
        <ResearchStation ideaId={idea.id} state={research} onRun={onRunResearch} />
      </SectionRule>

      <SectionRule id="if-project-mentor" numeral="08" title="Mentor">
        <MentorStation
          saved={saveStatus === "ready"}
          saveStatus={saveStatus}
          saveMessage={saveMessage}
          mentor={mentor}
          onAsk={onAskMentor}
          onRetry={onAskMentor}
        />
      </SectionRule>
    </div>
  );
}
