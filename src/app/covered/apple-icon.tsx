import { ImageResponse } from "next/og";

/** The home screen icon for Covered: the chip mark on the night background. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const notches = [0, 60, 120, 180, 240, 300];
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#080c14" }}>
      <svg width="136" height="136" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="15" fill="#ffd23f" />
        <circle cx="16" cy="16" r="10.5" fill="none" stroke="#1a1400" strokeWidth="1.5" strokeDasharray="3.3 2.2" />
        {notches.map((a) => (
          <rect key={a} x="14.6" y="1" width="2.8" height="4.2" rx="0.6" fill="#1a1400" transform={`rotate(${a} 16 16)`} />
        ))}
        <path d="M11 16.4l3.3 3.3L21.2 12.6" fill="none" stroke="#1a1400" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>,
    size,
  );
}
