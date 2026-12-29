import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { Project } from "@/lib/schemas";
import messages from "@/messages/pt.json";

vi.mock("@/i18n/navigation", () => ({ Link: () => null }));

const { ProjectCard } = await import("./project-card");

const project: Project = {
  slug: "exemplo",
  title: "Exemplo",
  summary: { pt: "Resumo", en: "Summary" },
  status: "concluido",
  featured: true,
  confidential: false,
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
  it("sem link não reage ao hover nem ao foco", () => {
    const html = render(project);
    expect(html).not.toMatch(/hover:|focus-within:|<a /);
  });

  it("com link inclina, muda a borda e mostra o destino", () => {
    const html = render({ ...project, links: { demo: "https://exemplo.com" } });
    expect(html).toContain("hover:border-ring");
    expect(html).toContain("motion-safe:hover:rotate-x-3");
    expect(html).toContain('href="https://exemplo.com"');
  });
});
