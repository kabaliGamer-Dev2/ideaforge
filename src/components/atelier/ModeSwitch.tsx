import SegmentedControl, { type SegmentOption } from "@/components/shared/SegmentedControl";
import type { GenMode } from "@/lib/workspace";

const OPTIONS: SegmentOption<GenMode>[] = [
  { value: "automatic", label: "Automatic" },
  { value: "customized", label: "Customized" },
];

/** Progressive disclosure: Automatic asks only for interests; Customized reveals the bench. */
export default function ModeSwitch({
  mode,
  onChange,
}: {
  mode: GenMode;
  onChange: (mode: GenMode) => void;
}) {
  return (
    <SegmentedControl
      id="if-mode"
      label="Mode"
      options={OPTIONS}
      value={mode}
      onChange={onChange}
      hint={
        mode === "automatic"
          ? "Interests only — medium difficulty, 12 weeks."
          : "Choose technologies, difficulty and weeks yourself."
      }
    />
  );
}
