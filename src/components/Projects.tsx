import fs from "node:fs";
import path from "node:path";
import { projectsIntro } from "@/content/home";
import { projects, type Project } from "@/content/projects";
import { Lab } from "./Lab";
import { Section } from "./Section";

const SHOT_DIR = path.join(process.cwd(), "public", "shots");
const EXTENSIONS = [".webp", ".png", ".jpg"];
const LAB = "full-data-stack-lab";

/**
 * Resolve a capture for each project at build time, so a project without a
 * screenshot shows its card without one instead of a broken image. Run
 * `npm run shots` to populate `public/shots/`.
 */
function findShot(slug: string): string | undefined {
  for (const ext of EXTENSIONS) {
    if (fs.existsSync(path.join(SHOT_DIR, slug + ext))) return `/shots/${slug}${ext}`;
  }
  return undefined;
}

/**
 * The first project gets the big card. The rest go two to a row. With
 * an odd number, the last one gets a wide card so no row has a gap. The lab sits
 * underneath in a card of its own, with its numbers and live countdown. Every
 * card is a label, a one line headline and a button; the detail lives on the
 * product's own site.
 */
export function Projects() {
  const [featured, ...rest] = projects.filter((project) => project.slug !== LAB);
  const lab = projects.find((project) => project.slug === LAB);
  const pairs = rest.slice(0, rest.length - (rest.length % 2));
  const wide = rest.slice(pairs.length);

  return (
    <Section id="projects" label={projectsIntro.label} title={projectsIntro.title} lede={projectsIntro.lede}>
      <FeaturedCard project={featured} image={findShot(featured.slug)} />

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {pairs.map((project) => (
          <ProjectCard key={project.slug} project={project} image={findShot(project.slug)} />
        ))}
      </div>

      {wide.map((project) => (
        <div key={project.slug} className="mt-5">
          <FeaturedCard project={project} image={findShot(project.slug)} />
        </div>
      ))}

      {lab && (
        <div className="mt-5">
          <Lab project={lab} image={findShot(lab.slug)} />
        </div>
      )}
    </Section>
  );
}

/** Projects on other sites open in a new tab; the ones on this site do not. */
function external(href: string) {
  return /^https?:/.test(href) ? { target: "_blank", rel: "noreferrer" } : {};
}

function Shot({ project, image }: { project: Project; image?: string }) {
  if (!image) return null;
  return (
    <a
      href={project.cta.href}
      {...external(project.cta.href)}
      tabIndex={-1}
      aria-hidden="true"
      className="block overflow-hidden rounded-2xl border border-line/70 bg-surface"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a static capture in public/ */}
      <img
        src={image}
        alt=""
        loading="lazy"
        className="aspect-[16/10] w-full object-cover object-top transition-transform duration-500 hover:scale-[1.02]"
      />
    </a>
  );
}

function Cta({ project }: { project: Project }) {
  return (
    <a
      href={project.cta.href}
      {...external(project.cta.href)}
      className="inline-block rounded-full bg-bright px-5 py-2.5 text-sm font-semibold text-ink transition-opacity hover:opacity-90"
    >
      {project.cta.label} <span aria-hidden="true">→</span>
    </a>
  );
}

function FeaturedCard({ project, image }: { project: Project; image?: string }) {
  return (
    <article className="glass grid items-center gap-6 rounded-[28px] p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-10 lg:p-8">
      <div className="order-2 px-2 pb-2 lg:order-1 lg:px-0 lg:pb-0">
        <span className="inline-block rounded-full border border-line bg-surface/60 px-3 py-1 text-xs font-semibold text-accent">
          {project.kicker}
        </span>
        <h3 className="mt-4 text-3xl font-extrabold tracking-tight text-bright sm:text-4xl">{project.name}</h3>
        <p className="mt-3 text-lg leading-relaxed text-bright/90 sm:text-xl">{project.summary}</p>
        <div className="mt-6">
          <Cta project={project} />
        </div>
      </div>
      <div className="order-1 lg:order-2">
        <Shot project={project} image={image} />
      </div>
    </article>
  );
}

function ProjectCard({ project, image }: { project: Project; image?: string }) {
  return (
    <article className="glass flex flex-col rounded-[28px] p-4 sm:p-5">
      <Shot project={project} image={image} />
      <div className="flex flex-1 flex-col px-2 pt-5 pb-2">
        <p className="text-xs font-semibold text-accent">{project.kicker}</p>
        <h3 className="mt-1.5 text-2xl font-bold tracking-tight text-bright">{project.name}</h3>
        <p className="mt-2 text-base leading-relaxed text-bright/90">{project.summary}</p>
        <div className="mt-auto pt-5">
          <Cta project={project} />
        </div>
      </div>
    </article>
  );
}
