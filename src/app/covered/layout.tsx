import type { Metadata, Viewport } from "next";
import { covered as copy } from "@/content/covered";
import "./covered.css";

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: true, follow: false },
  // Added to a phone's home screen, it opens full screen as "Covered".
  appleWebApp: { capable: true, title: "Covered", statusBarStyle: "black-translucent" },
};

/** Phones first: the browser bars take the night colour, and the page can use the full screen. */
export const viewport: Viewport = {
  themeColor: "#080c14",
  viewportFit: "cover",
};

/**
 * Everything under /covered wears this: its own night game look over the top
 * of the site's lights, which stay behind it untouched.
 */
export default function CoveredLayout({ children }: { children: React.ReactNode }) {
  return <div className="covered relative isolate">{children}</div>;
}
