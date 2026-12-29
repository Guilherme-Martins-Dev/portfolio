import { events, experience, profile, projects, studies, technologies } from "@/content";
import { getContactConfig } from "@/features/contact/config";

import { buildTimeline, contactLinks, hasDirectContact, heroContact, splitFeaturedProjects, technologyNames } from "./home-sections";
import { computeStats, focusAreas, toIndicators } from "./stats";
import { visiblePages, visibleSections, type SitePage } from "./visibility";

/**
 * Dados da Home calculados a partir de src/content (D05). "use cache" deixa `new Date()`
 * dentro do cálculo (anos de experiência), que o `cacheComponents` não aceita no prerender.
 */
export async function getHomeIndicators() {
  "use cache";
  return toIndicators(computeStats({ projects, events, experience }));
}

export function getFocusAreas() {
  return focusAreas({ projects, experience, profile }, technologies);
}

export function getHomeProjects() {
  return splitFeaturedProjects(projects);
}

export function getProjectTechnologies(ids: string[]) {
  return technologyNames(ids, technologies);
}

export function getTimeline() {
  return buildTimeline({ experience, events });
}

export function getContactLinks() {
  return contactLinks(profile);
}

/** Há e-mail, LinkedIn ou formulário ligado? */
export function siteHasDirectContact() {
  return hasDirectContact(profile, !!getContactConfig());
}

export function getHeroContact() {
  return heroContact(profile, !!getContactConfig());
}

const visibility = () => ({
  experience,
  events,
  studies,
  hasContact: getContactLinks().length > 0 || !!getContactConfig(),
});

export function getVisibleSections() {
  return visibleSections(visibility());
}

export function getVisiblePages() {
  return visiblePages(visibility());
}

/** Página sem conteúdo responde 404 e fica fora do menu, do rodapé e do sitemap. */
export function isPageVisible(pathname: SitePage) {
  return getVisiblePages().includes(pathname);
}

export function getTechnologyNames() {
  return technologies.map((tech) => tech.name);
}
