import ModeSwitch from "./ModeSwitch";
import type { GenMode } from "@/lib/workspace";

/** The Atelier opening spread: mechanism-named hero, lead and mode switch. */
export default function AtelierHero({
  mode,
  onModeChange,
}: {
  mode: GenMode;
  onModeChange: (mode: GenMode) => void;
}) {
  return (
    <header className="if-hero if-atelierhero">
      <h1 className="if-hero__title" id="view-title" tabIndex={-1}>
        Set the brief. Read the engine.
      </h1>
      <p className="if-hero__lead">
        One brief. Three ranked sheets. Every parameter, guard and rank in plain sight.
      </p>
      <div className="if-atelierhero__controls">
        <ModeSwitch mode={mode} onChange={onModeChange} />
      </div>
    </header>
  );
}
