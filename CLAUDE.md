# Working in this repository

## House style

**Never use an em dash.** Not in page copy, not in code comments, not in
markdown, not in commit messages. This is enforced: `npm run check:prose` fails
the build on U+2014 (em dash) and U+2015 (horizontal bar), and it runs in CI
alongside lint and typecheck.

Do not fix a hit by swapping in a hyphen or an en dash. Rewrite the sentence. An
em dash is nearly always doing one of three jobs, and each has a plainer form:

| Job it was doing        | Use instead                       |
| ----------------------- | --------------------------------- |
| Introducing a list or an explanation | a colon                  |
| Splicing two sentences  | a full stop, and two sentences    |
| Enclosing an aside      | commas, or parentheses            |

A middle dot (`·`) is fine as a separator between short metadata fields, which
is what the mono labels across the site already use.

Other conventions that hold throughout:

- Copy is plain and specific. Say the number, name the tool, skip the adjective.
- The voice is relaxed: a portfolio of things I made, not a pitch.
- Buttons say what the reader gets, never "Visit site" or "Learn more".
- Nothing on the site claims a result the repos cannot back up. If a link is not
  live yet, the page says so rather than linking to a placeholder.

## Structure

Content and presentation are separate on purpose. Copy changes belong in
`src/content/`; components read from there and never hold their own strings.

```
src/
├── app/            # App Router entry: layout, page, global styles, /tools routes
├── components/     # Section components (Hero, Projects, Lab, Experience, ...)
│   └── tools/      # The tool pages, which are apps rather than sections
├── lib/            # Framework-free helpers (cron.ts drives the Lab countdown)
│   ├── dbt/        # Parser, metrics and colour rules for the run results tool
│   ├── debt/       # Month by month payoff simulation, in whole cents
│   ├── covered/    # Covered: spread rules, ESPN reader, standings (pure, tested); server/ holds DB, sign in, sync
│   ├── games/      # Pixel Football and Color Echo rules (pure, tested) and the Web Audio beeper
│   ├── transmog/   # WoW Forever transmog planner: classes, search rules, Wowhead links, outfit links, data ages (pure, tested); server/ holds the Blizzard key and the game data store
│   ├── enchants/   # Enchant finder: formula item ids and the auction price reader (pure, tested)
│   └── gifts/      # Gift list: ids, prices, page reader, input checks; server/ holds the DB
└── content/
    ├── site.ts        # name, tagline, contact links, Full Data Stack Lab URLs
    ├── home.ts        # homepage copy: nav, hero, section intros, about, contact
    ├── projects.ts    # the eight project cards and their calls to action
    ├── experience.ts  # three detailed roles plus the compact earlier list
    ├── lab.ts         # the Lab section: stats, the nightly countdown, links out
    ├── tools.ts       # copy for everything under /tools
    ├── games.ts       # copy for everything under /games
    ├── transmog.ts    # copy for /transmog
    └── covered.ts     # copy for everything under /covered
```

## Tools

`/tools` holds small things that run entirely in the browser. The rule that
makes them worth using is that nothing is uploaded: a person should be able to
drop a work artifact into one without asking anyone's permission first, so no
tool may gain a server round trip. Only the PDF signer says so on the page;
the other tools leave it unsaid.

### The one exception: the gift list

`/tools/gift-list` stores data, on purpose. A list that other people open from
a link and claim gifts from has to live somewhere they can all reach, so it is
kept in Postgres (Supabase in production) and its page says so plainly.

It is the only tool allowed to store anything. (Covered, below, also stores
data, but it is its own app at `/covered`, not a tool.) **Before adding storage, an
API route or any other server round trip to another tool, push back and ask
Cameron first**, even if the request sounds like it needs one. Name what would
be stored, who could read it, and whether a browser-only version (the URL
fragment, `localStorage`, a downloaded file) would do. Cameron asked for that
challenge explicitly.

How the gift list stays safe without accounts:

- A share link is `/tools/gift-list/<name>-<8 random chars>`; the random part
  is what keeps lists unguessable and apart (`src/lib/gifts/ids.ts`).
- The owner's edit key rides in the URL fragment (`/edit#key=...`), so it never
  reaches a request log, and the database keeps only its SHA-256.
- A guest's undo token works the same way and lives in their `localStorage`.
- The owner's view never receives claims, so the surprise holds.
- Claims lock the item row while counting, so two guests cannot both take the
  last one.
- The link preview fetches pages a person pasted. It goes through
  `src/lib/gifts/server/fetch.ts`, which refuses private and link-local
  addresses at connect time and on every redirect. Keep it that way.

