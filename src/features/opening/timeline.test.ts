import { describe, expect, it } from "vitest";

import { OPENING_MAX_MS } from "./script";
import { DRAW_FORCE_MS, DRAW_MIN_MS, LEAVE_MS, loadedFraction, nextDrawn, POWER_MS } from "./timeline";

/** Quadros de 16 ms até o traço fechar; devolve o tempo gasto. */
function finishedAt(loaded: (elapsed: number) => number) {
  let drawn = 0;
  let elapsed = 0;
  while (drawn < 1 && elapsed < 10_000) {
    elapsed += 16;
    drawn = nextDrawn(drawn, loaded(elapsed), elapsed, 16);
  }
  return elapsed;
}

describe("linha do tempo da abertura", () => {
  it("o traço avança com os marcos reais e só se completa com o primeiro quadro", () => {
    const steps = [
      loadedFraction([], false),
      loadedFraction([], true),
      loadedFraction(["scene"], true),
      loadedFraction(["scene", "model"], true),
      loadedFraction(["scene", "model", "model", "model", "models"], true),
      loadedFraction(["scene", "models", "frame"], true),
    ];
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
    expect(steps.at(-2)).toBeLessThan(1);
    expect(steps.at(-1)).toBe(1);
    expect(loadedFraction(["failed"], false)).toBe(1);
  });

  it("com tudo pronto ainda dura o mínimo, e a abertura inteira passa de 1,2 s", () => {
    const at = finishedAt(() => 1);
    expect(at).toBeGreaterThanOrEqual(DRAW_MIN_MS);
    expect(at + POWER_MS + LEAVE_MS).toBeGreaterThan(1200);
  });

  it("com a cena parada no meio, termina pelo prazo e cabe no teto", () => {
    const at = finishedAt(() => 0.4);
    expect(at).toBeGreaterThan(DRAW_FORCE_MS);
    expect(at + POWER_MS + LEAVE_MS).toBeLessThanOrEqual(OPENING_MAX_MS);
  });
});
