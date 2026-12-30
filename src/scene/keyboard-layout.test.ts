import { describe, expect, it } from "vitest";

import { KEYBOARD_UNITS, keyboardKeys } from "./keyboard-layout";

describe("teclado", () => {
  const keys = keyboardKeys();

  it("tem fileira de funções, Enter, Shift e barra de espaço distinguíveis", () => {
    const width = (label: string) => Math.max(...keys.filter((key) => key.label === label).map((key) => key.w));
    expect(width("")).toBeGreaterThan(5);
    expect(width("Enter")).toBeGreaterThan(2);
    expect(width("Shift")).toBeGreaterThan(2);
    expect(keys.find((key) => key.label === "F12")!.d).toBeLessThan(1);
  });

  it("cabe na área, sem tecla sobre tecla", () => {
    for (const key of keys) {
      expect(key.x - key.w / 2).toBeGreaterThanOrEqual(-1e-9);
      expect(key.x + key.w / 2).toBeLessThanOrEqual(KEYBOARD_UNITS.width + 1e-9);
      expect(key.z + key.d / 2).toBeLessThanOrEqual(KEYBOARD_UNITS.depth + 1e-9);
    }
    keys.forEach((a, i) => {
      for (const b of keys.slice(i + 1)) {
        const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-9 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2 - 1e-9;
        expect(apart, `${a.label} × ${b.label}`).toBe(true);
      }
    });
  });
});