Setup: `DATABASE_URL` (Supabase's transaction pooler, port 6543), and the
schema in `db/gift-list.sql`, which is safe to run twice. Without the variable
the pages say gift lists are not switched on, rather than erroring.

Everything under `src/lib/dbt` is pure and tested with `node --test`. Rendering
lives in `src/components/tools`. Chart colours come from the `--viz-*` tokens in
`globals.css`, which are a validated set rather than a chosen one: three
categorical slots that clear colour-vision separation on both surfaces, four
fixed status colours that always ship beside a label, and one sequential ramp.
Adding a fourth category means folding into "other", not inventing a hue.

`public/samples/run-results.sample.json` is generated by
`node scripts/make-sample-run.mjs` and is synthetic. It is deterministic, so it
only changes when the generator does.

`src/content/lab.ts` mirrors the `full-data-stack-lab` repository: the cron
string is copied from its Dagster schedules and the model and test counts are
countable in it (23 files under `transform/models`, 135 generic tests in the
schema YAML plus 12 singular tests). The page shows those counts as floors
("20+ models", "150+ tests"), so growth does not make it wrong, but a floor
must stay true and the cron string must match exactly. Count rather than guess:

```bash
find transform/models -name '*.sql' | wc -l    # models
ls transform/tests/*.sql | wc -l               # singular tests
# generic tests: total minus singular, from a parsed manifest
```

The longer story about the lab, its layers and its full schedule, is not here.
It lives at `lab.cameronspilker.com/how-it-works`, in the repo that also holds
the pipeline, so it can be corrected in the same commit that changes the code.
The homepage section points at the dashboard and gets out of the way.

## Games

`/games` follows the same rule as the tools: everything runs in the browser and
nothing is uploaded. Bests and preferences live in `localStorage`. A shared
leaderboard would mean storage, so it gets the same push back as above.

Pixel Football's rules live in `src/lib/games/football.ts` as pure functions
(`press`, `advance`) that take the random source as an argument, so
`football.test.ts` can play whole drives with scripted dice. The page owns the
animation frame and the keys. Its rules follow the 1977 LED football handheld
manual (9 yard screen, forward and across only, Status to set up each play,
kicks only on fourth down). Its name, case and sounds are its own: keep them
that way rather than copying any real product's.

The computer opponent is `src/lib/games/cpu.ts`: a pure `cpuMove` that picks
the computer's next button, tested in `cpu.test.ts`. It scores each move by
open field ahead and by whether a defender could tackle it there next, and it
can wait for the defence to drift and open a lane. Its skill follows the level:
Pro taps faster and always takes its best move; Rookie taps slower and now and
then slips. The page decides when it presses, so it plays at a human pace. Copy for the opening pop up, the result
banner and both modes lives in `src/content/games.ts` like everything else.

Color Echo is the four colour memory game. Its rules are `src/lib/games/memory.ts`
(`newGame`, `startInput`, `press`, `timeUp`, `tempo`), pure and tested in
`memory.test.ts` with a scripted random source. Games run to 8, 14, 20 or 31
rounds, or Endless, with 3 seconds per press (`PRESS_LIMIT_MS`). The page owns
the playback timers, the press clock and the lights. Each pad has a shape as well as a colour and a note, so colour is never
the only cue. Its notes go through the same beeper as Pixel Football, via
`beeper.notes`, and its bests per round count live in `localStorage`. Its notes (C, D, E, G) are
its own: keep them that way rather than copying any real handheld's tones.

Stopwatch is the timing game: stop the clock on 5, 10 or 30 seconds, with the
digits dark after 3. Its rules are `src/lib/games/stopwatch.ts`, pure and
tested in `stopwatch.test.ts`, in whole hundredths. The page owns the animation
frame and reacts on pointer down, since a tap's lift costs a tenth of a second.
The closest stop per target lives in `localStorage`.

### Good Knight

`/games/good-knight` is a 3D party brawler that lives in its own private repo
(`good-knight`) and its own Vercel project, at `good-knight.cameronspilker.com`.
`next.config.ts` passes the path through to it, so this repo holds only its card
(`goodKnight` in `src/content/games.ts`, a plain `<a>` because it is not a page
of this app). Change the game there; its `main` goes live here by itself.

It is the one game that talks to a server, and Cameron agreed to that. Only
someone who presses Play with friends, or opens an invite link, connects: the
phones then play over direct links (WebRTC), and a Supabase project of its own
(`good-knight`, no tables) introduces them and carries a slow backup for phones
that cannot link directly. Nothing is stored. The room code sits in the URL
fragment. Its README has the details.

## Covered

`/covered` is a spread betting game for friends, with play chips. It is not a
tool or a game in the sections above: it has accounts and shared balances, so
it stores data on purpose, like the gift list, and Cameron agreed to that.
Anyone can see the one page landing; everything else needs a Google sign in
and an invite.

The rules, all in `src/lib/covered` and tested in `covered.test.ts`:

- Point spreads only, even money. A win pays twice the stake, a loss pays
  nothing, a push (landing on the number) or a called off game returns it.
- A bet keeps the line it was placed at. If the line moved since the slip was
  opened, the bet is refused and the slip shows the new line.
- Betting on a game closes at kickoff, and a bet can be taken back until then.
- Everyone starts with the league's chips (1,000 by default). There is
  no rebuy: the person who started the league (or an admin) can add chips in
  its settings, always the same amount to every player. `leagues.added_chips`
  keeps the total per player, and someone who joins later starts with it too.
  Standings rank by profit on settled bets, so added chips lift no one. An
  old rebuy shows only in league settings and the report (`members.rebuys`),
  not in the standings.
- Other people's bets on a game stay hidden until it kicks off.

How it stays private and honest:

- Sign in is Google's OpenID Connect code flow with PKCE, done by hand in
  `server/auth.ts` (no passwords, no auth library). Someone new only gets an
  account if they arrive through a working invite link, or their email is in
  `COVERED_ADMINS`.
- Sessions are a random cookie; the database keeps only its SHA-256.
- Tables live in the `covered` schema, which Supabase's browser API does not
  expose, with row level security on and no policies. Every read goes through
  the server and checks league membership. Photos are only served to people
  who share a league.
- Lines, kickoffs and scores come from ESPN's public scoreboard
  (`src/lib/covered/espn.ts`), which is undocumented. It is read defensively,
  and `/covered/admin` can set a line or a final score by hand, which the feed
  then leaves alone. A manual change does not regrade bets that already
  settled.
- Every chip that moves is a row in `covered.ledger` (join, added, stake,
  take back, payout, a loss included at 0), written in the same transaction as
  the balance change by `server/ledger.ts`, with the balance after. A bet taken
  back is deleted from `covered.bets`, so its ledger row keeps what it was. A
  member's balance always equals the sum of their rows; `covered.ledger_check`
  lists anyone it does not, and should be empty. Lines and scores set by hand
  go to `covered.admin_log` with who did it and the game before and after.
  `covered_app` may only read and add to both tables, never change or delete.
- `/covered/admin/report` reads both for admins: totals by kind, results,
  each league and player, the latest 200 entries, changes by hand and the
  balance check, filtered by league, Eastern dates and entry kind in the query
  string (`src/lib/covered/report.ts`, pure and tested; queries in
  `server/report.ts`). `/covered/admin/report/ledger.csv` is the same ledger
  as a download, up to 50,000 rows, and answers 404 to anyone not an admin.
- There is no worker. Pages sync with ESPN at most once every five minutes
  per slate and settle any final games; a daily Vercel cron (`vercel.json`,
  09:17 UTC, which is 2:17 a.m. Mountain in winter) is the backstop. ESPN
  publishes no rate limit, so the feed is read sparingly: a page's quick sync
  of a daily slate reads only yesterday, today and days with games still not
  final, and the days ahead are read at most once an hour, by the cron, or by
  the admin Sync button. Keep new ESPN calls inside these syncs.

Setup: Covered has its own Supabase project (`covered`), kept apart from the
gift list's so neither can reach the other's tables. Run `db/covered.sql`
there (safe to run twice) after creating the `covered_app` role it names, and
set `COVERED_DATABASE_URL` to that project's transaction pooler as
`covered_app`. There is no fallback to `DATABASE_URL`. Also set `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `COVERED_ADMINS` (comma separated emails) and
`CRON_SECRET`. The Google client needs
`https://cameronspilker.com/covered/auth/callback` as a redirect URI. Without
these the landing page says sign in is not switched on.

The landing page (`src/app/covered/page.tsx`) shows the app with its own
components rather than describing it: a sample league with badges, one bet
from game card to slip to settled ticket, and the badges at full size. The
league and the bet are made up and labelled Example; their data lives in
`landing` in `src/content/covered.ts`. Only the next game on the board, when
there is one, is real.

A pasted Covered link shows Covered, not the portfolio, in iMessage, Android
Messages, WhatsApp, Slack and email alike: the layout sets Open Graph and
Twitter tags (absolute URLs from `metadataBase`), and `opengraph-image.tsx`
and `twitter-image.tsx` draw the same 1200 by 630 PNG, about 105 KB, well
under WhatsApp's limit (`ShareCard.tsx`: chip mark, the wordmark in cream with a 50 chip for its
O, one line, three highlights with chips for bullets, and a winning
ticket with Oregon and Ohio State logos read from `public/covered/logos`).
The preview says what Covered does, not that it is invite only. Every Covered link, invites included,
gets this one card: it says what Covered is, never whose league it is.
Cameron asked for that. Copy is in `share` in `src/content/covered.ts`.

