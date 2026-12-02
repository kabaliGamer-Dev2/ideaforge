/**
 * Atelier v3 composition vocabulary — the user's actual stack request.
 *
 * Languages: 12 across WEB / GENERAL / SYSTEMS / MOBILE / DATA.
 * Layers: the eight requested full-stack layers (BUILD / SPECIALISE / OPERATE).
 * Both are real request inputs; selections contribute concrete tools from the
 * existing 54-name catalogue to the derived skill list.
 */
import { TECH_GROUPS } from "@/lib/tech";

export interface LanguageSpec {
  id: string;
  name: string;
  group: string;
  tools: string[];
}

export const LANGUAGE_GROUPS = ["WEB", "GENERAL", "SYSTEMS", "MOBILE", "DATA"] as const;

/** Display order; the request sends this canonical order. */
export const LANGUAGE_SPECS: LanguageSpec[] = [
  { id: "javascript", name: "JavaScript", group: "WEB", tools: ["JavaScript", "React", "Node.js"] },
  { id: "typescript", name: "TypeScript", group: "WEB", tools: ["TypeScript", "React", "Next.js"] },
  { id: "php", name: "PHP", group: "WEB", tools: ["PHP", "APIs"] },
  { id: "python", name: "Python", group: "GENERAL", tools: ["Python", "Django", "Flask", "Pandas"] },
  { id: "java", name: "Java", group: "GENERAL", tools: ["Java", "APIs"] },
  { id: "csharp", name: "C#", group: "GENERAL", tools: ["C#", "APIs"] },
  { id: "go", name: "Go", group: "GENERAL", tools: ["Go", "APIs", "Docker"] },
  { id: "cpp", name: "C++", group: "SYSTEMS", tools: ["C++", "Arduino"] },
  { id: "rust", name: "Rust", group: "SYSTEMS", tools: ["Rust", "Linux"] },
  { id: "kotlin", name: "Kotlin", group: "MOBILE", tools: ["Kotlin", "Android"] },
  { id: "swift", name: "Swift", group: "MOBILE", tools: ["Swift"] },
  { id: "sql", name: "SQL", group: "DATA", tools: ["SQL", "PostgreSQL", "Data Analysis"] },
];

export interface LayerSpec {
  /** Request value and display name (the user's vocabulary, verbatim). */
  id: string;
  ordinal: number;
  name: string;
  group: "BUILD" | "SPECIALISE" | "OPERATE";
  /** Catalogue category this layer maps to in SpecificTools. */
  category: string;
  description: string;
  tools: string[];
}

function categoryTools(category: string): string[] {
  return TECH_GROUPS.find((group) => group.id === category)?.skills ?? [];
}

export const LAYER_SPECS: LayerSpec[] = [
  {
    id: "Frontend",
    ordinal: 1,
    name: "Frontend",
    group: "BUILD",
    category: "frontend",
    description: "UI, screens and client state.",
    tools: categoryTools("frontend"),
  },
  {
    id: "Backend",
    ordinal: 2,
    name: "Backend",
    group: "BUILD",
    category: "backend",
    description: "APIs, services and business rules.",
    tools: categoryTools("backend"),
  },
  {
    id: "Database",
    ordinal: 3,
    name: "Database",
    group: "BUILD",
    category: "data",
    description: "Schema, queries and persistence.",
    tools: categoryTools("data"),
  },
  {
    id: "AI/ML",
    ordinal: 4,
    name: "AI/ML",
    group: "SPECIALISE",
    category: "aiml",
    description: "Models, inference and data science.",
    tools: categoryTools("aiml"),
  },
  {
    id: "Mobile",
    ordinal: 5,
    name: "Mobile",
    group: "SPECIALISE",
    category: "mobile",
    description: "Native and cross-platform apps.",
    tools: categoryTools("mobile"),
  },
  {
    id: "Cloud",
    ordinal: 6,
    name: "Cloud",
    group: "OPERATE",
    category: "cloud",
    description: "Hosting, storage and managed services.",
    tools: categoryTools("cloud"),
  },
  {
    id: "DevOps",
    ordinal: 7,
    name: "DevOps",
    group: "OPERATE",
    category: "devops",
    description: "Build, deploy and operate.",
    tools: categoryTools("devops"),
  },
  {
    id: "Testing & Design",
    ordinal: 8,
    name: "Testing & Design",
    group: "OPERATE",
    category: "testing-design",
    description: "Tests, reviews and interface design.",
    tools: categoryTools("testing-design"),
  },
];

export const LAYER_GROUPS = ["BUILD", "SPECIALISE", "OPERATE"] as const;

const ALL_TOOLS = TECH_GROUPS.flatMap((group) => group.skills);

/** Effective skill list: language/layer implications + explicitly chosen tools. */
export function derivedSkills(languages: string[], layers: string[], extras: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (value: string): void => {
    const key = value.trim().toLowerCase();
    if (key.length === 0 || seen.has(key)) return;
    seen.add(key);
    out.push(value);
  };
  languages.forEach((name) => {
    LANGUAGE_SPECS.find((spec) => spec.name.toLowerCase() === name.toLowerCase())?.tools.forEach(add);
  });
  layers.forEach((name) => {
    LAYER_SPECS.find((spec) => spec.name.toLowerCase() === name.toLowerCase())?.tools.forEach(add);
  });
  extras.forEach(add);
  return out;
}

/** Categories implied by the chosen layers (SpecificTools never shows Languages). */
export function layerCategories(layers: string[]): { id: string; label: string; tools: string[] }[] {
  const seen = new Set<string>();
  const out: { id: string; label: string; tools: string[] }[] = [];
  layers.forEach((name) => {
    const spec = LAYER_SPECS.find((layer) => layer.name.toLowerCase() === name.toLowerCase());
    if (!spec || seen.has(spec.category)) return;
    seen.add(spec.category);
    const group = TECH_GROUPS.find((candidate) => candidate.id === spec.category);
    out.push({ id: spec.category, label: group?.label ?? spec.category, tools: group?.skills ?? [] });
  });
  return out;
}

/** Tools available through the chosen layers; empty until a layer is chosen. */
export function relevantTools(layers: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  layerCategories(layers).forEach((category) => {
    category.tools.forEach((tool) => {
      const key = tool.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(tool);
      }
    });
  });
  return out;
}

export function allCatalogueTools(): string[] {
  return ALL_TOOLS;
}
