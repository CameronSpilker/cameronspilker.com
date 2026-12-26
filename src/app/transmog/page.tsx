import type { Metadata } from "next";
import Link from "next/link";
import { Planner } from "@/components/transmog/Planner";
import { transmog as copy } from "@/content/transmog";
import { site } from "@/content/site";
import { transmogEnabled } from "@/lib/transmog/server/api";

export const metadata: Metadata = {
  title: `${copy.name} · ${site.name}`,
  description: copy.description,
  alternates: { canonical: `/${copy.slug}` },
  // A pasted link shows the planner, not the rest of the site. The picture is opengraph-image.tsx beside this file.
  openGraph: {
    title: copy.share.title,
    description: copy.share.description,
    siteName: copy.title,
    url: `${site.url}/${copy.slug}`,
    type: "website",
  },
  twitter: { card: "summary_large_image", title: copy.share.title, description: copy.share.description },
};

/** Read per request, so setting the Blizzard key switches the page on without a rebuild. */
export const dynamic = "force-dynamic";

export default function TransmogPage() {
  const on = transmogEnabled();
  return (
    <main className="mx-auto w-full max-w-6xl px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-8 sm:px-6">
      <header className="flex items-end justify-between gap-3 py-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h1 className="tm-title text-xl leading-tight sm:text-3xl">{copy.title}</h1>
          <span className="tm-serif text-[10px] tracking-[0.2em] text-[var(--tm-dim)] uppercase">{copy.tag}</span>
        </div>
        <Link href="/" className="shrink-0 text-xs text-[var(--tm-dim)] hover:text-[var(--tm-gold-soft)]">
          {copy.back}
        </Link>
      </header>

      {on ? (
        <Planner />
      ) : (
        <div className="tm-frame mx-auto max-w-2xl p-6">
          <p className="tm-title text-lg">{copy.off.title}</p>
          <p className="mt-2 text-sm">{copy.off.body}</p>
        </div>
      )}

      <p className="mx-auto mt-10 max-w-2xl text-center text-[11px] text-[var(--tm-dim)]">{copy.footnote}</p>
    </main>
  );
}