It is built for a phone first. Every signed in page has the same bar along
the bottom (`AppNav.tsx`, drawn by `CoveredChrome`), at every width, with the
current page lit: Home, Games, Standings and My bets for everyone, and Admin
and Report after a rule for the people in `COVERED_ADMINS`. Nothing else
links to admin pages from the top bar, which holds only the mark and your
photo. Games and Standings open "your league": the one you opened last (the
`cv_league` cookie, a preference rather than stored data, checked against
membership), else the first you joined; the home dashboard shows the same
one. On a league's page the bar is drawn by `LeagueTabs` and switches its
three tabs in place; from the `lg` breakpoint up the tabs become games beside
a sidebar and the bar scrolls to each. The bet slip is a bottom sheet. Check
a change at 390 pixels wide before checking it on a desktop, and at 320 for
overflow.

A league's page opens with `LeagueBar`: which league this is, with a list of
your others under its name, a Rules button, its settings and its invite. Rules
opens a short sheet of bullets (`Rules.tsx`, copy in `rules` in
`src/content/covered.ts`), kickoff first; the settings page shows the same
list. Keep it to short lines, not paragraphs.

The first league page someone opens plays a five step tour over the real page
(`Tour.tsx`, copy in `tour` in `src/content/covered.ts`): your league, pick a
game, the slip, your progress, badges. The page dims, the parts that matter
stay lit in a gold ring, and numbered gold tags with dark ink say what to do.
It finds those parts by `data-tour` attributes (and `data-tour-game` on an
open game), so moving a part keeps it lit as long as the attribute moves too.
It drives the page with two window events, `TOUR_TAB` (LeagueTabs switches
tab) and `TOUR_SLIP` (Board opens the slip on the first open game, or closes
it). `layout` in `Tour.tsx` places the card where it covers the least, beside
the lit parts on a wide screen, and puts a tag only where it is fully clear
(on screen, off the card, rings and other tags). When no spot is clear, the
tag's number sits on its ring's corner and its words move into the card; when
the card still has to cover a lit part, it drops its paragraph for that step.
A step shows only once it has settled (scrolled, measured, sized): until then
the page is dim with nothing on it, and once shown its card stays put. With no
chips left the Bet button is gone, so step two lights the ticket instead, and
the tour opens the slip regardless of the balance.
Check a change at 390, 375 by 667 and 320 by 568. Finishing or skipping sets
`covered.users.toured_at` once, and it never shows again on its own; Profile
has Replay tour, which opens the league page with `?tour=1`.

