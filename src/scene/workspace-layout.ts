import { technologyAreas, type Technology } from "@/lib/schemas";

import type { Vec3 } from "./chapters/chapters";

/**
 * Composição do Digital Workspace, só com números (sem Three.js, testável): um notebook sobre a
 * mesa e, num arco em volta da tela, uma placa por tecnologia de `technologies.ts` (agrupadas por
 * área) e até três janelas de interface. Nada é inventado: placa de tecnologia só existe para uma
 * tecnologia cadastrada, com o logo dela ou, sem logo, o nome.
 */
export type PanelKind = "ui" | "tech";

export type WorkspacePanel = {
  id: string;
  kind: PanelKind;
  /** Largura e altura em unidades da cena. */
  size: readonly [number, number];
  /** Posição no arco (spread = 1). */
  home: Vec3;
  /** Posição empilhada atrás do notebook (spread = 0). */
  stack: Vec3;
  rotation: Vec3;
  techId?: string;
  area?: Technology["area"];
  logo?: string;
  label?: string;
};

/** Notebook: a dobradiça fica em (0, hingeY, 0); a tela sobe dela e o teclado avança em +z. */
export const NOTEBOOK = { width: 3.6, height: 2.25, depth: 2.3, thickness: 0.12, hingeY: -1.1 } as const;
export const DESK = { width: 6.2, depth: 3.2, y: -1.28, z: 0.75 } as const;
/** Inclinação do conjunto para o observador, para o teclado e a mesa aparecerem. */
export const ROOT_TILT = 0.06;

const TILE = 0.9;
const TILE_DESTAQUE = 1.15;
const WINDOW = [1.15, 0.75] as const;
const MAX_WINDOWS = 3;

/** Arco em volta da tela: sobe pela esquerda, cruza por cima e desce pela direita. */
const ARC: readonly (readonly [number, number])[] = [
  [-2.6, -0.35],
  [-2.6, 0.95],
  [-2.2, 2.25],
  [-0.75, 2.35],
  [0.75, 2.35],
  [2.2, 2.25],
  [2.6, 0.95],
  [2.6, -0.35],
];

/** As placas viram levemente para o centro, como numa mesa de trabalho em arco. */
function facing([x, y]: Vec3): Vec3 {
  return [y * 0.05, -x * 0.09, 0];
}

function stacked([x, y]: Vec3, order: number): Vec3 {
  return [x * 0.18, y * 0.18, -0.7 - order * 0.06];
}

/** Posição de índice `index`; passando do arco, uma segunda camada atrás e mais aberta. */
function slot(index: number): Vec3 {
  const layer = Math.floor(index / ARC.length);
  const [x, y] = ARC[index % ARC.length];
  const grow = 1 + layer * 0.25;
  return [x * grow, y * grow, -layer * 1.4];
}

export function buildWorkspace(items: readonly Technology[]): WorkspacePanel[] {
  const ordered = technologyAreas
    .map((area) => items.filter((item) => item.area === area))
    .filter((group) => group.length > 0);

  // Uma janela depois de cada grupo separa as áreas no arco; sobrando janelas, vão para o fim.
  let windows = Math.max(0, Math.min(MAX_WINDOWS, ARC.length - items.length));
  const sequence: (Technology | null)[] = [];
  for (const group of ordered) {
    sequence.push(...group);
    if (windows > 0) {
      sequence.push(null);
      windows--;
    }
  }
  while (windows-- > 0) sequence.push(null);

  let uiIndex = 0;
  return sequence.map((tech, index): WorkspacePanel => {
    // Sem tecnologias, as janelas ocupam o alto e os cantos do arco.
    const home = slot(items.length > 0 ? index : [2, 4, 6][index]);
    const base = { home, stack: stacked(home, index), rotation: facing(home) };
    if (!tech) return { ...base, id: `ui-${uiIndex++}`, kind: "ui", size: WINDOW };
    const side = tech.destaque ? TILE_DESTAQUE : TILE;
    return {
      ...base,
      id: `tech-${tech.id}`,
      kind: "tech",
      size: [side, side],
      techId: tech.id,
      area: tech.area,
      ...(tech.logo ? { logo: tech.logo } : { label: tech.name }),
    };
  });
}
