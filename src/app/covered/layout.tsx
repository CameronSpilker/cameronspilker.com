import type { Metadata } from "next";
import { covered as copy } from "@/content/covered";
import "./covered.css";

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
  robots: { index: true, follow: false },
};

/**
 * Everything under /covered wears this: its own night game look over the top
 * of the site's lights, which stay behind it untouched.
 */
export default function CoveredLayout({ children }: { children: React.ReactNode }) {
  return <div className="covered relative isolate">{children}</div>;
}
