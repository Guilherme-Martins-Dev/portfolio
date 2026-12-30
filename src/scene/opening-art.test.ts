import { describe, expect, it } from "vitest";

import { openingArt } from "./opening-art";

const numbers = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);

describe("desenho da abertura", () => {
  it.each([
    [1440, 900],
    [1024, 768],
    [2560, 1080],
  ])("alinhado em %ix%i: a tela do monitor cai dentro da janela, à direita do texto", (width, height) => {
    const { screen, viewBox } = openingArt(width, height, true);
    expect(viewBox).toBe(`0 0 ${width} ${height}`);
    expect(screen.center[0]).toBeGreaterThan(width / 2);
    expect(screen.center[0] + screen.width / 2).toBeLessThan(width);
    expect(screen.center[1]).toBeGreaterThan(0);
    expect(screen.center[1]).toBeLessThan(height);
  });

  it("na versão curta o desenho inteiro cabe no viewBox, em qualquer janela", () => {
    const art = openingArt(390, 844, false);
    const [x, y, w, h] = art.viewBox.split(" ").map(Number);
    for (const { d } of art.strokes) {
      const values = numbers(d);
      for (let i = 0; i < values.length; i += 2) {
        expect(values[i]).toBeGreaterThanOrEqual(x);
        expect(values[i]).toBeLessThanOrEqual(x + w);
        expect(values[i + 1]).toBeGreaterThanOrEqual(y);
        expect(values[i + 1]).toBeLessThanOrEqual(y + h);
      }
    }
  });

  it("cada linha tem um trecho válido do traço, e todas terminam até o fim", () => {
    for (const { from, to } of openingArt(1440, 900, true).strokes) {
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeGreaterThan(from);
      expect(to).toBeLessThanOrEqual(1);
    }
  });
});
