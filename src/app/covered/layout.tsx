import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import { covered as copy } from "@/content/covered";
import "./covered.css";

/** Archivo with its width axis, so numbers and team names can run wide. */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });
/** Labels, lines and amounts: a typewriter mono, like a printed ticket. */
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: true, follow: false },
  // A pasted link shows Covered, not the rest of the site. The picture is opengraph-image.tsx beside this file.
  openGraph: { title: copy.share.title, description: copy.share.description, siteName: copy.metaTitle, url: "/covered", type: "website" },
  twitter: { card: "summary_large_image", title: copy.share.title, description: copy.share.description },
  // Added to a phone's home screen, it opens full screen as "Covered".
  appleWebApp: { capable: true, title: "Covered", statusBarStyle: "black-translucent" },
};

/** Phones first: the browser bars take the felt colour, and the page can use the full screen. */
export const viewport: Viewport = {
  themeColor: "#0f3a2c",
  viewportFit: "cover",
};

/**
 * Everything under /covered wears this: its own card table look over the top
 * of the site's, which stays behind it untouched.
 */
export default function CoveredLayout({ children }: { children: React.ReactNode }) {
  return <div className={`covered relative isolate ${archivo.variable} ${plexMono.variable}`}>{children}</div>;
}
