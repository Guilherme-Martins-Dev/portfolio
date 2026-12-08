import { events, experience, profile, projects, technologies } from "@/content";
import { splitFeaturedProjects, technologyNames } from "@/lib/home-sections";
import type { Experience, PortfolioEvent, Profile, Project, Technology } from "@/lib/schemas";
import { computeStats, focusAreas, toIndicators } from "@/lib/stats";
import en from "@/messages/en.json";
import pt from "@/messages/pt.json";

/**
 * O que cada tela mostra em cada capítulo, só em texto (sem Three.js, testável). Tudo vem de
 * `src/content/` e das mensagens do site; o que as telas mostram também está no HTML.
 */
export type ScreenLocale = "pt" | "en";
export type ScreenText = { title: string; lines: string[] };
export type Screens = { notebook: ScreenText; monitor: ScreenText; techIds: string[] };

export type ContentSource = {
  profile: Profile;
  projects: Project[];
  technologies: Technology[];
  events: PortfolioEvent[];
  experience: Experience[];
};

const messages = { pt, en };

/** Projetos na ordem em que a Home os mostra. */
export function screenProjects(source: ContentSource) {
  const { completed, inProgress } = splitFeaturedProjects(source.projects);
  return [...completed, ...inProgress];
}

/** Projeto em foco: percorre a lista enquanto o scroll vai de meio capítulo antes a meio depois. */
export function projectIndexAt(value: number, chapterIndex: number, count: number) {
  if (count === 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor((value - (chapterIndex - 0.5)) * count)));
}

export function screenContent(source: ContentSource, chapterId: string, locale: ScreenLocale, projectIndex = 0, now = new Date()): Screens {
  const m = messages[locale];
  const stats = toIndicators(computeStats(source, now));
  const techNames = source.technologies.map((tech) => tech.name);
  const code: ScreenText = { title: source.profile.name, lines: techNames };
  const numbers: ScreenText = {
    title: m.About.stats,
    lines: stats.map(({ key, value }) => `${value}  ${m.Stats[key as keyof typeof m.Stats]}`),
  };
  const hero: Screens = { notebook: code, monitor: numbers, techIds: [] };

  if (chapterId === "about") {
    const areas = focusAreas(source, source.technologies);
    if (areas.length === 0) return hero;
    return { ...hero, notebook: { title: m.About.focusAreas, lines: areas.map((area) => m.Areas[area]) } };
  }

  if (chapterId === "experience") {
    if (source.experience.length === 0) return hero;
    return {
      ...hero,
      monitor: { title: m.Sections.experience, lines: source.experience.map((item) => `${item.role[locale]} · ${item.organization}`) },
    };
  }

  if (chapterId === "projects") {
    const list = screenProjects(source);
    if (list.length === 0) return hero;
    const project = list[Math.min(list.length - 1, Math.max(0, projectIndex))];
    const used = technologyNames(project.technologies, source.technologies);
    return {
      ...hero,
      monitor: { title: project.title, lines: [m.ProjectStatus[project.status], ...(used.length ? [used.join(" · ")] : [])] },
      techIds: project.technologies,
    };
  }

  if (chapterId === "events") {
    if (source.events.length === 0) return hero;
    return { ...hero, monitor: { title: m.Sections.events, lines: source.events.map((event) => event.name) } };
  }

  if (chapterId === "contact") return { ...hero, monitor: { title: m.Sections.contact, lines: [m.Contact.lead] } };

  return hero;
}

const published: ContentSource = { profile, projects, technologies, events, experience };

export const screenFor = (chapterId: string, locale: ScreenLocale, projectIndex = 0) =>
  screenContent(published, chapterId, locale, projectIndex);

export const projectCount = screenProjects(published).length;
