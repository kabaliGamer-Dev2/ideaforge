/**
 * Client-side re-grouping of the existing SKILL_POOL into the nine palette
 * categories the redesign requires. This module invents no technology names:
 * every entry is a string that already exists in `pools.ts` (54 names).
 */
export interface TechGroup {
  id: string;
  label: string;
  skills: string[];
}

export const TECH_GROUPS: TechGroup[] = [
  {
    id: "frontend",
    label: "Frontend",
    skills: ["React", "Next.js", "HTML/CSS", "Tailwind", "Redux"],
  },
  {
    id: "backend",
    label: "Backend",
    skills: [
      "Node.js",
      "Express",
      "Django",
      "Flask",
      "GraphQL",
      "APIs",
      "REST APIs",
      "WebSockets",
      "Arduino",
      "IoT",
    ],
  },
  {
    id: "languages",
    label: "Languages",
    skills: ["JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Go", "Rust", "PHP"],
  },
  {
    id: "data",
    label: "Data",
    skills: [
      "SQL",
      "PostgreSQL",
      "MongoDB",
      "Redis",
      "Data Analysis",
      "Pandas",
      "Power BI",
      "Tableau",
    ],
  },
  {
    id: "aiml",
    label: "AI/ML",
    skills: [
      "Machine Learning",
      "TensorFlow",
      "PyTorch",
      "scikit-learn",
      "NumPy",
      "Computer Vision",
      "NLP",
      "LLMs",
    ],
  },
  {
    id: "mobile",
    label: "Mobile",
    skills: ["Flutter", "Android", "Kotlin", "Swift"],
  },
  {
    id: "cloud",
    label: "Cloud",
    skills: ["AWS", "GCP", "Azure", "Firebase"],
  },
  {
    id: "devops",
    label: "DevOps",
    skills: ["Git", "Docker", "Linux"],
  },
  {
    id: "testing-design",
    label: "Testing & Design",
    skills: ["Testing", "UI/UX", "Figma"],
  },
];

/** The canonical count is derived from the palette itself, never hardcoded copy. */
export const TECH_TOTAL = TECH_GROUPS.reduce((total, group) => total + group.skills.length, 0);
