/**
 * A person's photo, or their initials on their favourite team's colour when
 * they have not uploaded one.
 */
export function avatarUrl(userId: string, avatarAt: string | null): string | null {
  return avatarAt ? `/covered/api/avatar/${userId}?v=${Date.parse(avatarAt)}` : null;
}

export function Avatar({
  userId,
  avatarAt,
  name,
  color,
  size = 36,
}: {
  userId: string;
  avatarAt: string | null;
  name: string;
  color?: string | null;
  size?: number;
}) {
  const url = avatarUrl(userId, avatarAt);
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";
  const style = { width: size, height: size };
  if (url) {
    return (
      // Logos and photos are already small; next/image would only add a hop.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" width={size} height={size} style={style} className="shrink-0 rounded-full object-cover ring-1 ring-white/10" />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...style, backgroundColor: color ? `#${color}` : "var(--cv-panel-2)", fontSize: size * 0.38 }}
      className="grid shrink-0 place-items-center rounded-full font-bold text-white ring-1 ring-white/10"
    >
      {initials}
    </span>
  );
}
