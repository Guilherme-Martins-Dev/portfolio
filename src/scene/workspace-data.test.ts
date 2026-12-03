import { describe, expect, it } from "vitest";

import { technologies } from "@/content";
import { buildWorkspace, PLATE_HEIGHT, PLATE_WIDTH, toWorkspaceTech, type WorkspaceTech } from "./workspace-data";

const sample: WorkspaceTech[] = [
  { id: "a", name: "A", area: "frontend" },
  { id: "b", name: "B", area: "ia", logo: "/logos/b.svg" },
  { id: "c", name: "C", area: "frontend", destaque: true },
  { id: "d", name: "D", area: "hardware" },
];

describe("buildWorkspace", () => {
  it("cria uma placa por tecnologia cadastrada", () => {
    const plates = buildWorkspace(toWorkspaceTech(technologies));
    expect(plates.map((p) => p.id).sort()).toEqual(technologies.map((t) => t.id).sort());
  });

  it("agrupa por área, na ordem de technologyAreas, uma coluna por área presente", () => {
    const plates = buildWorkspace(sample);
    const column = (id: string) => plates.find((p) => p.id === id)!.column;
    expect(column("a")).toBe(column("c"));
    expect(column("a")).toBeLessThan(column("b"));
    expect(column("b")).toBeLessThan(column("d"));
    expect(new Set(plates.map((p) => p.column)).size).toBe(3);
  });

  it("é determinístico e centrado em X", () => {
    expect(buildWorkspace(sample)).toEqual(buildWorkspace(sample));
    const xs = [...new Set(buildWorkspace(sample).map((p) => p.position[0]))];
    expect(xs.reduce((sum, x) => sum + x, 0)).toBeCloseTo(0);
  });

  it("placas não se sobrepõem", () => {
    const plates = buildWorkspace(sample);
    for (const p of plates) {
      for (const q of plates) {
        if (p === q) continue;
        const apartX = Math.abs(p.position[0] - q.position[0]) >= (PLATE_WIDTH * (p.scale + q.scale)) / 2;
        const apartY = Math.abs(p.position[1] - q.position[1]) >= (PLATE_HEIGHT * (p.scale + q.scale)) / 2;
        expect(apartX || apartY, `${p.id} × ${q.id}`).toBe(true);
      }
    }
  });

  it("destaque fica maior; só os campos usados pela cena seguem para o cliente", () => {
    const plates = buildWorkspace(sample);
    expect(plates.find((p) => p.id === "c")!.scale).toBeGreaterThan(1);
    expect(plates.find((p) => p.id === "a")!.scale).toBe(1);
    expect(toWorkspaceTech([{ id: "x", name: "X", area: "3d", status: "usada" }])).toEqual([
      { id: "x", name: "X", area: "3d" },
    ]);
  });

  it("lista vazia não quebra", () => {
    expect(buildWorkspace([])).toEqual([]);
  });
});
