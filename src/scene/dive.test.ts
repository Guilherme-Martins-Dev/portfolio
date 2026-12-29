import { describe, expect, it, vi } from "vitest";

import { chapters, type Vec3 } from "./chapters/chapters";
import { createLoad, diveActive, diveLerpWorld, divePose, nearestIndex, readingLine, stepLoad, loadProgress, loadPending, MOTIF_MS, REVISIT_MS, SETTLE_MS, type ScreenLoad } from "./dive";
import { projectFocus } from "./project-focus";
import { projectPoint } from "./projection";
import { MONITOR, ROOT_TILT } from "./workspace-layout";

const chapter = (id: string) => chapters.find((item) => item.id === id)!;

describe("quando o mergulho vale", () => {
  it("a partir de 1024 px e com movimento permitido", () => {
    expect(diveActive(1024, false)).toBe(true);
    expect(diveActive(1023, false)).toBe(false);
    expect(diveActive(1920, true)).toBe(false);
  });

  it("o foco é o card de centro mais próximo", () => {
    expect([480, 520, 5000].map((y) => nearestIndex([100, 900, 1700], y))).toEqual([0, 1, 2]);
    expect(nearestIndex([], 0)).toBe(-1);
  });

  it("a linha de leitura vai do primeiro ao último card entre a parada e a saída, e não passa deles", () => {
    expect([0, 1000, 1500, 2000, 9999].map((y) => readingLine(1200, 2600, 1000, 2000, y))).toEqual([1200, 1200, 1900, 2600, 2600]);
    expect(readingLine(1200, 2600, 1000, 1000, 1500)).toBe(1200);
  });

  it("cards juntos entram em foco um por vez, em ordem, sem pular nenhum", () => {
    const centers = [300, 500, 760, 960, 1180].map((y) => 1000 + y);
    const seen = Array.from({ length: 41 }, (_, i) => nearestIndex(centers, readingLine(centers[0], centers[4], 1000, 1800, 1000 + i * 20)));
    expect([...new Set(seen)]).toEqual([0, 1, 2, 3, 4]);
    expect(seen).toEqual(seen.toSorted((a, b) => a - b));
  });
});

describe("pose do mergulho", () => {
  for (const [width, height] of [[1920, 900], [1280, 720], [1024, 768], [2560, 720]]) {
    it(`${width}×${height}: o monitor inteiro fica na metade direita`, () => {
      const pose = divePose(width, height);
      const points = [-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => {
          const half = (sx * MONITOR.width) / 2;
          const [x, y, z] = MONITOR.position;
          const corner: Vec3 = [x + half * Math.cos(MONITOR.yaw), y + (sy * MONITOR.height) / 2, z - half * Math.sin(MONITOR.yaw)];
          const point = projectPoint(corner, pose, width / height, 0, ROOT_TILT);
          return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
        }),
      );
      const xs = points.map((point) => point.x);
      const ys = points.map((point) => point.y);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(0.48);
      expect(Math.max(...xs)).toBeLessThanOrEqual(0.95);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(0.09);
      expect(Math.max(...ys)).toBeLessThanOrEqual(0.91);
      if (width / height < 2.4) expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(0.4);
    });
  }
});

describe("tampa do notebook no mergulho", () => {
  it("fecha antes de a câmera chegar e só abre depois que ela se afasta", () => {
    const about = chapter("about");
    const projects = chapter("projects");
    const contact = chapter("contact");
    expect(diveLerpWorld(about, projects, 0).lid).toBe(1);
    expect(diveLerpWorld(about, projects, 0.6).lid).toBe(0);
    expect(diveLerpWorld(projects, contact, 0.4).lid).toBe(0);
    expect(diveLerpWorld(projects, contact, 1).lid).toBe(1);
    expect(diveLerpWorld(about, projects, 1)).toMatchObject({ presence: 1, focus: 1 });
  });
});