`/covered/l/<code>/settings` shows every member the rules, the invite and the
players; the person who started the league (or an admin) can change its name
and add chips for everyone there (`AddChipsForm.tsx`, which asks once more
before it does). Starting chips and the slate stay as the
league began.

Betting closes at kickoff, and every open game says so louder as it nears
(`lockStage` in `src/lib/covered/kickoff.ts`, pure and tested). Far out the
pill reads "Closes in 3d 4h" quietly; inside 12 hours the ticket gets a gold
ring, the Bet button shows the time left and a strip says it locks at kickoff;
in the last hour all of that turns red, with a last call strip and a clock
that blinks on and off (never a fade, and still for reduced motion). After
kickoff, until the feed says live, the ticket is stamped Locked and the Bet
button becomes a dashed slot. The slip carries one line that follows the same
steps. The board and home cards tick on their own (`useClock`), so a card
locks without waiting for a refresh. The pieces are in `Closes.tsx` and the
`.cv-closes`, `.cv-lock`, `.cv-lockstrip` rules in `covered.css`.

Icons are drawn in SVG (`Icons.tsx`, plus the bottom bar's in `AppNav.tsx`),
never emoji or symbol characters like arrows and ticks, so they look the same on
every phone. A new one goes in `Icons.tsx` on its 16 pixel grid.

Anything you press looks like a button, not text: each open game has one gold
Bet button (`.cv-bet`), which opens the slip with no team picked so the team is
chosen there; close is a round ✕ (`.cv-icon-btn`), and take back,
undo and clear are bordered pills. The slip fits a phone without scrolling: its
middle can scroll on the smallest screens, but the Lock it button sits in a
footer that never does. Text wraps rather than being cut off with an ellipsis,
except where a line has an abbreviation to fall back on.

The wordmark's O is a red 50 chip (`ChipO` in `Chips.tsx`, sized in em so it
follows the type), in the top bar and on the share card alike.

The look is a card table: green felt, cream ticket stubs (`.cv-panel`), Archivo
set wide for numbers and IBM Plex Mono for labels, all in `covered.css`. A
ticket redefines the colour variables for its paper, so components read
`var(--cv-win)` and the like and get the right ink on either surface. Green is
up and red is down everywhere, always next to a sign or a word. Shapes are flat with hard
edges: no gradients, fades or blur.

