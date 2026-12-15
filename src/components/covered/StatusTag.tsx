/**
 * A small label for a bet or a game. Colour is never the only signal: the word
 * is always there too.
 */
export function StatusTag({ status, children }: { status: string; children: React.ReactNode }) {
  return (
    <span className="cv-tag" data-status={status}>
      {children}
    </span>
  );
}
