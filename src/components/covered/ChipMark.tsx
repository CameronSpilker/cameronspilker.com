export { Chip } from "./Chips";

/**
 * Covered's mark: a gold chip with a check through it. A chip because that is
 * the currency; a check because covering is the whole game.
 */
export function ChipMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 1.06} viewBox="0 0 32 34" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <radialGradient id="cv-mark" cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#f6d77f" />
          <stop offset="0.55" stopColor="#d9a334" />
          <stop offset="1" stopColor="#8d6411" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="18" r="15" fill="#8d6411" />
      <circle cx="16" cy="16" r="15" fill="url(#cv-mark)" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="14.4" y="1" width="3.2" height="4.4" rx="0.8" fill="#fff4d6" transform={`rotate(${a} 16 16)`} />
      ))}
      <circle cx="16" cy="16" r="10" fill="none" stroke="#fff4d6" strokeWidth="1.2" strokeDasharray="2.6 1.8" />
      <path d="M11 16.4l3.3 3.3L21.2 12.6" fill="none" stroke="#1d1a14" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
