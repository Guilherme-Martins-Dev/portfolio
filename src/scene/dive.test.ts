import { describe, expect, it, vi } from "vitest";

import { chapters, type Vec3 } from "./chapters/chapters";
import { createSwap, diveActive, diveLerpWorld, divePose, nearestIndex, readingLine, stepSwap, swapLook } from "./dive";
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
  it("o primeiro aparece direto; o seguinte apaga o atual e depois se revela", () => {
    const swap = createSwap();
    expect(stepSwap(swap, "a", 0.016)).toBe(true);
    expect(swapLook(swap)).toEqual({ opacity: 1, reveal: 1 });

    expect(stepSwap(swap, "b", 0.045)).toBe(false);
    expect(swap.shown).toBe("a");
    expect(swapLook(swap).opacity).toBeCloseTo(0.5);
    expect(stepSwap(swap, "b", 0.06)).toBe(true);
    expect(swap.shown).toBe("b");
    expect(swapLook(swap).reveal).toBeLessThan(0.1);
    expect(stepSwap(swap, "b", 0.3)).toBe(false);
    expect(swapLook(swap).reveal).toBe(1);
  });

  it("em troca rápida só o último projeto é desenhado", () => {
    const swap = createSwap();
    stepSwap(swap, "a", 0.016);
    const drawn = ["b", "c", "d", "d", "d", "d", "d", "d"].filter((wanted) => stepSwap(swap, wanted, 0.025));
    expect(drawn).toEqual(["d"]);
    expect(swap.shown).toBe("d");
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
