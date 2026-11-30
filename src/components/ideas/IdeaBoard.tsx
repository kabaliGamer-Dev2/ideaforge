import IdeaSheet from "./IdeaSheet";
import type { ClientIdea } from "@/lib/types";

/** The ledger spread: three equal sheets separated by hairlines, no cards. */
export default function IdeaBoard({
  ideas,
  selectedIdeaId,
  onSelect,
}: {
  ideas: ClientIdea[];
  selectedIdeaId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="if-ideaboard">
      {ideas.map((idea, index) => (
        <IdeaSheet
          key={idea.id}
          idea={idea}
          rank={index + 1}
          selected={selectedIdeaId === idea.id}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
