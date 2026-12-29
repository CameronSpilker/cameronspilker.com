export type ProjectState = "live" | "repo";

/**
 * The button on a project card.
 *
 * Never "Visit site". A visitor decides whether to click on what they get for
 * clicking, so `label` names the thing they walk away with.
 */
export type Cta = {
  label: string;
  href: string;
};

/**
 * A project card is deliberately short: a small label, a one sentence
 * headline, and a button. The product's own site carries the detail.
 */
export type Project = {
  slug: string;
  name: string;
  state: ProjectState;
  /** A short line above the name: who it is for, or who it was made with. */
  kicker: string;
  /** What it is, in a sentence. This is the card's headline. */
  summary: string;
  href?: string;
  repo?: string;
  cta: Cta;
};

/**
 * Display order. Cardtacular leads and gets the big card. Covered, the
 * transmog planner and the enchant finder live on this site, so their buttons stay in the same tab. dbt-eta sits next
 * to the lab, since both are dbt projects. The lab is last because it has a card of its own, with its numbers and countdown, under the
 * rest.
 *
 * Every claim here is one the product's own repo or site backs up. Plainstocks
 * says "simulated" up front, because a portfolio newsletter that leaves the
 * reader guessing whether the money is real has misled them.
 */
export const projects: Project[] = [
  {
    slug: "cardtacular",
    name: "Cardtacular",
    state: "live",
    kicker: "Made with my brother Ethan",
    summary: "Digital greeting cards you make in the browser and send with a link.",
    href: "https://cardtacular.com",
    cta: { label: "Make a card", href: "https://cardtacular.com" },
  },
  {
    slug: "plainstocks",
    name: "Plainstocks",
    state: "live",
    kicker: "A weekly newsletter",
    summary:
      "A few AI agents run a simulated portfolio and try to beat the S&P 500, then write up what they changed each week.",
    href: "https://plainstocks.com",
    // The issues go out by email and are not posted on the site, so a button
    // promising this week's issue promises something the link cannot deliver.
    cta: { label: "Get the newsletter", href: "https://plainstocks.com" },
  },
  {
    slug: "hoapulse",
    name: "HOApulse",
    state: "live",
    kicker: "For HOA boards",
    summary: "Upload your HOA's financial statements and see whether the books look healthy.",
    href: "https://hoapulse.net",
    cta: { label: "Check your HOA's books", href: "https://hoapulse.net" },
  },
  {
    slug: "covered",
    name: "Covered",
    state: "live",
    kicker: "For friends, with play chips",
    summary: "Bet the spread against your friends with play chips. Most chips at the end of the season wins.",
    href: "/covered",
    // Leagues are invite only, so the button leads to the page that shows how it plays.
    cta: { label: "See how Covered plays", href: "/covered" },
  },
  {
    slug: "transmog",
    name: "Transmog Planner",
    state: "live",
    kicker: "For WoW Forever players",
    summary: "Look up your character, try on outfits in 3D, and get a list of where each piece comes from.",
    href: "/transmog",
    cta: { label: "Plan an outfit", href: "/transmog" },
  },
  {
    slug: "enchant-finder",
    name: "Enchant Finder",
    state: "live",
    kicker: "For WoW Forever enchanters",
    summary: "Pick a gear slot, see the best enchant for each stat, and find out where its formula comes from.",
    href: "/enchant-finder",
    cta: { label: "Find an enchant", href: "/enchant-finder" },
  },
  {
    slug: "dbt-eta",
    name: "dbt-eta",
    state: "live",
    kicker: "For people who run dbt",
    summary:
      "See how long your dbt run has left, right in the terminal, and which models to speed up when it ends.",
    href: "https://pypi.org/project/dbt-eta/",
    repo: "https://github.com/CameronSpilker/dbt-eta",
    // The repo rather than PyPI: its first screen is a recording of a run, then how to install it.
    cta: { label: "Watch it run", href: "https://github.com/CameronSpilker/dbt-eta" },
  },
  {
    slug: "full-data-stack-lab",
    name: "Full Data Stack Lab",
    state: "live",
    kicker: "College basketball, from raw data to dashboard",
    summary: "A college basketball model that rates every Division I men's team and simulates the tournament 20,000 times.",
    href: "https://lab.cameronspilker.com",
    repo: "https://github.com/CameronSpilker/full-data-stack-lab",
    cta: { label: "Open the lab", href: "https://lab.cameronspilker.com" },
  },
];
