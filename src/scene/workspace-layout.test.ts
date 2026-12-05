import { describe, expect, it } from "vitest";

import { technologies } from "@/content/technologies";
import type { Technology } from "@/lib/schemas";
import { chapters, type Vec3 } from "./chapters/chapters";
import { poseFor } from "./progress";
import { projectPoint } from "./projection";
import { buildWorkspace, DESK, NOTEBOOK, ROOT_TILT, type WorkspacePanel } from "./workspace-layout";

const sample: Technology[] = [
  { id: "react", name: "React", area: "frontend", logo: "/logos/react.svg" },
  { id: "next", name: "Next.js", area: "frontend" },
  { id: "python", name: "Python", area: "backend" },
  { id: "moodle", name: "Moodle", area: "integracao", destaque: true },
];

const many: Technology[] = Array.from({ length: 20 }, (_, index) => ({ id: `t${index}`, name: `T${index}`, area: "backend" }));

const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const techOf = (panels: WorkspacePanel[]) => panels.filter((panel) => panel.kind === "tech");

describe("buildWorkspace", () => {
  it("é determinístico", () => {
    expect(buildWorkspace(sample)).toEqual(buildWorkspace(sample));
  });

  it("cria uma placa por tecnologia, com o logo ou o nome dela, e nenhuma inventada", () => {
    const tech = techOf(buildWorkspace(sample));
    expect(tech.map((panel) => panel.techId)).toEqual(sample.map((item) => item.id));
    expect(tech.find((panel) => panel.techId === "react")?.logo).toBe("/logos/react.svg");
    expect(tech.find((panel) => panel.techId === "next")?.logo).toBeUndefined();
    expect(tech.find((panel) => panel.techId === "next")?.label).toBe("Next.js");
  });

  it("com mais tecnologias que posições, todas continuam com placa e id único", () => {
    const panels = buildWorkspace(many);
    expect(techOf(panels)).toHaveLength(many.length);
    expect(new Set(panels.map((panel) => panel.id)).size).toBe(panels.length);
    expect(new Set(panels.map((panel) => panel.home.join())).size).toBe(panels.length);
  });

  it("tem no máximo 3 janelas, sem texto nem logo; sem tecnologias elas continuam", () => {
    for (const items of [sample, many, []]) {
      const windows = buildWorkspace(items).filter((panel) => panel.kind === "ui");
      expect(windows.length).toBeLessThanOrEqual(3);
      for (const panel of windows) expect(panel.logo ?? panel.label).toBeUndefined();
    }
    expect(buildWorkspace([])).toHaveLength(3);
  });

  it("agrupa por área e dá placa maior ao destaque", () => {
    const tech = techOf(buildWorkspace(sample));
    const [react, next, python, moodle] = ["react", "next", "python", "moodle"].map((id) => tech.find((panel) => panel.techId === id)!);
    expect(distance(react.home, next.home)).toBeLessThan(distance(react.home, python.home));
    expect(moodle.size[0]).toBeGreaterThan(python.size[0]);
  });

  it("empilhadas, as placas ficam atrás do notebook", () => {
    for (const panel of buildWorkspace(sample)) expect(panel.stack[2]).toBeLessThan(0);
  });
});

describe("enquadramento do Hero", () => {
  const hero = chapters[0];
  const screen = { id: "notebook", home: [0, NOTEBOOK.hingeY + NOTEBOOK.height / 2, 0] as Vec3, size: [NOTEBOOK.width, NOTEBOOK.height] as const };

  const rect = (item: { home: Vec3; size: readonly [number, number] }, aspect: number) => {
    const fitted = poseFor(hero, 1440, 1440 / aspect);
    const points = [-1, 1].flatMap((sx) =>
      [-1, 1].map((sy) =>
        projectPoint([item.home[0] + (sx * item.size[0]) / 2, item.home[1] + (sy * item.size[1]) / 2, item.home[2]], fitted, aspect, hero.world.turn, ROOT_TILT),
      ),
    );
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  };

  for (const [name, aspect] of [["1024×768", 4 / 3], ["1425×900", 1425 / 900], ["1440×900", 1.6], ["1280×720", 16 / 9], ["1920×897", 1920 / 897]] as const) {
    const items = [screen, ...buildWorkspace(technologies)];
    const pose = poseFor(hero, 1440, 1440 / aspect);

    it(`${name}: nada invade a coluna do texto nem sai da tela`, () => {
      for (const item of items) {
        const box = rect(item, aspect);
        expect(box.minX, item.id).toBeGreaterThanOrEqual(-0.08);
        expect(box.maxX, item.id).toBeLessThanOrEqual(0.96);
        expect(box.minY, item.id).toBeGreaterThanOrEqual(-1);
        expect(box.maxY, item.id).toBeLessThanOrEqual(0.84);
      }
    });

    it(`${name}: a mesa cabe inteira na tela, ao lado do texto`, () => {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corner: Vec3 = [(sx * DESK.width) / 2, DESK.y, DESK.z + (sz * DESK.depth) / 2];
          const point = projectPoint(corner, pose, aspect, hero.world.turn, ROOT_TILT);
          expect(point.x).toBeGreaterThanOrEqual(-0.12);
          expect(point.x).toBeLessThanOrEqual(1);
          expect(point.y).toBeGreaterThanOrEqual(-1);
        }
      }
    });

    it(`${name}: nenhuma peça encobre outra nem a tela`, () => {
      const overlaps: string[] = [];
      items.forEach((a, i) => {
        for (const b of items.slice(i + 1)) {
          const p = rect(a, aspect);
          const q = rect(b, aspect);
          if (p.minX < q.maxX && q.minX < p.maxX && p.minY < q.maxY && q.minY < p.maxY) overlaps.push(`${a.id} × ${b.id}`);
        }
      });
      expect(overlaps).toEqual([]);
    });
  }
});
