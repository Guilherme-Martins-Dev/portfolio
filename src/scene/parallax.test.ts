import { describe, expect, it } from "vitest";

import { PARALLAX_X, PARALLAX_Y, pointerToOffset } from "./parallax";

describe("pointerToOffset", () => {
  it("centro da janela não desloca", () => {
    const [x, y] = pointerToOffset(640, 400, 1280, 800);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
  });

  it("cantos dão o deslocamento máximo, que é pequeno", () => {
    expect(pointerToOffset(1280, 0, 1280, 800)).toEqual([PARALLAX_X, PARALLAX_Y]);
    expect(pointerToOffset(0, 800, 1280, 800)).toEqual([-PARALLAX_X, -PARALLAX_Y]);
    expect(PARALLAX_X).toBeLessThan(0.5);
  });

  it("fora da janela ou janela sem tamanho não explode", () => {
    expect(pointerToOffset(5000, -300, 1280, 800)).toEqual([PARALLAX_X, PARALLAX_Y]);
    expect(pointerToOffset(10, 10, 0, 0)).toEqual([0, 0]);
  });
});
