/** §04 two ruled tables from the real `stack` and `skills_used` arrays. */
export default function StackPanel({
  stack,
  skillsUsed,
}: {
  stack: string[];
  skillsUsed: string[];
}) {
  return (
    <div className="if-stackpanel">
      <div className="if-stackpanel__table">
        <h3 className="if-stackpanel__title">Stack</h3>
        {stack.length > 0 ? (
          <ul className="if-signals__chips">
            {stack.map((item, index) => (
              <li key={`${index}-${item}`} className="if-tag">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="if-prose if-prose--muted">No stack was returned for this sheet.</p>
        )}
      </div>
      <div className="if-stackpanel__table">
        <h3 className="if-stackpanel__title">Skills used</h3>
        {skillsUsed.length > 0 ? (
          <ul className="if-signals__chips">
            {skillsUsed.map((item, index) => (
              <li key={`${index}-${item}`} className="if-tag if-tag--quiet">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="if-prose if-prose--muted">No skills list was returned for this sheet.</p>
        )}
      </div>
    </div>
  );
}
