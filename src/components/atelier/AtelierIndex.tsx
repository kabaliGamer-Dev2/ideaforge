const CELLS = {
  automatic: [
    { numeral: "01", label: "BRIEF" },
    { numeral: "02", label: "ENGINE" },
    { numeral: "03", label: "LOGIC" },
  ],
  customized: [
    { numeral: "01", label: "BRIEF" },
    { numeral: "02", label: "PRACTICE" },
    { numeral: "03", label: "ENGINE" },
    { numeral: "04", label: "LOGIC" },
  ],
} as const;

/**
 * The band index tells the truth for the current mode (Automatic drops the empty
 * Practice destination) and sticks under the viewport top so a long page stays
 * navigable. Static text, not links — the hash router owns the URL.
 */
export default function AtelierIndex({ mode }: { mode: "automatic" | "customized" }) {
  const cells = CELLS[mode];
  return (
    <ol
      className={`if-atelierindex${cells.length === 3 ? " if-atelierindex--three" : ""}`}
      aria-label="Atelier sections"
    >
      {cells.map((cell) => (
        <li className="if-atelierindex__cell" key={cell.numeral}>
          <span className="if-atelierindex__num">{cell.numeral}</span>
          <span className="if-atelierindex__label">{cell.label}</span>
        </li>
      ))}
    </ol>
  );
}
