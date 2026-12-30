import type { CaseStudy, CaseStudyLocale } from "./case-studies";
import { projectTechIds } from "./home-sections";
import type { Project, ProjectStatus, Technology } from "./schemas";

/**
 * Regras das páginas /projetos e /projetos/[slug] (#17). Funções puras: recebem as coleções
 * de src/content e os estudos de caso do Velite e devolvem o que a interface mostra.
 */

/** Ordem fixa dos filtros de status: concluídos, depois em andamento, depois planejados. */
export const STATUS_ORDER: ProjectStatus[] = ["concluido", "em-desenvolvimento", "planejamento"];

export type ProjectFilters = {
  /** Só os status que existem em algum projeto, na ordem de STATUS_ORDER. */
  statuses: ProjectStatus[];
  /** Só as tecnologias usadas em algum projeto, em ordem alfabética do nome. */
  technologies: Pick<Technology, "id" | "name">[];
};

/** Opções de filtro que de fato reduzem a lista: nenhum filtro aponta para uma lista vazia de saída. */
export function projectFilters(projects: Project[], technologies: Technology[]): ProjectFilters {
  const statuses = STATUS_ORDER.filter((s) => projects.some((p) => p.status === s));
  const used = new Set(projects.flatMap(projectTechIds));
  return {
    statuses,
    technologies: technologies
      .filter((t) => used.has(t.id))
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}

type Filterable = Pick<Project, "status" | "languages" | "technologies">;

export type ProjectQuery = { status?: ProjectStatus; technology?: string };

/** Um projeto passa quando atende a todos os filtros escolhidos (filtro ausente = qualquer valor). */
export function matchesQuery(project: Filterable, query: ProjectQuery): boolean {
  if (query.status && project.status !== query.status) return false;
  if (query.technology && !projectTechIds(project).includes(query.technology)) return false;
  return true;
}

export function filterProjects<T extends Filterable>(projects: T[], query: ProjectQuery): T[] {
  return projects.filter((p) => matchesQuery(p, query));
}

/** Lista completa da página /projetos: concluídos, depois em desenvolvimento, depois em planejamento; na ordem do cadastro. */
export function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
}

export type ResolvedCaseStudy = {
  study: CaseStudy;
  /** true quando o estudo veio do outro idioma porque o atual não existe (ou é rascunho). */
  fallback: boolean;
};

/**
 * Estudo de caso do idioma atual; sem ele, o do outro idioma, marcado como fallback.
 * `studies` já deve vir sem os rascunhos (ver getCaseStudies). Sem nenhum dos dois: undefined.
 */
export function resolveCaseStudy(
  slug: string,
  locale: CaseStudyLocale,
  studies: CaseStudy[],
): ResolvedCaseStudy | undefined {
  const current = studies.find((s) => s.slug === slug && s.locale === locale);
  if (current) return { study: current, fallback: false };
  const other = studies.find((s) => s.slug === slug && s.locale !== locale);
  return other ? { study: other, fallback: true } : undefined;
}

export type ProjectLink = { kind: "repository" | "demo" | "screen"; href: string };

/** Links externos do projeto. O repositório de projeto confidencial nunca sai, mesmo que esteja cadastrado. */
export function projectLinks({ confidential, links }: Pick<Project, "confidential" | "links">): ProjectLink[] {
  return [
    ...(links.repository && !confidential ? [{ kind: "repository" as const, href: links.repository }] : []),
    ...(links.demo ? [{ kind: "demo" as const, href: links.demo }] : []),
    ...(links.screen ? [{ kind: "screen" as const, href: links.screen }] : []),
  ];
}

export type ProjectPage = {
  project: Project;
  /** Estudo de caso publicado, se houver (rascunho conta como inexistente em produção). */
  resolved?: ResolvedCaseStudy;
  /** Vizinhos na ordem de /projetos. */
  previous?: Project;
  next?: Project;
};

/**
 * Dados da ficha /projetos/[slug]. Todo projeto de projects.ts tem ficha, com ou sem estudo de caso:
 * ela mostra só o que está cadastrado. Slug desconhecido: undefined (404).
 */
export function projectPage(
  slug: string,
  locale: CaseStudyLocale,
  content: { projects: Project[]; studies: CaseStudy[] },
): ProjectPage | undefined {
  const list = sortProjects(content.projects);
  const index = list.findIndex((p) => p.slug === slug);
  if (index === -1) return undefined;
  return {
    project: list[index],
    resolved: resolveCaseStudy(slug, locale, content.studies),
    previous: list[index - 1],
    next: list[index + 1],
  };
}

/**
 * Slug reservado, sempre pré-renderizado como 404 (o schema de slug não aceita "_", então não
 * colide com projeto). O proxy reescreve /projetos/<slug-desconhecido> para ele, para a resposta
 * sair com HTTP 404 em vez do "soft 404" do Cache Components.
 */
export const NOT_FOUND_SLUG = "_404";