Chips are drawn in SVG (`Chips.tsx`) and come in real values, one colour each:
250, 100, 50 and 25 (the slip's buttons), with 5s and 1s for change, scaled up
in bigger leagues. A stack is exactly the chips that make the amount
(`chipStack` in `src/lib/covered/visual.ts`, tested to add up), and in the slip
it is exactly the chips that were tapped (`tappedStack`). A column past eight
chips is drawn at eight with its count beside it.

The home screen is the dashboard for your league (as above, the one you
opened last): stack and trend, games
you have not picked (each Bet links to `/covered/l/<code>?bet=<game>`, which
opens the slip; an added `&side=home|away` picks the team too), bets riding, standings and the latest finals. League
numbers come from `server/view.ts` so home and the league page agree. Both pages
refresh themselves (`LiveRefresh`, every 90 seconds, 30 while a game is live,
and on returning to the tab), and each refresh syncs and settles, so a final
lands without a reload.

Badges are chips too (`Badges.tsx`), and nothing about them is stored: they
come from settled bets each time a page loads (`src/lib/covered/badges.ts`,
pure and tested). A flame chip marks covers in a row in a league, counted by
game so ten bets on one game count once; a push or refund leaves it alone and
a miss ends it. There are three, all one red that gets brighter, bigger and
hotter: Warm at 3, Hot at 5, On fire at 10. The crown chip is the chip leader,
the one player alone in first and up on the season (a tie at the top means
nobody), and gold is kept for it alone. A badge sits on the corner of a
player's picture (the crown wins the corner, and the leader's picture gets a
turning gold ring), a streak shows as a pill after the name in the standings
(whose rows are two lines that wrap, so no name or number is ever cut), and a player's
page shows theirs big. Badges are the one place that moves for show: flame
tongues flicker, a light band sweeps, the crown flips and sparkles. Those are
still flat, hard-edged shapes rather than glows, live in `covered.css` under
`.cv-b-*`, and stop when the phone asks for less motion.

Place chips (`PlaceChip` in `Badges.tsx`) show where someone stands: gold,
silver and bronze for the top three, one greyed out chip for every place
after that, so there are four in all. The place is a big number on a solid
cream centre, with a small ST, ND or RD under it on the top three only, so
none reads as a bet chip. They share the badges' build but hold still, and their
gold is a duller metal than the crown's. The podium and the catch up use
them; `small` drops the suffix for sizes under about 30 pixels.

Once a game kicks off, its picks come out (`Reveal.tsx`): a bar split by chips
in the two teams' colours, each side's chips, then one row per pick with the
person, their side and line, and the stake (or, once settled, what it made).
Your own row comes first; past six rows the rest sit behind Show all. Anyone
alone against two or more gets a quiet line under it. The board
shows it on each kicked off ticket, and the home screen has a Picks are in
section with the games under way. The grouping is `reveal` in
`src/lib/covered/recap.ts`, pure and tested in `recap.test.ts`.

Coming back to the home or a league page after bets settled opens a catch up
sheet (`CatchUp.tsx`): your net since your last visit, your place as a place chip
(`PlaceChip`, above) with an arrow
and the number of spots you moved, each of your results with its final, and
the league's best night and any miss by a point or less. Keep it to numbers
and marks: Cameron asked for few words here. `catchUp` in `recap.ts` works it out from settled bets, so
none of it is stored; the one thing stored is `covered.members.seen_at`, which
`markSeen` in `server/store.ts` moves to now on each page load and which the
catch up counts from. A refresh or a game ending while the page is open never
pops it up, it waits while the tour plays, and the tab remembers one it closed
so going back does not open it again. If `seen_at` is missing (the SQL not run
yet), there is simply no catch up.

A game before kickoff shows a gauge between its two teams (`Matchup.tsx`, on the
board and the home cards): a half circle split in their colours at each side's
chance to win, with the favourite's chance as the big number. The chance is an
estimate from the spread, a normal model of the final margin with a spread per
sport (`src/lib/covered/chance.ts`, pure and tested), and the page says so under
the games. Either team keeps a sliver of the arc, so a long shot still shows.
Under each team, its line in words ("Wins by 7 or more", "Wins, or loses by 6 or fewer"), so nobody
has to work out what a minus or a plus asks for. The words come from `needs` in `lines.ts`, pure and
tested, and `Need.tsx` sets the margin ("7 or more") in bold on one line. The slip says the same: each team button carries its need, and once a
team is picked a dark box reads "You win if ..." above the win and lose strip,
with the push case under it when the line is a whole number. The Rules sheet
has a line each for a minus and a plus.

`/covered/bets` is My bets: every bet a player has made in every league,
with lifetime stats (net, record, win rate, return, best and worst) and
filters for league, sport, favourite or underdog, and result. Filters live in
the query string. Its default view is a log, one row per pick, tinted green for
a win and red for a loss, with a running total; Tickets shows the stubs instead. The maths is `src/lib/covered/stats.ts`, pure and tested;
each slate names its sport (`SPORTS` in `slates.ts`), so a new sport is one
line there.

