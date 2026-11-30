/** The Atelier opening spread — the only hero display type in the product. */
export default function AtelierHero() {
  return (
    <header className="if-hero">
      <h1 className="if-hero__title" id="view-title" tabIndex={-1}>
        Think beyond the obvious.
      </h1>
      <p className="if-hero__lead">
        Configure a profile and the atelier returns three defensible capstone ideas — each with a
        visible fit reason and a build order you can finish.
      </p>
    </header>
  );
}
