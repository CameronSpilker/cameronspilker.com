/**
 * Covered's mark: a poker chip with a check through it. A chip because that is
 * the currency; a check because covering is the whole game.
 */
export function ChipMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="15" fill="var(--cv-accent)" />
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="var(--cv-accent-ink)" strokeWidth="1.5" strokeDasharray="3.3 2.2" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="14.6" y="1" width="2.8" height="4.2" rx="0.6" fill="var(--cv-accent-ink)" transform={`rotate(${a} 16 16)`} />
      ))}
      <path
        d="M11 16.4l3.3 3.3L21.2 12.6"
        fill="none"
        stroke="var(--cv-accent-ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The chip glyph that stands in for a currency sign next to a number. */
export function Chip({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`inline-block h-[0.85em] w-[0.85em] align-[-0.05em] ${className}`}>
      <circle cx="8" cy="8" r="7.5" fill="var(--cv-accent)" />
      <circle cx="8" cy="8" r="4.6" fill="none" stroke="var(--cv-accent-ink)" strokeWidth="1.2" strokeDasharray="1.8 1.2" />
    </svg>
  );
}
