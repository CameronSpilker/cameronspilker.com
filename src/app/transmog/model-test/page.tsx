import type { Metadata } from "next";
import { ModelTest } from "@/components/transmog/ModelTest";

/** TEMPORARY: the 3D preview test bench. Removed once the real preview lands. */
export const metadata: Metadata = { title: "3D preview test", robots: { index: false } };

export default function ModelTestPage() {
  return (
    <main className="mx-auto max-w-6xl p-4">
      <h1 className="tm-title mb-4 text-2xl">3D preview test</h1>
      <ModelTest />
    </main>
  );
}