Team logos are served from this site, at `public/covered/logos/<espn id>.png`,
copied from the Full Data Stack Lab's mirror by
`node scripts/import-covered-logos.mjs <lab checkout>`, which also writes
`src/lib/covered/logos.ts`. ESPN gives a school one id in every sport, so the
script matches both its football and its basketball team lists, and one file
serves a school in both. A team without a file falls back to ESPN's logo URL,
then to its abbreviation. NFL team ids clash with college ones (NFL 2 is
Buffalo, college 2 is Auburn), so the 32 NFL logos live in their own folder,
`public/covered/logos/nfl/<espn id>.png`, written once by
`NODE_USE_ENV_PROXY=1 node scripts/import-nfl-logos.mjs` along with
`src/lib/covered/logos-nfl.ts`. Each slate names its set (`logos: "college"` or
`"nfl"`); the feed reader picks the logo once from that set and `TeamLogo` never
looks an id up again. Run the NFL script again only when a team changes its
logo. Logos are a must on every game, so a new slate starts by
checking its teams have files.

A new season or sport is a new slate in `src/lib/covered/slates.ts`, not a
reset of an old one, and a league plays exactly one slate. There are two kinds.
A short slate (a playoff) names one `feed` for every game and shows them all. A
long one (a regular season) names a `daily` feed, and a sync reads only
yesterday to a few days ahead plus the days of any game still not final
(`syncDays`), so a season of college basketball costs a handful of calls a
minute, not thousands; its board shows the days in its `window` (`onBoard`),
and bets on older games still find them. `linesOnly` keeps out games no book
priced, which is most of a basketball night. The slates now are the 2026
College Football Playoff, the NFL 2026 regular season and playoffs, men's
college basketball 2026-27 (conference tournaments included) and the 2027 NCAA
Tournament. A league can be made for a slate until its last day.

## Transmog

`/transmog` is an outfit planner for WoW Forever (Blizzard's Classic Plus: the
Classic game on the modern client), and only Forever. Look up a character by
region (Americas or Europe), first name and surname (Forever has no realms,
and there is no sign in), or start from a class, race, body and level, then
pick a look for each visible slot. The classes, races, level cap (60), armor
by level (mail to plate and leather to mail at 40) and the ranged slot are
Classic's, in `src/lib/transmog/data.ts`; `kindsFor` decides what a class can
put in a slot (plate helms, daggers, shields) and which kinds the browser starts
on (the best armor the class wears at its level), and a slot a class cannot
fill is greyed out.

The page is the game's character pane, on one phone screen without scrolling
(`Doll.tsx`): armor down the left and right of the character in the game's
order (`PAPER_DOLL`), weapons under it. The middle is the outfit in 3D
(`Preview.tsx`, below); if that fails, Blizzard's picture of a looked up
character, else an outline. Tapping a slot opens the browser (`Browser.tsx`), full screen on a phone and
beside the character from the `lg` breakpoint, and tapping a look puts it on
at once. Big Previous and Next buttons (and the arrow keys) walk the filtered
list on the character (`stepLook` in `browse.ts`), and the display ids for the
next ten looks are asked for ahead. When the worn piece belongs to an armor
set, or looks like one that does, a strip along the browser's foot offers the
rest of the set (`goesWith` in `sets.ts`); it is at the foot so that coming
and going never moves the list. Now and New, on the 3D view, compare the
outfit with what the looked up character wears. Looks are items grouped by Blizzard's appearance id, so items drawn
alike are one row (recolours are separate looks). Filters start at the class's
best armor and up to two levels past the character (`browse.ts`, pure and
tested). Every filter (type, level, quality, order, name, favourites and
hidden) lives in one sheet behind a Filters button, which shows how many are
changed; beside it a line says what is on. The sheet rises from the bottom
on a phone and hangs from the top of the browser's column on a wide screen,
changes show behind it at once, and its button reads "Show 14 looks". The count says how many looks
the filters show out of all there are, with a button for the ones above the
level cap, so a short list never reads as everything. A look is worn from its
easiest item (`byEase`: plainest quality, then lowest level, then item level),
and opening a look lists every item that has it, easiest first, each with
where it comes from (a boss, the auction house when it binds on equip, else
Wowhead) and a Wowhead link. Those sources are the punch list's item lookup,
asked for only when a look is opened, for its first eight items, and kept in
the store, so scrolling the list never reaches Blizzard. On a phone the 3D
view above the list shrinks to its top half once the list is scrolled (two
thresholds, so it cannot flicker) and grows back at the top; the model keeps
its size and the box crops it, so it never has to redraw. Hidden and favourite looks live in `localStorage`, and so
does the last character looked up (`transmog.character.v1`: region and name
and race only). With no outfit in the address, the planner opens straight on
them (Pick someone else stops it), and the race lets the 3D model start loading
during the lookup. The form is still filled in, with a Forget button. The Sets
tab tries on Classic's armor sets whole (`sets.ts`, pure and tested, kept to
the sets the class may wear). The punch list and saved outfits are tabs.

