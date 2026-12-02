import FallbackNotice from "./FallbackNotice";
import IdeaBoard from "./IdeaBoard";
import IdeaReceiptStrip from "./IdeaReceiptStrip";
import SkeletonCard from "./SkeletonCard";
import StatusPill from "@/components/shell/StatusPill";
import ViewHeader from "@/components/shell/ViewHeader";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import Notice from "@/components/shared/Notice";
import type { GeneratedResult, GenerationState, ViewId } from "@/lib/workspace";

export default function IdeasView({
  generation,
  generationError,
  selectedIdeaId,
  stale,
  onSelect,
  onRegenerate,
  onNavigate,
}: {
  generation: GenerationState;
  generationError: { message: string; code: number; retryable: boolean } | null;
  selectedIdeaId: string | null;
  stale: boolean;
  onSelect: (id: string) => void;
  onRegenerate: () => void;
  onNavigate: (view: ViewId) => void;
}) {
  const loading = generation.status === "loading";
  const current: GeneratedResult | null =
    generation.status === "ready"
      ? generation.data
      : generation.status === "loading"
        ? generation.previous
        : null;
  const count = current?.ideas.length ?? 0;
  const countLabel = `${String(count).padStart(2, "0")} ${count === 1 ? "sheet" : "sheets"}`;
  const title = current && count !== 3 ? `${count} ${count === 1 ? "sheet" : "sheets"}` : "Three sheets";
  const actions = current ? (
    <>
      <StatusPill
        tone={current.source === "fallback" ? "warning" : "live"}
        label={
          current.source === "fallback"
            ? "Template fallback"
            : current.provider
              ? `AI · ${current.provider}`
              : "AI generated"
        }
      />
      <span className="if-countplate">{countLabel}</span>
    </>
  ) : null;

  return (
    <div className="if-view if-ideas">
      <ViewHeader
        meta="02 / IDEAS"
        title={title}
        lead="Ranked by fit to your profile. Every sheet is equally usable — choose any one to open the deep dive."
        actions={actions}
      />

      {/* The same receipt as the Atelier, carried onto the results. */}
      {generation.status === "ready" ? <IdeaReceiptStrip result={generation.data} /> : null}

      {current ? (
        <div className="if-ideas__board">
          {loading ? (
            <p className="if-statusline" role="status">
              Regenerating three sheets… previous sheets stay below until the new set arrives.
            </p>
          ) : null}
          {generationError ? (
            <Notice
              tone="error"
              title="Generation failed"
              action={{ label: "Try again", onClick: onRegenerate }}
            >
              {generationError.message} Your previous sheets are still shown below.
            </Notice>
          ) : null}
          {stale && !loading ? (
            <Notice
              tone="info"
              title="Brief or engine changed since these sheets"
              action={{ label: "Regenerate", onClick: onRegenerate }}
            >
              You edited the brief or the engine contract after generating. This ledger keeps the
              original request; research and documents for a sheet use that same snapshot. Regenerate
              to match your new settings.
            </Notice>
          ) : null}
          <FallbackNotice
            source={current.source}
            provider={current.provider}
            keySource={current.receipt?.key_source ?? null}
          />
          {count > 0 && count < 3 ? (
            <Notice tone="info" title="Fewer sheets than requested">
              The model returned {count} usable {count === 1 ? "idea" : "ideas"} this time, so this
              ledger shows the real count. Generate again to try for three.
            </Notice>
          ) : null}
          {count > 0 ? (
            <IdeaBoard ideas={current.ideas} selectedIdeaId={selectedIdeaId} onSelect={onSelect} />
          ) : (
            <EmptyState
              numeral="00"
              title="No usable sheets returned"
              body="The generation completed without a usable idea. Try again, or adjust the profile first."
              action={{ label: "Generate again", onClick: onRegenerate }}
            />
          )}
        </div>
      ) : generation.status === "error" ? (
        <div className="if-ideas__empty">
          <Notice tone="error" title="Generation failed">
            {generation.message}
          </Notice>
          <div className="if-actions">
            <Button variant="primary" onClick={onRegenerate}>
              Try again
            </Button>
            <Button variant="secondary" onClick={() => onNavigate("atelier")}>
              Edit profile
            </Button>
          </div>
        </div>
      ) : loading ? (
        <div className="if-ideas__loading">
          <p className="if-statusline" role="status">
            Composing three sheets…
          </p>
          <div className="if-ideaboard">
            {[1, 2, 3].map((rank) => (
              <SkeletonCard key={rank} rank={rank} />
            ))}
          </div>
        </div>
      ) : (
        <div className="if-ideas__empty">
          <EmptyState
            numeral="00"
            title="No sheets yet"
            body="Three ranked sheets arrive here after your first generation. Configure interests (and optionally technologies) in the Atelier."
            action={{ label: "Configure your atelier", onClick: () => onNavigate("atelier") }}
          />
        </div>
      )}
    </div>
  );
}

/* v2 receipt strip wiring */
