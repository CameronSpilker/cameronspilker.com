import { covered as copy } from "@/content/covered";
import { needParts } from "@/lib/covered/lines";

/** What a side's line needs, in words, with the margin in bold: "Wins by **7 or more**". */
export function Need({ line, className = "" }: { line: number; className?: string }) {
  const { lead, margin } = needParts(line);
  return (
    <span className={className}>
      {copy.game.need(lead)}
      {margin && <b className="font-extrabold whitespace-nowrap">{margin}</b>}
    </span>
  );
}
