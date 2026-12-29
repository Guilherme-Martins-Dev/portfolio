import { describe, expect, it } from "vitest";

import { HOME_SECTIONS } from "@/components/layout/sections";
import { chapters } from "./chapters/chapters";
import { chapterStops, chapterValue, clamp01, damp, frameDt, lerpWorld, poseFor, segmentState, smootherstep } from "./progress";

describe("frameDt", () => {
  it("em máquina lenta acompanha o tempo real, até 0,1 s", () => {
    expect(frameDt(0.05, false)).toBe(0.05);
    expect(frameDt(0.25, false)).toBe(0.1);
  });

  it("no primeiro quadro depois de parada não dá salto", () => {
    expect(frameDt(8, true)).toBeCloseTo(1 / 60);
  });
});

describe("ledger de capítulos", () => {
  it("tem um capítulo por seção da Home, na mesma ordem", () => {
    expect(chapters.map((chapter) => chapter.id)).toEqual(HOME_SECTIONS.map((section) => section.id));
  });

  it("todo valor do mundo fica entre 0 e 1 (exceto o giro, limitado a ±45°)", () => {
    for (const { world, id } of chapters) {
      for (const key of ["spread", "hue", "glow", "lid"] as const) {
        expect(world[key], `${id}.${key}`).toBeGreaterThanOrEqual(0);
        expect(world[key], `${id}.${key}`).toBeLessThanOrEqual(1);
      }
      expect(Math.abs(world.turn), `${id}.turn`).toBeLessThanOrEqual(Math.PI / 4);
    }
  });
});

describe("permanência em cada capítulo", () => {
  const header = 64;
  const viewport = 720;
  // Topos das seções com 4 (hoje) e com 6 capítulos; a última não chega ao cabeçalho antes do fim da página.
  const pages = [
    { tops: [64, 700, 1500, 4200], maxScroll: 4000 },
    { tops: [64, 700, 1500, 2300, 5000, 5700], maxScroll: 5500 },
  ];

  it("no topo da página vale 0 e a última parada cabe na página", () => {
    for (const { tops, maxScroll } of pages) {
      const stops = chapterStops(tops, header, maxScroll);
      expect(stops[0]).toBe(0);
      expect(stops.at(-1)).toBe(maxScroll);
      expect(chapterValue(stops, 0, viewport)).toBe(0);
      expect(chapterValue(stops, -50, viewport)).toBe(0);
      expect(chapterValue(stops, 99_999, viewport)).toBe(tops.length - 1);
    }
  });

  it("vale o inteiro em cada parada, com a rolagem arredondada para os dois lados", () => {
    for (const { tops, maxScroll } of pages) {
      const stops = chapterStops(tops, header, maxScroll);
      stops.forEach((stop, i) => {
        for (const y of [stop - 0.4, stop, stop + 0.4]) expect(chapterValue(stops, y, viewport)).toBeCloseTo(i, 2);
      });
    }
  });

  it("descansa no começo do trecho e voa só no fim", () => {
    const stops = [0, 1000, 4000];
    expect(chapterValue(stops, 3000, viewport)).toBe(1);
    expect(chapterValue(stops, 4000 - 0.55 * viewport, viewport)).toBe(1);
    expect(chapterValue(stops, 4000 - 0.275 * viewport, viewport)).toBeCloseTo(1.5);
    // Trecho curto: o voo ocupa no máximo 70% dele.
    expect(chapterValue([0, 100], 30, viewport)).toBe(0);
    expect(chapterValue([0, 100], 65, viewport)).toBeCloseTo(0.5);
  });

  it("é monótono e não quebra sem seções", () => {
    const stops = chapterStops(pages[1].tops, header, pages[1].maxScroll);
    let previous = -1;
    for (let y = 0; y <= 5600; y += 20) {
      const value = chapterValue(stops, y, viewport);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
    expect(chapterValue([], 500, viewport)).toBe(0);
  });
});

describe("segmentState", () => {
  it("escolhe o par de capítulos e o avanço eased", () => {
    expect(segmentState(0, 6)).toEqual({ a: 0, b: 1, t: 0 });
    expect(segmentState(2.5, 6).a).toBe(2);
    expect(segmentState(2.5, 6).t).toBeCloseTo(0.5);
    // No último capítulo o par é (n-2, n-1) com t = 1.
    expect(segmentState(5, 6)).toEqual({ a: 4, b: 5, t: 1 });
    expect(segmentState(99, 6)).toEqual({ a: 4, b: 5, t: 1 });
  });

  it("smootherstep fica entre 0 e 1 e vai de 0 a 1", () => {
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(1)).toBe(1);
    for (let i = 0; i <= 10; i++) expect(smootherstep(i / 10)).toBe(clamp01(smootherstep(i / 10)));
  });
});

describe("helpers", () => {
  it("poseFor usa a pose mobile só em telas estreitas", () => {
    const hero = chapters[0];
    expect(poseFor(hero, 390)).toBe(hero.mobile);
    expect(poseFor(hero, 1280)).toBe(hero.camera);
  });

  it("lerpWorld interpola todos os campos", () => {
    const mid = lerpWorld(chapters[0].world, chapters[2].world, 0.5);
    const [a, b] = [chapters[0].world, chapters[2].world];
    expect(mid.spread).toBeCloseTo((a.spread + b.spread) / 2);
    expect(mid.turn).toBeCloseTo((a.turn + b.turn) / 2);
    expect(mid.hue).toBeCloseTo((a.hue + b.hue) / 2);
    expect(mid.glow).toBeCloseTo((a.glow + b.glow) / 2);
    expect(mid.lid).toBeCloseTo((a.lid + b.lid) / 2);
  });

  it("damp converge sem ultrapassar o alvo", () => {
    let value = 0;
    for (let i = 0; i < 200; i++) value = damp(value, 1, 5, 1 / 60);
    expect(value).toBeGreaterThan(0.99);
    expect(value).toBeLessThanOrEqual(1);
  });
});
