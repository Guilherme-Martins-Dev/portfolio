import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { TechList } from "@/components/shared/tech-list";
import type { Project } from "@/lib/schemas";
import messages from "@/messages/pt.json";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, className }: { children: ReactNode; className: string }) => (
    <a href="#ficha" className={className}>
      {children}
    </a>
  ),
}));

const { ProjectCard } = await import("./project-card");

const project: Project = {
  slug: "exemplo",
  title: "Exemplo",
  summary: { pt: "Resumo", en: "Summary" },
  status: "concluido",
  featured: true,
  confidential: false,
  languages: [],
  technologies: [],
  links: {},
};

const render = (item: Project) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="pt" messages={messages}>
      <ProjectCard project={item} />
    </NextIntlClientProvider>,
  );

describe("ProjectCard", () => {
  it("todo card abre a ficha pelo título, com a área do link sobre o card inteiro", () => {
    const html = render(project);
    expect(html).toContain('href="#ficha"');
    expect(html).toContain("after:inset-0");
    expect(html.match(/<a /g)).toHaveLength(1);
  });

  it("mostra código e demo por cima, e nunca o repositório de projeto confidencial", () => {
    const links = { repository: "https://github.com/x/y", demo: "https://exemplo.com" };
    const html = render({ ...project, links });
    expect(html).toContain('href="https://github.com/x/y"');
    expect(html).toContain('href="https://exemplo.com"');
    expect(render({ ...project, links, confidential: true })).not.toContain("github.com");
  });

  it("linguagens primeiro, com o logo e o nome", () => {
    const html = render({ ...project, languages: ["python"], technologies: ["moodle"] });
    expect(html.indexOf("Python")).toBeLessThan(html.indexOf("Moodle"));
    expect(html).toContain("/logos/python.svg");
  });
});

describe("TechList", () => {
  it("sem logo mostra só o nome, e o excedente vira +N", () => {
    const html = renderToStaticMarkup(<TechList items={[{ name: "SQL" }, { name: "A" }, { name: "B" }]} max={1} />);
    expect(html).toContain("SQL");
    expect(html).not.toContain("data-tech-logo");
    expect(html).toContain("+2");
  });

  it("lista vazia não aparece", () => {
    expect(renderToStaticMarkup(<TechList items={[]} />)).toBe("");
  });
});
