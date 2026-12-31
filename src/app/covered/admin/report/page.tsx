import Link from "next/link";
import { covered as copy } from "@/content/covered";
import { chips, formatLine, signedChips } from "@/lib/covered/lines";
import { filterQuery, LEDGER_KINDS, parseFilter, winRate, type LedgerKind, type ReportFilter } from "@/lib/covered/report";
import {
  adminEntries,
  inPlayNow,
  kindTotals,
  leagueOptions,
  leagueReport,
  ledgerEntries,
  mismatches,
  outcomes,
  playerReport,
  type LedgerEntry,
} from "@/lib/covered/server/report";
import { CoveredChrome } from "@/components/covered/CoveredChrome";
import { LocalTime } from "@/components/covered/LocalTime";
import { ArrowLeft } from "@/components/covered/Icons";
import { requireAdmin } from "../../session";

export const dynamic = "force-dynamic";

/** How many ledger entries the page lists; the CSV has the rest. */
const SHOWN = 200;

/**
 * For the people in COVERED_ADMINS: what happened to every chip. Totals,
 * results, each league and each player, then the ledger itself, the changes
 * made by hand and the balance check. Filters live in the query string.
 */
export default async function ReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireAdmin();
  const f = parseFilter(await searchParams);
  const t = copy.report;
  const [options, totals, results, open, leagues, players, entries, changes, bad] = await Promise.all([
    leagueOptions(),
    kindTotals(f),
    outcomes(f),
    inPlayNow(f),
    leagueReport(f),
    playerReport(f),
    ledgerEntries(f, SHOWN),
    adminEntries(f, 50),
    mismatches(),
  ]);
  const by = (k: LedgerKind) => totals.find((r) => r.kind === k) ?? { n: 0, total: 0 };
  const won = results.find((r) => r.result === "won")?.n ?? 0;
  const lost = results.find((r) => r.result === "lost")?.n ?? 0;
  const settled = by("payout");
  const net = results.reduce((s, r) => s + r.paid - r.staked, 0);
  const tiles = [
    { label: t.tiles.issued, value: chips(by("join").total + by("rebuy").total + by("added").total), sub: t.tiles.issuedSub(by("join").n, by("added").n) },
    { label: t.tiles.wagered, value: chips(-by("stake").total), sub: t.tiles.wageredSub(by("stake").n) },
    { label: t.tiles.takenBack, value: chips(by("take_back").total), sub: t.tiles.takenBackSub(by("take_back").n) },
    { label: t.tiles.paid, value: chips(settled.total), sub: t.tiles.paidSub(settled.n) },
    { label: t.tiles.net, value: net === 0 ? "0" : signedChips(net), sub: t.tiles.netSub, tone: tone(net) },
    { label: t.tiles.inPlay, value: chips(open.chips), sub: t.tiles.inPlaySub(open.bets) },
  ];
  const csvHref = `/covered/admin/report/ledger.csv${filterQuery(f)}`;

  return (
    <>
      <CoveredChrome user={user} here="report" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link href="/covered/admin" className="cv-label hover:text-[var(--cv-text)]">
          <ArrowLeft size={11} /> {t.back}
        </Link>
        <h1 className="cv-wordmark mt-3 text-4xl">{t.title}</h1>
        <p className="mt-2 max-w-2xl text-[var(--cv-dim)]">{t.body}</p>

        <Filters f={f} options={options} />
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href={csvHref} className="cv-btn-ghost" download>
            {t.download}
          </a>
          <span className="text-xs text-[var(--cv-dim)]">{t.downloadNote}</span>
        </div>

        <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {tiles.map((x) => (
            <li key={x.label} className="cv-panel p-4">
              <p className="cv-label">{x.label}</p>
              <p className={`cv-wide mt-1 text-2xl leading-tight ${x.tone ?? ""}`}>{x.value}</p>
              <p className="cv-num mt-1 text-[0.6875rem] text-[var(--cv-dim)]">{x.sub}</p>
            </li>
          ))}
        </ul>

        <Section title={t.check}>
          {bad.length === 0 ? (
            <p className="cv-panel p-4 text-sm">
              <span className="cv-up font-bold">{t.checkOk}</span>
            </p>
          ) : (
            <div className="cv-panel p-4 text-sm">
              <p className="cv-down font-bold">{t.checkBad(bad.length)}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {bad.map((m) => (
                  <li key={`${m.leagueName}-${m.name}`}>{t.checkRow(m.leagueName, m.name, chips(m.balance), chips(m.ledgerTotal))}</li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section title={t.outcomes} note={t.winRate(winRate(won, lost))}>
          <Table
            head={[t.outcomeCols.result, t.outcomeCols.bets, t.outcomeCols.staked, t.outcomeCols.paid]}
            right={[1, 2, 3]}
            rows={results.map((r) => [t.outcome[r.result as keyof typeof t.outcome] ?? r.result, r.n, chips(r.staked), chips(r.paid)])}
          />
        </Section>

        <Section title={t.leagues}>
          <Table
            head={[t.cols.league, t.cols.members, t.cols.issued, t.cols.bets, t.cols.wagered, t.cols.paid, t.cols.net, t.cols.record, t.cols.inPlay, t.cols.balance]}
            right={[1, 2, 3, 4, 5, 6, 7, 8, 9]}
            rows={leagues.map((l) => [
              <Link key="l" href={`/covered/admin/report${filterQuery(f, { league: l.code })}`} className="font-bold underline-offset-2 hover:underline">
                {l.name}
              </Link>,
              l.members,
              chips(l.issued),
              l.bets,
              chips(l.wagered),
              chips(l.paid),
              <span key="n" className={tone(l.net)}>
                {l.net === 0 ? "0" : signedChips(l.net)}
              </span>,
              `${l.won}-${l.lost}-${l.pushed}`,
              chips(l.inPlay),
              chips(l.balances),
            ])}
          />
        </Section>

        <Section title={t.players}>
          <Table
            head={[t.cols.player, t.cols.league, t.cols.bets, t.cols.wagered, t.cols.paid, t.cols.net, t.cols.record, t.cols.rebuys, t.cols.inPlay, t.cols.balance]}
            right={[2, 3, 4, 5, 6, 7, 8, 9]}
            rows={players.map((p) => [
              <span key="p">
                <span className="font-bold">{p.name}</span>
                {p.username && <span className="cv-num ml-1.5 text-[var(--cv-dim)]">@{p.username}</span>}
              </span>,
              p.leagueName,
              p.bets,
              chips(p.wagered),
              chips(p.paid),
              <span key="n" className={tone(p.net)}>
                {p.net === 0 ? "0" : signedChips(p.net)}
              </span>,
              `${p.won}-${p.lost}-${p.pushed}`,
              p.rebuys,
              chips(p.inPlay),
              chips(p.balance),
            ])}
          />
        </Section>

        <Section title={t.ledger} note={t.ledgerShown(entries.length, SHOWN)}>
          <Table
            head={[t.ledgerCols.at, t.ledgerCols.player, t.ledgerCols.league, t.ledgerCols.entry, t.ledgerCols.game, t.ledgerCols.detail, t.ledgerCols.amount, t.ledgerCols.after]}
            right={[6, 7]}
            rows={entries.map((e) => [
              <LocalTime key="t" iso={e.at.toISOString()} className="whitespace-nowrap" />,
              e.name,
              e.leagueName,
              t.kinds[e.kind],
              e.matchup ?? "",
              detailText(e),
              <span key="a" className={tone(e.amount)}>
                {e.amount === 0 ? "0" : signedChips(e.amount)}
              </span>,
              e.balanceAfter === null ? <span key="b" className="text-[var(--cv-dim)]">{t.backfilled}</span> : chips(e.balanceAfter),
            ])}
          />
        </Section>

        <Section title={t.adminLog}>
          {changes.length === 0 ? (
            <p className="text-sm text-[var(--cv-dim)]">{t.noAdmin}</p>
          ) : (
            <Table
              head={[t.adminCols.at, t.adminCols.who, t.adminCols.game, t.adminCols.change]}
              rows={changes.map((a) => [
                <LocalTime key="t" iso={a.at.toISOString()} className="whitespace-nowrap" />,
                a.email,
                a.matchup ?? a.gameId,
                `${t.adminActions[a.action as keyof typeof t.adminActions] ?? a.action}: ${gameText(a.before, a.home)} to ${gameText(a.after, a.home)}`,
              ])}
            />
          )}
        </Section>
      </main>
    </>
  );
}

function Filters({ f, options }: { f: ReportFilter; options: { code: string; name: string }[] }) {
  const t = copy.report;
  // A plain GET form: the filters land in the query string, so a report is a link.
  return (
    <form method="get" className="cv-panel mt-6 flex flex-wrap items-end gap-3 p-4" aria-label={t.filters}>
      <label className="flex flex-col gap-1">
        <span className="cv-label">{t.league}</span>
        <select name="league" defaultValue={f.league ?? ""} className="cv-input">
          <option value="">{t.allLeagues}</option>
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="cv-label">{t.from}</span>
        <input type="date" name="from" defaultValue={f.from ?? ""} className="cv-input cv-num" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="cv-label">{t.to}</span>
        <input type="date" name="to" defaultValue={f.to ?? ""} className="cv-input cv-num" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="cv-label">{t.kind}</span>
        <select name="kind" defaultValue={f.kind ?? ""} className="cv-input">
          <option value="">{t.allKinds}</option>
          {LEDGER_KINDS.map((k) => (
            <option key={k} value={k}>
              {t.kinds[k]}
            </option>
          ))}
        </select>
      </label>
      <button className="cv-btn">{t.apply}</button>
      <Link href="/covered/admin/report" className="cv-btn-ghost">
        {t.reset}
      </Link>
      <p className="w-full text-xs text-[var(--cv-dim)]">{t.days}</p>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="cv-wordmark text-2xl">{title}</h2>
        {note && <p className="cv-num text-xs text-[var(--cv-dim)]">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** A table on a ticket. Wide ones scroll sideways inside their panel rather than widen the page. */
function Table({ head, rows, right = [] }: { head: string[]; rows: React.ReactNode[][]; right?: number[] }) {
  if (rows.length === 0) return <p className="cv-panel p-4 text-sm text-[var(--cv-dim)]">{copy.report.none}</p>;
  return (
    <div className="cv-panel overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--cv-line)]">
            {head.map((h, i) => (
              <th key={h} scope="col" className={`cv-label px-3 py-2.5 font-normal whitespace-nowrap ${right.includes(i) ? "text-right" : "text-left"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--cv-line)]">
          {rows.map((r, k) => (
            <tr key={k}>
              {r.map((c, i) => (
                <td key={i} className={`px-3 py-2 align-top ${right.includes(i) ? "cv-num text-right whitespace-nowrap" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function tone(n: number) {
  return n > 0 ? "cv-up" : n < 0 ? "cv-down" : "";
}

/** What a ledger entry was for, in a few words: the pick, and for a settled bet its result and final. */
function detailText(e: LedgerEntry): string {
  const d = e.detail;
  const t = copy.report;
  const team = d.side === "home" ? e.home : d.side === "away" ? e.away : null;
  const pick = typeof d.line === "number" ? `${team ?? d.side} ${formatLine(d.line)}` : null;
  const parts: string[] = [];
  if (pick) parts.push(pick);
  if (typeof d.stake === "number" && e.kind === "payout") parts.push(`${chips(d.stake)} staked`);
  if (typeof d.result === "string") parts.push(t.outcome[d.result as keyof typeof t.outcome] ?? d.result);
  if (typeof d.awayScore === "number" && typeof d.homeScore === "number") parts.push(`${d.awayScore}-${d.homeScore}`);
  return parts.join(" · ");
}

/** A game snapshot from the admin log: the home line and the state or score (away first, as the matchup reads). */
function gameText(g: Record<string, unknown>, home: string | null): string {
  const line = g.home_line === null || g.home_line === undefined ? "no line" : `${home ?? "home"} ${formatLine(Number(g.home_line))}`;
  const score = g.home_score !== null && g.home_score !== undefined ? `${g.away_score}-${g.home_score}` : String(g.state ?? "");
  return `${line}, ${score}`;
}
