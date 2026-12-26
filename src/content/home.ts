/**
 * Copy for the homepage, outside the projects themselves.
 *
 * The voice is relaxed on purpose: this is a portfolio of things I made, not a
 * pitch. Say what a thing is and let people click on it. No superlatives, no
 * claims the projects cannot back up.
 */

export const nav = {
  sections: [
    { id: "projects", label: "Projects" },
    { id: "tools", label: "Tools" },
    { id: "games", label: "Games" },
    { id: "work", label: "Experience" },
    { id: "about", label: "About" },
  ],
  contact: "Contact",
  menu: "Menu",
  close: "Close",
};

export const hero = {
  chip: "Senior analytics engineer · Utah",
  hello: "Hi, I'm Cameron.",
  line: "Data, AI, and side projects.",
  lede: "At Typeform I model the data that people and AI agents rely on. Outside work I build products, tools and games, including Cardtacular with my brother.",
  primary: "See my projects",
  secondary: "Get in touch",
};

export const projectsIntro = {
  label: "Projects",
  title: "Products I've built",
  lede: "Each one is live, from a greeting card app to a dbt package.",
  featured: "Latest",
};

export const toolsIntro = {
  all: "All tools",
};

export const workIntro = {
  label: "Experience",
  title: "Where I've worked",
  lede: "Analytics engineering at Typeform, Apollo.io and Gopuff, with data engineering and analytics before that.",
  linkedin: "Full history on LinkedIn",
  earlier: "Before that",
  more: "Show details",
  less: "Hide details",
};

export const about = {
  label: "About",
  title: "About me",
  paragraphs: [
    "The way I see my job, it's building sources of truth: well modeled data with clear definitions, so a dashboard, a person with a question, and an AI agent all get the same answer.",
    "AI is a big part of how I work. I use it to build faster, and more of what I build is for it now, like the semantic layer and the evals behind conversational analytics at Typeform.",
    "Side projects are where I try ideas before work needs them: a dbt package, a college basketball model that runs in public, and a few apps for friends and family. I studied information systems at BYU and later went back to teach a spreadsheets class there.",
  ],
  factsTitle: "At a glance",
  facts: [
    { k: "Based in", v: "Utah" },
    { k: "Started out in", v: "Audit analytics, at BYU" },
    { k: "Studied", v: "Information Systems, BYU (BS + MS)" },
    { k: "Taught", v: "IS 515, Advanced Spreadsheets, at BYU" },
    { k: "Side projects", v: "All live, one with my brother" },
    { k: "Usually using", v: "dbt · Snowflake · Omni · Claude Code · Python" },
  ],
};

export const contact = {
  label: "Contact",
  title: "Get in touch",
  lede: "Open to conversations about analytics engineering, AI, or any of the work on this page.",
  footer: "Built with Next.js, hosted on Vercel.",
};
