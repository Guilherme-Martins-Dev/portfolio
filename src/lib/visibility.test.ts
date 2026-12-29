import { describe, expect, it } from "vitest";

import type { Experience, PortfolioEvent, Study } from "./schemas";
import { visiblePages, visibleSections, type VisibilityInput } from "./visibility";

const job: Experience = { id: "a", organization: "A", role: { pt: "Dev", en: "Dev" }, start: "2025", technologies: [] };
const event: PortfolioEvent = { id: "b", name: "B", role: "participante", date: "2025-10", links: {} };
const study: Study = {
  id: "c",
  kind: "curso",
  title: { pt: "C", en: "C" },
  institution: "Escola",
  technologies: [],
  links: {},
};

const empty: VisibilityInput = { experience: [], events: [], studies: [], hasContact: false };
const full: VisibilityInput = { experience: [job], events: [event], studies: [study], hasContact: true };

describe("visibilidade", () => {
  it("com as coleções preenchidas, as seis seções voltam na ordem do briefing", () => {
    expect(visibleSections(full)).toEqual(["hero", "about", "experience", "projects", "events", "contact"]);
    expect(visiblePages(full)).toEqual(["/sobre", "/experiencia", "/projetos", "/eventos", "/estudos", "/contato"]);
  });

  it("sem conteúdo, seção e página somem", () => {
    expect(visibleSections(empty)).toEqual(["hero", "about", "projects"]);
    expect(visiblePages(empty)).toEqual(["/sobre", "/projetos"]);
  });

  it("evento sem data aparece na página de eventos, não na Home", () => {
    const undated = { ...full, events: [{ ...event, date: undefined }] };
    expect(visibleSections(undated)).not.toContain("events");
    expect(visiblePages(undated)).toContain("/eventos");
  });
});
