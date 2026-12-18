import type { Metadata } from "next";
import { ToolChrome } from "@/components/tools/ToolChrome";
import { Planner } from "@/components/transmog/Planner";
import { transmog as copy } from "@/content/transmog";
import { site } from "@/content/site";
import { transmogEnabled } from "@/lib/transmog/server/api";

export const metadata: Metadata = {
  title: `${copy.name} · ${site.name}`,
  description: copy.description,
  alternates: { canonical: `/${copy.slug}` },
  openGraph: {
    title: copy.title,
    description: copy.description,
    url: `${site.url}/${copy.slug}`,
    type: "website",
  },
};

/** Read per request, so setting the Blizzard key switches the page on without a rebuild. */
export const dynamic = "force-dynamic";

export default function TransmogPage() {
  const on = transmogEnabled();
  return (
    <>
      <ToolChrome section={copy.section} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-3xl font-extrabold tracking-tight text-bright sm:text-5xl">
          <span className="text-gradient">{copy.title}</span>
        </h1>
        <p className="mt-3 max-w-2xl text-base text-body sm:text-lg">{copy.lede}</p>

        <div className="mt-6 sm:mt-8">
          {on ? (
            <Planner />
          ) : (
            <div className="glass rounded-[28px] p-6">
              <p className="text-lg font-bold text-bright">{copy.off.title}</p>
              <p className="mt-2 text-sm">{copy.off.body}</p>
            </div>
          )}
        </div>

        <p className="mt-12 max-w-2xl text-xs">{copy.footnote}</p>
      </main>
    </>
  );
}
