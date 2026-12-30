import { cablePaths } from "./station";
import { describe, expect, it } from "vitest";

import { projects, technologies } from "@/content";
import type { Technology } from "@/lib/schemas";
import { chapters, type Vec3 } from "./chapters/chapters";
import { poseFor } from "./progress";
import { projectPoint } from "./projection";
import { buildWorkspace, DESK, MONITOR, ROOT_TILT, sceneTechnologies, stationBoxes } from "./workspace-layout";

const sample: Technology[] = [
  { id: "react", name: "React", area: "frontend", logo: "/logos/react.svg" },
  { id: "next", name: "Next.js", area: "frontend" },
  { id: "python", name: "Python", area: "backend" },
  { id: "moodle", name: "Moodle", area: "integracao", destaque: true },
];

const many: Technology[] = Array.from({ length: 20 }, (_, index) => ({ id: `t${index}`, name: `T${index}`, area: "backend" }));

const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const techOf = buildWorkspace;

describe("buildWorkspace", () => {
  it("é determinístico", () => {
    expect(buildWorkspace(sample)).toEqual(buildWorkspace(sample));
  });

  it("cria uma placa por tecnologia, com o logo ou o nome dela, e nenhuma inventada", () => {
    const tech = techOf(sample);
    expect(tech.map((panel) => panel.techId)).toEqual(sample.map((item) => item.id));
    expect(tech.find((panel) => panel.techId === "react")?.logo).toBe("/logos/react.svg");
    expect(tech.find((panel) => panel.techId === "next")?.logo).toBeUndefined();
    expect(tech.find((panel) => panel.techId === "next")?.label).toBe("Next.js");
  });

  it("com mais tecnologias que posições, todas continuam com placa e id único", () => {
    const panels = buildWorkspace(many);
    expect(panels).toHaveLength(many.length);
    expect(new Set(panels.map((panel) => panel.id)).size).toBe(panels.length);
    expect(new Set(panels.map((panel) => panel.home.join())).size).toBe(panels.length);
  });

  it("sem tecnologias, nenhuma placa: nada é inventado", () => {
    expect(buildWorkspace([])).toEqual([]);
  });

  it("as placas são pequenas e ficam ao fundo, atrás das telas", () => {
    for (const panel of buildWorkspace(many)) {
      expect(panel.size[0]).toBeLessThanOrEqual(0.8);
      expect(panel.home[2]).toBeLessThanOrEqual(-1);
    }
  });

  it("agrupa por área e dá placa maior ao destaque e a quem só tem o nome", () => {
    const tech = techOf(sample);
    const [react, next, python, moodle] = ["react", "next", "python", "moodle"].map((id) => tech.find((panel) => panel.techId === id)!);
    expect(distance(react.home, next.home)).toBeLessThan(distance(react.home, python.home));
    expect(moodle.size[0]).toBeGreaterThan(react.size[0]);
    expect(python.size[0]).toBeGreaterThan(react.size[0]);
  });

  it("empilhadas, as placas ficam atrás do notebook", () => {
    for (const panel of buildWorkspace(sample)) expect(panel.stack[2]).toBeLessThan(0);
  });
});

describe("sceneTechnologies", () => {
  it("cabe numa camada, com os destaques e as mais usadas na Home", () => {
    const chosen = sceneTechnologies(technologies, projects).map(({ id }) => id);
    expect(chosen.length).toBeLessThanOrEqual(8);
    expect(chosen.slice(0, 2)).toEqual(["moodle", "typescript"]);
    expect(chosen).toContain("whatsapp");
  });

  it("nunca cria placa para tecnologia não cadastrada", () => {
    expect(sceneTechnologies([], projects)).toEqual([]);
  });
});

describe("enquadramento do Hero", () => {
  const hero = chapters[0];
  type Item = { id: string; home: Vec3; size: readonly [number, number]; yaw?: number };
  const screens: Item[] = [
    { id: "monitor", home: MONITOR.position, size: [MONITOR.width, MONITOR.height], yaw: MONITOR.yaw },
  ];

  const rect = (item: Item, aspect: number) => {
    const fitted = poseFor(hero, 1440, 1440 / aspect);
    const yaw = item.yaw ?? 0;
    const points = [-1, 1].flatMap((sx) =>
      [-1, 1].map((sy) => {
        const half = (sx * item.size[0]) / 2;
        const corner: Vec3 = [item.home[0] + half * Math.cos(yaw), item.home[1] + (sy * item.size[1]) / 2, item.home[2] - half * Math.sin(yaw)];
        return projectPoint(corner, fitted, aspect, hero.world.turn, ROOT_TILT);
      }),
    );
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  };

  /** Retângulo na janela de um punhado de pontos (peças deitadas e inclinadas não são um plano em pé). */
  const bounds = (points: readonly Vec3[], aspect: number) => {
    const fitted = poseFor(hero, 1440, 1440 / aspect);
    const projected = points.map((point) => projectPoint(point, fitted, aspect, hero.world.turn, ROOT_TILT));
    const xs = projected.map((p) => p.x);
    const ys = projected.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  };

  for (const [name, aspect] of [["1024×768", 4 / 3], ["1425×900", 1425 / 900], ["1440×900", 1.6], ["1280×720", 16 / 9], ["1920×897", 1920 / 897]] as const) {
    const items: Item[] = [...screens, ...buildWorkspace(sceneTechnologies(technologies, projects))];
    const pose = poseFor(hero, 1440, 1440 / aspect);

    const boxes = (ratio: number) => [
      ...items.map((item) => ({ id: item.id, box: rect(item, ratio) })),
      ...stationBoxes().map(({ id, points }) => ({ id, box: bounds(points, ratio) })),
    ];

    it(`${name}: os cabos ficam na mesa, ao lado do texto`, () => {
      for (const path of Object.values(cablePaths())) {
        for (const point of path) expect(point[1]).toBeGreaterThanOrEqual(DESK.y);
        const box = bounds(path, aspect);
        expect(box.minX).toBeGreaterThanOrEqual(-0.08);
        expect(box.minY).toBeGreaterThanOrEqual(-1);
      }
    });

    it(`${name}: nada invade a coluna do texto nem sai da tela`, () => {
      for (const item of boxes(aspect)) {
        const box = item.box;
        expect(box.minX, item.id).toBeGreaterThanOrEqual(-0.08);
        expect(box.maxX, item.id).toBeLessThanOrEqual(0.96);
        expect(box.minY, item.id).toBeGreaterThanOrEqual(-1);
        expect(box.maxY, item.id).toBeLessThanOrEqual(0.84);
      }
    });

    it(`${name}: a mesa cabe na tela, ao lado do texto`, () => {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corner: Vec3 = [(sx * DESK.width) / 2, DESK.y, DESK.z + (sz * DESK.depth) / 2];
          const point = projectPoint(corner, pose, aspect, hero.world.turn, ROOT_TILT);
          expect(point.x).toBeGreaterThanOrEqual(-0.2);
          expect(point.x).toBeLessThanOrEqual(1.05);
          expect(point.y).toBeGreaterThanOrEqual(-1);
        }
      }
    });

    it(`${name}: nenhuma peça encobre outra nem a tela`, () => {
      const overlaps: string[] = [];
      boxes(aspect).forEach((a, i, all) => {
        for (const b of all.slice(i + 1)) {
          const [p, q] = [a.box, b.box];
          if (p.minX < q.maxX && q.minX < p.maxX && p.minY < q.maxY && q.minY < p.maxY) overlaps.push(`${a.id} × ${b.id}`);
        }
      });
      expect(overlaps).toEqual([]);
    });
  }
});
