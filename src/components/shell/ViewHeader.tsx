import type { ReactNode } from "react";

/**
 * The shared view frame: metadata plate in the margin column, the view's single
 * h1 (`#view-title`, focused on route change), optional lead, optional status.
 * The plate sits beside the title on desktop and below it on small screens —
 * it is never an eyebrow above the heading.
 */
export default function ViewHeader({
  meta,
  title,
  lead,
  actions,
}: {
  meta: string;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="if-header">
      <div className="if-grid if-header__grid">
        <p className="if-header__meta">{meta}</p>
        <div className="if-header__content">
          <h1 className="if-header__title" id="view-title" tabIndex={-1}>
            {title}
          </h1>
          {lead ? <p className="if-header__lead">{lead}</p> : null}
        </div>
        {actions ? <div className="if-header__actions">{actions}</div> : null}
      </div>
    </header>
  );
}
