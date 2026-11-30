import type { Difficulty, FitBand } from "@/lib/types";

export const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "beginner", label: "Beginner" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "advanced", label: "Advanced" },
];

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  low: "Low",
  beginner: "Beginner",
  medium: "Medium",
  high: "High",
  advanced: "Advanced",
};

const BAND_LABELS: Record<FitBand, string> = {
  weak: "Weak",
  moderate: "Moderate",
  strong: "Strong",
  excellent: "Excellent",
};

const BAND_TICKS: Record<FitBand, number> = {
  weak: 3,
  moderate: 6,
  strong: 9,
  excellent: 12,
};

export function difficultyLabel(value: Difficulty): string {
  return DIFFICULTY_LABELS[value] ?? value;
}

export function weeksLabel(weeks: number): string {
  return weeks === 1 ? "1 week" : `${weeks} weeks`;
}

export function bandLabel(band: FitBand): string {
  return BAND_LABELS[band] ?? band;
}

export function bandTicks(band: FitBand): number {
  return BAND_TICKS[band] ?? 0;
}

/** The five document keys are exactly the API keys returned by /api/project-files. */
export const DOC_KEYS = ["PRD.md", "BRAIN.md", "ARCHITECTURE.md", "PLAN.md", "PLAN-DAY.md"] as const;

export type DocKey = (typeof DOC_KEYS)[number];

export const DOC_DISPLAY: Record<DocKey, { name: string; short: string; caption: string }> = {
  "PRD.md": { name: "PRD.md", short: "PRD", caption: "Product requirements" },
  "BRAIN.md": { name: "BRAIN.md", short: "BRAIN", caption: "Working context" },
  "ARCHITECTURE.md": { name: "ARCHITECTURE.md", short: "ARCH", caption: "System design" },
  "PLAN.md": { name: "PLAN.md", short: "PLAN", caption: "Build plan" },
  "PLAN-DAY.md": { name: "PLAN-DAY.md", short: "DAY", caption: "Day-by-day plan" },
};

/** Keep download names safe without changing the visible document key. */
export function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/** A stable, filesystem-safe prefix for downloaded artefacts. */
export function filePrefix(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug.length > 0 ? slug : "project";
}

/** Human-readable server check time; the raw ISO value stays available via title. */
export function formatHealthTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return value;
  }
}

export function truncateStack(values: string[], limit: number): { shown: string[]; more: number } {
  if (values.length <= limit) return { shown: values, more: 0 };
  return { shown: values.slice(0, limit), more: values.length - limit };
}
