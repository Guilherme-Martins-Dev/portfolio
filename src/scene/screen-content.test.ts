import { describe, expect, it } from "vitest";

import { events, experience, profile, projects, technologies } from "@/content";
import { chapters } from "./chapters/chapters";
import { projectIndexAt, screenContent, screenFor, type ContentSource } from "./screen-content";

const source: ContentSource = { profile, projects, technologies, events, experience };
const empty: ContentSource = { ...source, projects: [], events: [], experience: [] };
const locales = ["pt", "en"] as const;
const now = new Date("2026-12-04T00:00:00Z");

describe("conteúdo das telas", () => {
  it("todo capítulo tem título e linhas, sem texto vazio, nos dois idiomas", () => {
    for (const locale of locales) {
      for (const chapter of chapters) {
        const { notebook, monitor } = screenFor(chapter.id, locale);
        for (const screen of [notebook, monitor]) {
          expect(screen.title.trim(), `${locale} ${chapter.id}`).not.toBe("");
          for (const line of screen.lines) expect(line.trim()).not.toBe("");
        }
      }
    }
  });

  it("no Hero o notebook mostra o nome e as tecnologias cadastradas", () => {
    const { notebook } = screenContent(source, "hero", "pt", 0, now);
    expect(notebook.title).toBe(profile.name);
    expect(notebook.lines).toEqual(technologies.map((tech) => tech.name));
  });

  it("os indicadores são calculados dos dados, com o rótulo do idioma", () => {
    const pt = screenContent(source, "hero", "pt", 0, now).monitor;
    const en = screenContent(source, "hero", "en", 0, now).monitor;
    expect(pt.lines).toContain(`${projects.length}  Projetos`);
    expect(en.lines).toContain(`${projects.length}  Projects`);
  });

  it("nos Projetos o monitor mostra um projeto por vez, com status e tecnologias", () => {
    const first = screenContent(source, "projects", "pt", 0, now);
    const second = screenContent(source, "projects", "pt", 1, now);
    expect(first.monitor.title).not.toBe(second.monitor.title);
    const questum = screenContent(
      { ...source, projects: projects.filter((p) => p.slug === "questum") },
      "projects",
      "pt",
      0,
      now,
    );
    expect(questum.monitor.title).toBe("Questum");
    expect(questum.monitor.lines).toEqual(["Em desenvolvimento", "Moodle"]);
    expect(questum.techIds).toEqual(["moodle"]);
  });

  it("projeto sem tecnologias mostra só o status", () => {
    const only = { ...source, projects: [{ ...projects[0], technologies: [], status: "concluido" as const }] };
    expect(screenContent(only, "projects", "en", 0, now).monitor.lines).toEqual(["Completed"]);
  });

  it("índice fora da lista fica no primeiro ou no último", () => {
    const last = screenContent(source, "projects", "pt", 999, now);
    expect(last.monitor.title.trim()).not.toBe("");
    expect(screenContent(source, "projects", "pt", -3, now)).toEqual(screenContent(source, "projects", "pt", 0, now));
  });

  it("seção sem dados repete o conteúdo do Hero", () => {
    const hero = screenContent(empty, "hero", "pt", 0, now);
    for (const id of ["about", "experience", "projects", "events"]) {
      expect(screenContent(empty, id, "pt", 0, now), id).toEqual(hero);
    }
  });
});

describe("projectIndexAt", () => {
  it("percorre os projetos enquanto o scroll atravessa a seção", () => {
    expect(projectIndexAt(2.5, 3, 4)).toBe(0);
    expect(projectIndexAt(3, 3, 4)).toBe(2);
    expect(projectIndexAt(3.49, 3, 4)).toBe(3);
    expect(projectIndexAt(5, 3, 4)).toBe(3);
    expect(projectIndexAt(0, 3, 4)).toBe(0);
    expect(projectIndexAt(3, 3, 0)).toBe(0);
  });
});