The look is the game's: near black, panels edged in dull gold, gold headings
in Marcellus, item names in their quality colours, class names in class
colours, red buttons with gold lettering, all in `src/app/transmog/transmog.css`
under `.tmog`, drawn with CSS only (none of Blizzard's art or fonts).

Every Blizzard call reads the `-forever-` namespaces (`static-forever-us` and
so on), so items, bosses and characters are only ever Forever's. The one
exception is an item's look for the 3D view: Forever's game data is missing
some Classic items a character can still wear (Vanquisher's Sword, 10823), so
`modelsFor` asks retail's (`static-us`) for those. Each game numbers
appearances its own way, but retail's display ids are the ones Wowhead's
Forever models use. Classic's (`static-classic-us`) has such items without
an appearance that answers, so it is no help. Blizzard has
not documented them; the paths follow the community `@blizzard-api/wow-forever`
client. Characters are `name-surname` (`characterSlug` in `query.ts`).

It is not a tool, because Blizzard's API cannot be called from a page: every
call needs a token made with a client secret, and Battle.net offers no public
client flow. So it has one server piece, `src/lib/transmog/server/api.ts`,
behind five GET routes under `/transmog/api` (character, catalog, sets, item,
models),
`/transmog/image` and `/transmog/icon`. Cameron agreed to that. It holds the key.
The routes only pass Blizzard values that passed the checks in `query.ts`, so they
are never a general proxy. Keep it that way.

There are no accounts, on purpose. The page's address is the outfit: it keeps
the URL fragment in step (`shareFragment` in `outfits.ts`: class, race, body,
level, one item id per slot, ticks and name), so a bookmark or a texted link is
a complete save that works on any device. Outfits can also be saved to the
browser's `localStorage`, which a phone can clear. Save as image draws the
outfit's icons and punch list as a PNG at `/transmog/image?o=<fragment>`
(`next/og`), for the phone's photos; it is drawn from the link each time, so
nothing is kept. Wowhead's 3D view cannot go in the picture, so the picture
ends with the outfit's link printed in full (no QR code: people make it on the
phone that would have to scan it), and the share sheet sends the link with
the picture. The link opens the planner, where the 3D view is one tap away.
The link never expires, and the page says so.

A pasted `/transmog` link shows its own card, not the portfolio's:
`opengraph-image.tsx` and `twitter-image.tsx` draw the same 1200 by 630 PNG
(`src/components/transmog/ShareCard.tsx`): the name, a line and three
highlights, and the character pane with an example outfit in quality colours
around the stand-in figure. It is flat shapes in the page's colours and
Marcellus, none of Blizzard's art, so it needs no key. Copy is `share` in
`src/content/transmog.ts`.

Blizzard allows 100 requests a second and 36,000 an hour per client, so the
planner keeps a copy of Forever's game data in Postgres and asks Blizzard once
per thing, not once per visitor. Cameron asked for that. `server/store.ts`
reads through `transmog.data` (an item's details, an item's icon URL, a page
of search results) and `transmog.icons` (icon images, byte for byte). Visitors asking for the same row at once share one trip
(`remember` holds it in flight), an item Blizzard has no icon for is stored
as an empty string so it is not asked again, and a 429 waits a second and
tries once more. A copy
is asked for again after an age per kind (`keep.ts`, pure and tested: items 30
days, icon URLs 90, searches 7, images never), and an old copy is served if
Blizzard does not answer. Nothing about a person is stored: characters are
only cached by Next's fetch cache for five minutes. The store is optional:
without the database, or if it fails, every read misses and the planner asks
Blizzard as before. Writes run after the response (`after`).

A slot's browser loads a whole kind at once (every plate helm is about 60
items), one search of up to 1000 (`catalogParams`), and filters it in the page.
The request names only region, slot and kind (`kindFor`), never class or level,
so everyone shares one cached answer. After an hour the CDN still sends the old
list or sets at once and refreshes behind it, for up to a week (`STALE`).
Sets are gathered once a week into one stored answer: the set index, each set,
and its pieces in searches of 100 ids.

What does reach Blizzard is batched: a page of search results gets its icons
from one media search (`iconsFor`), not one call per item. Icons load through
`/transmog/icon?u=<Blizzard icon URL>`, from the store, and the CDN keeps them
for a year: Blizzard's media guide asks sites to serve copies of icons rather
than link to its servers. It only fetches URLs on Blizzard's icon host
(`isIconUrl`). The saved image embeds the stored icons too.

