import type { Viewport } from "next";
import { Marcellus } from "next/font/google";
import "./transmog.css";

/** A flared serif for headings and item names, in the spirit of the game's lettering. */
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus" });

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  viewportFit: "cover",
};

/** Everything under /transmog wears the character screen look over the site's own. */
export default function TransmogLayout({ children }: { children: React.ReactNode }) {
  return <div className={`tmog relative isolate ${marcellus.variable}`}>{children}</div>;
}
