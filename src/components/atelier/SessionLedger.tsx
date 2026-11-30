import { difficultyLabel, weeksLabel } from "@/lib/format";
import type { Difficulty } from "@/lib/types";
import type { GenMode } from "@/lib/workspace";

/**
 * The live parameter ledger beside the hero: exactly what "Generate" will ask
 * for. Values are the real form state; nothing is fabricated or persisted.
 */
export default function SessionLedger({
  mode,
  difficulty,
  weeks,
}: {
  mode: GenMode;
  difficulty: Difficulty;
  weeks: number;
}) {
  return (
    <aside className="if-sessionledger" aria-label="Session ledger">
      <p className="if-sessionledger__plate">This sheet</p>
      <dl className="if-sessionledger__rows">
        <div className="if-sessionledger__row">
          <dt className="if-sessionledger__label">Mode</dt>
          <dd className="if-sessionledger__value">{mode === "automatic" ? "Automatic" : "Customized"}</dd>
        </div>
        <div className="if-sessionledger__row">
          <dt className="if-sessionledger__label">Difficulty</dt>
          <dd className="if-sessionledger__value">{difficultyLabel(difficulty)}</dd>
        </div>
        <div className="if-sessionledger__row">
          <dt className="if-sessionledger__label">Horizon</dt>
          <dd className="if-sessionledger__value">{weeksLabel(weeks)}</dd>
        </div>
      </dl>
      <p className="if-sessionledger__foot">Exactly three sheets, ranked by fit.</p>
    </aside>
  );
}