The 3D view runs Wowhead's model viewer in the page with Wowhead's WoW Forever
data (the `modelviewer/classicplus/` folder, which has Forever's new items and
its modern character models; `modelviewer/classic/` is Classic Era and lacks
them), on the male model of the character's race, whatever the character's
body (Cameron asked for male only). Wowhead's file host does not let other
sites' pages read its files, so `/transmog/model/[...path]` passes them
through, only under `modelviewer/classicplus/` (`modelPath` in `model.ts`, pure
and tested), and the CDN keeps them. The files are Wowhead's, and its viewer is for
personal or small projects: Cameron chose that knowingly, for a personal
project. Keep the pass through that narrow.

The viewer script is `VIEWER_BUILD` in `model.ts`. If models stop loading
after a Wowhead update, read the build path off Wowhead's Forever item pages
(the viewer.min.js "View in 3D" loads) and change it. `/transmog/api/models` gives each item's display id and inventory type
(`modelsFor`, kept with the items); `viewerSlot` places a piece. `viewer.ts`
loads jQuery, the small `WH` global and the script once. A change of piece
swaps that slot on the model drawn rather than starting again. A character
model is about 14 MB, already compressed, so there is one 3D view for the whole
page: `Planner` draws it into one element through a portal, and `Stage`
(`Preview.tsx`) moves that element to wherever it shows. Never mount a second
`Preview`: it would download the character again. The view resizes through the
viewer's own `renderer.onResize`, says it is ready only once the model has
loaded, and shows the still picture until then.

"Open on Wowhead" builds a dressing room link (`dressingRoomUrl` in
`wowhead.ts`) on Wowhead's main site, which has no Forever section but has the
Classic items, on the character's own body. Wowhead does not document that
format; it follows the one the Narcissus add-on writes, so if Wowhead changes
it the link breaks first. The ranged slot is not in it. Wowhead's pages cannot
sit inside this one (`X-Frame-Options: DENY`).

The punch list says where each piece comes from: a boss from the journal API
first, else "check the auction house" when the item binds on equip, else a link
to Wowhead's sources. Forever's auction houses belong to rulesets; live prices
would need a stored hourly snapshot, so they are not here.

Setup: `BLIZZARD_CLIENT_ID` and `BLIZZARD_CLIENT_SECRET` from a client made at
develop.battle.net (no redirect URI needed). Without them the page says it is
not switched on. The store is a free Neon database of its own, added in
Vercel (Storage, Neon, custom prefix `TRANSMOG`), so it is apart from the
Supabase projects; the code reads `TRANSMOG_DATABASE_URL` (or
`TRANSMOG_POSTGRES_URL`). It creates its own tables on first use, with the
statements in `db/transmog.sql`; keep the two in step.

## Enchant Finder

`/enchant-finder` is one static file, `public/enchant-finder.html`, with its
CSS, data and script inside it, so the site's layout and global CSS never reach
it. A rewrite in `next.config.ts` gives it the clean address. Its copy lives in
the file too, not in `src/content/`; only its project card does. Its colours
follow the transmog planner's (`transmog.css`), copied by hand, so change them
in both. The address fragment is the view (`#chest`, `#stat-stamina`), and the
source filter, faction, region and realm type, and the formulas ticked off with I have this
(`ench-own`, a list of `slot|name`) live in `localStorage`. The card a pasted link shows
is `public/enchant-finder-share.png`, drawn by
`node scripts/make-enchant-share.mjs`. A vendor or mob's name links to its own
Wowhead Forever page (`NPC` in the file, name to id), never to a general list;
a test fails if a named source has no id.
Where a formula comes from is read off its own Wowhead **Forever** item page
(`/forever/item=<id>`), never a Classic page or guide: Forever moved several
(Qia sells Major Stamina in Classic but not here). A link that opens the right
vendor does not prove the vendor sells the formula.

Auction prices are the day's lowest buyout on one auction house: the picked
region and realm type (US PvP to start) and the Alliance/Horde switch. Which
house is which realm type is Umbral Market's matching, which it marks
unconfirmed, and the page says so. The page asks
`/enchant-finder/prices/<region>/<realm type>/<faction>`, which asks Umbral Market's free API for
that house's daily history and keeps only the formulas
(`src/lib/enchants/prices.ts`, pure and tested; `FORMULAS` maps each enchant
to its item id). Nothing is stored: the CDN holds the answer for a day, and
the week ago price comes from the same history. Umbral's terms: a visible
"Data by Umbral Market" link wherever its prices show (the footer line), item
links to its item pages, and sparing calls. If it does not answer, the page
uses the prices typed into it, and the footer then says where those came from.

## Before pushing

```bash
npm run check:prose
npm run lint
npm run typecheck
npm run build
```
