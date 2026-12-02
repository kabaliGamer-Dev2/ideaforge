import type { Profile } from "@/lib/workspace";

/**
 * §01 margin marginalia: the brief's own counts. Read-only, no live-region spam
 * on typing; at <768 it becomes a three-cell strip above the content.
 */
export default function BriefIndex({ profile }: { profile: Profile }) {
  const skills = profile.mode === "automatic" ? "AUTO" : String(profile.skills.length);
  const rows = [
    { label: "Interests", value: String(profile.interests.length) },
    { label: "Skills", value: skills },
    { label: "Notes", value: `${profile.notes.length}/1,000` },
  ];

  return (
    <div className="if-briefindex" aria-label="Brief index">
      <p className="if-plate if-briefindex__plate">BRIEF</p>
      <dl className="if-briefindex__rows">
        {rows.map((row) => (
          <div className="if-briefindex__row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
