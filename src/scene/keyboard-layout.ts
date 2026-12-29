/**
 * Disposição das teclas (75%), sem Three.js: a mesma no notebook e no teclado externo. Medidas em
 * unidades de tecla, numa área de `KEYBOARD_UNITS`; as legendas são as de um teclado comum.
 */
export type Key = { x: number; z: number; w: number; d: number; label: string };

export const KEYBOARD_UNITS = { width: 15, depth: 5.65 } as const;

const singles = (labels: string) => labels.split(" ").map((label): [string, number] => [label, 1]);
const FUNCTION_ROW = ["Esc", ...Array.from({ length: 12 }, (_, index) => `F${index + 1}`), "Del"];

const ROWS: readonly (readonly [label: string, width: number][])[] = [
  FUNCTION_ROW.map((label): [string, number] => [label, KEYBOARD_UNITS.width / FUNCTION_ROW.length]),
  [...singles("' 1 2 3 4 5 6 7 8 9 0 - ="), ["⌫", 2]],
  [["Tab", 1.5], ...singles("Q W E R T Y U I O P [ ]"), ["\\", 1.5]],
  [["Caps", 1.75], ...singles("A S D F G H J K L ; ~"), ["Enter", 2.25]],
  [["Shift", 2.25], ...singles("Z X C V B N M , . /"), ["Shift", 2.75]],
  [["Ctrl", 1.25], ["Fn", 1.25], ["Alt", 1.25], ["", 6.25], ["Alt", 1.25], ["←", 1.25], ["↑↓", 1.25], ["→", 1.25]],
];

/** Centro (`x`, `z`) e tamanho de cada tecla, com a origem no canto superior esquerdo. */
export function keyboardKeys(): Key[] {
  return ROWS.flatMap((row, index) => {
    const d = index === 0 ? 0.65 : 1;
    const z = (index === 0 ? 0 : 0.65 + index - 1) + d / 2;
    let left = 0;
    return row.map(([label, w]) => {
      const key = { x: left + w / 2, z, w, d, label };
      left += w;
      return key;
    });
  });
}
