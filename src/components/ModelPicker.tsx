import type { ModelChoice } from "@/lib/types";

const MODEL_KEY = "ideaforge_model";

export default function ModelPicker({ value, onChange }: {
  value: ModelChoice;
  onChange: (m: ModelChoice) => void;
}) {
  function select(m: ModelChoice) {
    try {
      sessionStorage.setItem(MODEL_KEY, m);
    } catch { /* ignore */ }
    onChange(m);
  }

  const options: { id: ModelChoice; label: string; note: string }[] = [
    { id: "auto", label: "Auto", note: "best available provider" },
    { id: "zen", label: "OpenCode Zen", note: "mimo-v2.5-free" },
    { id: "gemini", label: "Gemini", note: "your key or the server's" },
    { id: "nvidia", label: "NVIDIA", note: "nemotron-3-super-120b-a12b" },
  ];

  return (
    <div className="field">
      <label htmlFor="model">AI model</label>
      <select id="model" value={value} onChange={(e) => select(e.target.value as ModelChoice)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label} — {o.note}
          </option>
        ))}
      </select>
    </div>
  );
}
