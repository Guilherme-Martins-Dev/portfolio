import { describe, expect, it } from "vitest";

import { fadeState, introState } from "./intro";

const steps = Array.from({ length: 201 }, (_, i) => i / 200);
const never = (values: number[], wrong: (previous: number, next: number) => boolean) =>
  values.slice(1).filter((value, i) => wrong(values[i], value));

describe("entrada da mesa", () => {
  it("a opacidade, a tampa, as luzes e as placas só avançam; a câmera só se aproxima", () => {
    const states = steps.map(introState);
    for (const key of ["opacity", "lid", "power"] as const) {
      expect(never(states.map((state) => state[key]), (a, b) => b < a), key).toEqual([]);
    }
    expect(never(states.map((state) => state.dolly), (a, b) => b > a)).toEqual([]);
    for (const index of [0, 4, 19]) expect(never(states.map((state) => state.tile(index, 20)), (a, b) => b < a)).toEqual([]);
  });

  it("começa invisível, recuada, com a tampa fechada e as luzes apagadas, e termina no estado do capítulo", () => {
    expect(introState(0)).toMatchObject({ opacity: 0, dolly: 1.4, lid: 0, power: 0 });
    for (const count of [1, 5, 20]) {
      for (let index = 0; index < count; index++) {
        expect(introState(0.6).tile(index, count)).toBe(0);
        expect(introState(0.9999).tile(index, count)).toBeGreaterThan(0.99);
      }
    }
    expect(introState(1)).toMatchObject({ opacity: 1, dolly: 0, lid: 1, power: 1 });
  });

  it("as placas saem uma depois da outra", () => {
    const { tile } = introState(0.75);
    for (let index = 1; index < 5; index++) expect(tile(index, 5)).toBeLessThan(tile(index - 1, 5));
  });

  it("fora do Hero só a opacidade muda", () => {
    expect(fadeState(0)).toMatchObject({ opacity: 0, dolly: 0, lid: 1, power: 1 });
    expect(fadeState(0).tile(0, 5)).toBe(1);
    expect(fadeState(1).opacity).toBe(1);
  });
});
