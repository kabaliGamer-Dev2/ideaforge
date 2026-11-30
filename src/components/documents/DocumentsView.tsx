import DocSkeleton from "./DocSkeleton";
import DocumentWorkspace from "./DocumentWorkspace";
import StatusPill from "@/components/shell/StatusPill";
import ViewHeader from "@/components/shell/ViewHeader";
import Button from "@/components/shared/Button";
import Notice from "@/components/shared/Notice";
import Sheet from "@/components/shared/Sheet";
import type { ClientIdea } from "@/lib/types";
import type { FilesState, Profile, ToastState } from "@/lib/workspace";

export default function DocumentsView({
  idea,
  files,
  profile,
  onGenerate,
  onRegenerate,
  onNotify,
}: {
  idea: ClientIdea;
  files: FilesState;
  profile: Profile;
  onGenerate: () => void;
  onRegenerate: () => void;
  onNotify: (message: string, tone: ToastState["tone"]) => void;
}) {
  const ready = files.status === "ready" && files.ideaId === idea.id ? files : null;

  return (
    <div className="if-view if-documents">
      <ViewHeader
        meta="04 / DOCUMENTS"
        title="Project documents"
        lead="Five generated documents plus an in-browser handoff for a coding agent. Read, copy, download one file, or take the whole set as a ZIP."
        actions={
          <>
            <p className="if-documents__idea">{idea.title}</p>
            {ready ? (
              <StatusPill
                tone={ready.source === "fallback" ? "warning" : "live"}
                label={
                  ready.source === "fallback"
                    ? "Template fallback"
                    : ready.provider
                      ? `AI · ${ready.provider}`
                      : "AI generated"
                }
              />
            ) : null}
          </>
        }
      />

      {ready ? (
        <DocumentWorkspace
          idea={idea}
          files={ready.files}
          profile={profile}
          onRegenerate={onRegenerate}
          onNotify={onNotify}
        />
      ) : files.status === "loading" ? (
        <div className="if-documents__loading">
          <p className="if-statusline" role="status">
            Generating five documents… requests can take a while; the server queues them.
          </p>
          <DocSkeleton />
        </div>
      ) : files.status === "error" ? (
        <div className="if-documents__error">
          <Notice
            tone="error"
            title="Document generation failed"
            action={{ label: "Try again", onClick: onGenerate }}
          >
            {files.message}
          </Notice>
        </div>
      ) : (
        <Sheet paperStack className="if-documents__intro">
          <p className="if-station__plate">Starter pack</p>
          <h2 className="if-documents__intro-title">Generate the five documents</h2>
          <p className="if-prose">
            The starter pack is built from this project sheet and your profile: PRD, BRAIN,
            ARCHITECTURE, PLAN and a day-by-day plan. AGENTS.md is then assembled in-browser from
            those documents. Nothing is downloaded automatically.
          </p>
          <Button variant="primary" size="lg" onClick={onGenerate}>
            Generate starter pack
          </Button>
        </Sheet>
      )}
    </div>
  );
}
