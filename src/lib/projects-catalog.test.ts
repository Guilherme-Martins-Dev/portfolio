import { describe, expect, it } from "vitest";

import { projects, technologies } from "@/content";
import { caseStudies } from "#site/content";
import type { CaseStudy } from "./case-studies";
import { getVisibleCaseStudies } from "./case-studies";
import {
  filterProjects,
  projectFilters,
  projectLinks,
  projectPage,
  resolveCaseStudy,
  sortProjects,
} from "./projects-catalog";
import type { Project, Technology } from "./schemas";

const project = (slug: string, status: Project["status"], techs: string[] = []): Project => ({
  slug,
  title: slug,
  summary: { pt: slug, en: slug },
  status,
  featured: false,
  confidential: false,
  languages: [],
  technologies: techs,
  links: {},
});

const techs: Technology[] = [
  { id: "react", name: "React", area: "frontend" },
  { id: "arduino", name: "Arduino", area: "hardware" },
  { id: "moodle", name: "Moodle", area: "integracao" },
];

const sample = [
  project("a", "em-desenvolvimento", ["react"]),
  project("b", "concluido", ["arduino", "react"]),
  project("c", "em-desenvolvimento"),
];

const study = (slug: string, locale: "pt" | "en", draft = false) =>
  ({ slug, locale, draft, title: `${slug}-${locale}`, summary: "s", path: `projects/${slug}.${locale}`, body: "" }) as CaseStudy;

describe("filtros da página /projetos", () => {
  it("só oferece status e tecnologias que existem em algum projeto", () => {
    const options = projectFilters(sample, techs);
    expect(options.statuses).toEqual(["concluido", "em-desenvolvimento"]);
    expect(options.technologies.map((t) => t.id)).toEqual(["arduino", "react"]);
  });

  it("filtra por status, por tecnologia e pelos dois juntos", () => {
    expect(filterProjects(sample, {}).map((p) => p.slug)).toEqual(["a", "b", "c"]);
    expect(filterProjects(sample, { status: "em-desenvolvimento" }).map((p) => p.slug)).toEqual(["a", "c"]);
    expect(filterProjects(sample, { technology: "react" }).map((p) => p.slug)).toEqual(["a", "b"]);
    expect(filterProjects(sample, { status: "concluido", technology: "react" }).map((p) => p.slug)).toEqual(["b"]);
    expect(filterProjects(sample, { status: "planejamento" })).toEqual([]);
  });

  it("ordena concluídos antes dos em desenvolvimento, mantendo a ordem do cadastro", () => {
    expect(sortProjects(sample).map((p) => p.slug)).toEqual(["b", "a", "c"]);
  });

  it("cada opção de filtro do conteúdo real devolve pelo menos um projeto", () => {
    const options = projectFilters(projects, technologies);
    for (const status of options.statuses) expect(filterProjects(projects, { status }).length).toBeGreaterThan(0);
    for (const t of options.technologies) expect(filterProjects(projects, { technology: t.id }).length).toBeGreaterThan(0);
  });
});

describe("links do projeto", () => {
  const links = { repository: "https://github.com/x/y", demo: "https://x.dev" };

  it("código e demo, nesta ordem, só se cadastrados", () => {
    expect(projectLinks({ confidential: false, links }).map(({ kind }) => kind)).toEqual(["repository", "demo"]);
    expect(projectLinks({ confidential: false, links: {} })).toEqual([]);
  });

  it("o telão vem depois da demo", () => {
    const comTelao = { ...links, screen: "https://x.dev/telao" };
    expect(projectLinks({ confidential: false, links: comTelao }).map(({ kind }) => kind)).toEqual(["repository", "demo", "screen"]);
  });

  it("projeto confidencial nunca mostra o repositório", () => {
    expect(projectLinks({ confidential: true, links }).map(({ kind }) => kind)).toEqual(["demo"]);
  });

  it("só têm repositório os projetos de código público, do dono ou feitos por ele", () => {
    const withCode = projects.filter((p) => p.links.repository).map((p) => p.slug);
    expect(withCode.toSorted()).toEqual(["mapa-rota-tonton", "moodle-tiles-liberacao-exata", "portfolio", "portfolio-forevit"]);
  });
});

describe("estudo de caso por idioma", () => {
  it("usa o idioma atual quando existe", () => {
    const resolved = resolveCaseStudy("x", "en", [study("x", "pt"), study("x", "en")]);
    expect(resolved).toMatchObject({ fallback: false, study: { locale: "en" } });
  });

  it("cai no outro idioma e marca o fallback", () => {
    expect(resolveCaseStudy("x", "en", [study("x", "pt")])).toMatchObject({ fallback: true, study: { locale: "pt" } });
    expect(resolveCaseStudy("x", "pt", [study("x", "en")])).toMatchObject({ fallback: true, study: { locale: "en" } });
  });

  it("rascunho conta como inexistente em produção (404) e o outro idioma publicado é o fallback", () => {
    const all = [study("x", "pt", true), study("x", "en")];
    const prod = all.filter((s) => !s.draft);
    expect(resolveCaseStudy("x", "pt", prod)).toMatchObject({ fallback: true, study: { locale: "en" } });
    expect(resolveCaseStudy("y", "pt", prod)).toBeUndefined();
    expect(resolveCaseStudy("x", "pt", [study("x", "pt", true)].filter((s) => !s.draft))).toBeUndefined();
  });

  it("todo projeto tem ficha, com ou sem estudo; slug fora de projects.ts dá 404, mesmo com MDX", () => {
    const content = { projects: sample, studies: [study("a", "pt"), study("zzz", "pt")] };
    expect(projectPage("zzz", "pt", content)).toBeUndefined();
    expect(projectPage("a", "en", content)).toMatchObject({ resolved: { fallback: true }, project: { slug: "a" } });
    const b = projectPage("b", "pt", content)!;
    expect(b.project.slug).toBe("b");
    expect(b.resolved).toBeUndefined();
  });

  it("os vizinhos seguem a ordem da lista de projetos", () => {
    const neighbours = (slug: string) => {
      const page = projectPage(slug, "pt", { projects: sample, studies: [] })!;
      return [page.previous?.slug, page.next?.slug];
    };
    expect(neighbours("b")).toEqual([undefined, "a"]);
    expect(neighbours("a")).toEqual(["b", "c"]);
    expect(neighbours("c")).toEqual(["a", undefined]);
  });

  it("com o conteúdo real, todo estudo visível aponta para um projeto e abre nos dois idiomas", () => {
    for (const s of getVisibleCaseStudies(caseStudies)) {
      for (const locale of ["pt", "en"] as const) {
        expect(projectPage(s.slug, locale, { projects, studies: getVisibleCaseStudies() }), `${s.slug}/${locale}`).toHaveProperty("resolved.study");
      }
    }
  });
});