describe("troca de projeto na tela", () => {
  /** Roda quadros de `from` a `to` ms com o mesmo card em foco e devolve os instantes em que desenhou. */
  const run = (load: ScreenLoad, seen: Set<string>, wanted: string, from: number, to: number, step = 16) => {
    const drawn: number[] = [];
    for (let now = from; now <= to; now += step) if (stepLoad(load, wanted, now, seen)) drawn.push(now);
    return drawn;
  };
  const start = () => ({ load: createLoad(), seen: new Set<string>() });

  it("o primeiro, na chegada da câmera, entra no mesmo quadro e toca o motivo", () => {
    const { load, seen } = start();
    expect(stepLoad(load, "a", 1000, seen)).toBe(true);
    expect(load).toMatchObject({ shown: "a", kind: "motif" });
    expect(loadProgress(load, 1000)).toBe(0);
    expect(loadProgress(load, 1000 + MOTIF_MS)).toBe(1);
  });

  it("troca isolada entra no mesmo quadro, mesmo depois de 10 s parada", () => {
    const { load, seen } = start();
    run(load, seen, "a", 0, 800);
    expect(stepLoad(load, "b", 10_800, seen)).toBe(true);
    expect(load).toMatchObject({ shown: "b", kind: "motif" });
  });

  it("em rajada a tela fica no último completo e só o projeto em que parou é desenhado", () => {
    const { load, seen } = start();
    run(load, seen, "a", 0, 800);
    expect(stepLoad(load, "b", 1000, seen)).toBe(true);
    // O motivo de "b" para no desenho final assim que a rajada começa.
    expect(stepLoad(load, "c", 1060, seen)).toBe(false);
    expect(loadProgress(load, 1060)).toBe(1);
    expect(stepLoad(load, "d", 1120, seen)).toBe(false);
    expect(load.shown).toBe("b");
    const drawn = run(load, seen, "e", 1180, 2400);
    expect(drawn).toHaveLength(1);
    expect(drawn[0] - 1180).toBeLessThanOrEqual(250);
    expect(drawn[0] - 1180).toBeGreaterThanOrEqual(SETTLE_MS);
    expect(load).toMatchObject({ shown: "e", kind: "motif" });
    expect([...seen]).toEqual(["a", "e"]);
  });

  it("cards a cada 400 ms são trocas isoladas", () => {
    const { load, seen } = start();
    const drawn = ["a", "b", "c", "d"].map((slug, index) => stepLoad(load, slug, index * 400, seen));
    expect(drawn).toEqual([true, true, true, true]);
  });

  it("revisita só esmaece; motivo interrompido não conta como visto", () => {
    const { load, seen } = start();
    run(load, seen, "a", 0, 800);
    run(load, seen, "b", 1000, 1300);
    expect(stepLoad(load, "a", 1320, seen)).toBe(true);
    expect(load.kind).toBe("fade");
    expect(loadProgress(load, 1320 + REVISIT_MS)).toBe(1);
    expect(stepLoad(load, "b", 2000, seen)).toBe(true);
    expect(load.kind).toBe("motif");
  });

  it("voltar ao projeto da tela no meio da rajada não desenha de novo", () => {
    const { load, seen } = start();
    run(load, seen, "a", 0, 800);
    stepLoad(load, "b", 900, seen);
    stepLoad(load, "c", 960, seen);
    expect(run(load, seen, "b", 1020, 1600)).toEqual([]);
    expect(loadPending(load, 1600)).toBe(false);
  });
});

describe("projeto em foco", () => {
  it("só avisa quando o projeto ou os links mudam", () => {
    const listener = vi.fn();
    const unsubscribe = projectFocus.subscribe(listener);
    projectFocus.set({ slug: "questum", links: [] });
    projectFocus.set({ slug: "questum", links: [] });
    expect(listener).toHaveBeenCalledTimes(1);
    projectFocus.set({ slug: "questum", links: [{ kind: "demo", label: "Ver online" }] });
    projectFocus.set(null);
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
  });
});
