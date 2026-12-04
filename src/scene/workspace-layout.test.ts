import { describe, expect, it } from "vitest";

import { technologies } from "@/content/technologies";
import type { Technology } from "@/lib/schemas";
import { buildModules, buildWorkspace, PLATFORM } from "./workspace-layout";

const sample: Technology[] = [
  { id: "react", name: "React", area: "frontend", logo: "/logos/react.svg" },
  { id: "next", name: "Next.js", area: "frontend" },
  { id: "python", name: "Python", area: "backend" },
  { id: "moodle", name: "Moodle", area: "integracao", destaque: true },
];

const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("buildWorkspace", () => {
  it("é determinístico", () => {
    expect(buildWorkspace(sample)).toEqual(buildWorkspace(sample));
  });

  it("cria uma placa por tecnologia, com o logo ou o nome dela, e nenhuma inventada", () => {
    const tech = buildWorkspace(sample).filter((panel) => panel.kind === "tech");
    expect(tech.map((panel) => panel.techId)).toEqual(sample.map((item) => item.id));
    expect(tech.find((panel) => panel.techId === "react")?.logo).toBe("/logos/react.svg");
    expect(tech.find((panel) => panel.techId === "next")?.logo).toBeUndefined();
    expect(tech.find((panel) => panel.techId === "next")?.label).toBe("Next.js");
  });

  it("tem a tela central e placas decorativas sem texto nem logo", () => {
    const panels = buildWorkspace(sample);
    expect(panels.filter((panel) => panel.kind === "screen")).toHaveLength(1);
    for (const panel of panels.filter((item) => item.kind !== "tech")) {
      expect(panel.logo).toBeUndefined();
      expect(panel.label).toBeUndefined();
    }
  });

  it("ids únicos e números finitos", () => {
    const panels = buildWorkspace(technologies);
    expect(new Set(panels.map((panel) => panel.id)).size).toBe(panels.length);
    for (const panel of panels) {
      for (const value of [...panel.size, ...panel.home, ...panel.stack, ...panel.rotation]) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it("agrupa por área: placas da mesma área ficam mais perto entre si do que de outra área", () => {
    const tech = buildWorkspace(sample).filter((panel) => panel.kind === "tech");
    const [react, next, python] = ["react", "next", "python"].map((id) => tech.find((panel) => panel.techId === id)!);
    expect(distance(react.home, next.home)).toBeLessThan(distance(react.home, python.home));
  });

  it("destaque ganha placa maior", () => {
    const tech = buildWorkspace(sample).filter((panel) => panel.kind === "tech");
    const moodle = tech.find((panel) => panel.techId === "moodle")!;
    const python = tech.find((panel) => panel.techId === "python")!;
    expect(moodle.size[0]).toBeGreaterThan(python.size[0]);
  });

  it("empilhadas, as placas ficam atrás da tela central", () => {
    for (const panel of buildWorkspace(sample).filter((item) => item.kind !== "screen")) {
      expect(panel.stack[2]).toBeLessThan(0);
    }
  });

  it("sem tecnologias, ainda há a tela e as placas decorativas", () => {
    expect(buildWorkspace([]).length).toBeGreaterThan(1);
  });
});

describe("buildModules", () => {
  it("é determinístico, fica dentro da plataforma e deixa o centro livre", () => {
    const modules = buildModules();
    expect(modules).toEqual(buildModules());
    expect(new Set(modules.map((item) => item.id)).size).toBe(modules.length);
    for (const item of modules) {
      expect(Math.abs(item.x)).toBeGreaterThanOrEqual(1.6);
      expect(Math.abs(item.x) + item.size / 2).toBeLessThanOrEqual(PLATFORM.width / 2);
      expect(Math.abs(item.z) + item.size / 2).toBeLessThanOrEqual(PLATFORM.depth / 2);
      expect(item.height).toBeGreaterThan(0);
    }
  });
});
