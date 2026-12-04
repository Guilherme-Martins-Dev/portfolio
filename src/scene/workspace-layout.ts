import { technologyAreas, type Technology } from "@/lib/schemas";

import type { Vec3 } from "./chapters/chapters";

/**
 * Composição do Digital Workspace, só com números (sem Three.js, testável): uma tela central de
 * vidro, algumas placas decorativas atrás dela e uma placa por tecnologia de `technologies.ts`,
 * agrupadas por área em volta da tela. Nada é inventado: placa de tecnologia só existe para uma
 * tecnologia cadastrada, com o logo dela ou, sem logo, o nome.
 */
export type PanelKind = "screen" | "ui" | "tech";

export type WorkspacePanel = {
  id: string;
  kind: PanelKind;
  /** Largura e altura em unidades da cena. */
  size: readonly [number, number];
  /** Posição com os grupos abertos (spread = 1). */
  home: Vec3;
  /** Posição empilhada atrás da tela (spread = 0). */
  stack: Vec3;
  rotation: Vec3;
  techId?: string;
  area?: Technology["area"];
  logo?: string;
  label?: string;
};

const SCREEN_SIZE = [3.4, 2.1] as const;
const TILE = 0.95;
const TILE_DESTAQUE = 1.3;
const TILE_GAP = 1.3;
/** Elipse onde ficam os centros dos grupos. */
const RING_X = 3.3;
const RING_Y = 2.3;

// Placas decorativas fixas (janelas de interface sem conteúdo): dão profundidade à composição.
const DECOR: readonly { size: readonly [number, number]; home: Vec3 }[] = [
  { size: [1.6, 1.0], home: [-1.6, 2.1, -2.2] },
  { size: [1.4, 0.9], home: [2.7, -1.7, -2.4] },
  { size: [1.2, 0.8], home: [0.5, 2.7, -3.2] },
];

/** As placas viram levemente para o centro, como numa mesa de trabalho em arco. */
function facing([x, y]: Vec3): Vec3 {
  return [y * 0.05, -x * 0.09, 0];
}

function stacked([x, y]: Vec3, order: number): Vec3 {
  return [x * 0.18, y * 0.18, -0.7 - order * 0.06];
}

export function buildWorkspace(items: readonly Technology[]): WorkspacePanel[] {
  const screenHome: Vec3 = [0, 0, 0];
  const panels: WorkspacePanel[] = [
    { id: "screen", kind: "screen", size: SCREEN_SIZE, home: screenHome, stack: screenHome, rotation: [0, -0.12, 0] },
  ];

  let order = 0;
  DECOR.forEach((decor, index) => {
    panels.push({
      id: `ui-${index}`,
      kind: "ui",
      size: decor.size,
      home: decor.home,
      stack: stacked(decor.home, order++),
      rotation: facing(decor.home),
    });
  });

  const groups = technologyAreas
    .map((area) => ({ area, members: items.filter((item) => item.area === area) }))
    .filter((group) => group.members.length > 0);

  groups.forEach((group, groupIndex) => {
    // O primeiro grupo começa no alto à direita, onde a câmera do Hero olha.
    const angle = Math.PI / 6 + (2 * Math.PI * groupIndex) / groups.length;
    const center: Vec3 = [RING_X * Math.cos(angle), RING_Y * Math.sin(angle), 0.5 + 0.3 * Math.cos(angle)];
    const count = group.members.length;

    group.members.forEach((tech, index) => {
      const side = tech.destaque ? TILE_DESTAQUE : TILE;
      const home: Vec3 = [
        center[0] + (index - (count - 1) / 2) * TILE_GAP,
        center[1] + (index % 2 === 0 ? 0 : -0.14),
        center[2] - index * 0.12,
      ];
      panels.push({
        id: `tech-${tech.id}`,
        kind: "tech",
        size: [side, side],
        home,
        stack: stacked(home, order++),
        rotation: facing(home),
        techId: tech.id,
        area: tech.area,
        ...(tech.logo ? { logo: tech.logo } : { label: tech.name }),
      });
    });
  });

  return panels;
}

/**
 * Plataforma da Interactive Tech Interface: uma base de vidro com grade sob a composição e
 * módulos (blocos) que sobem e descem com o scroll. São abstratos: não representam dado nenhum.
 */
export const PLATFORM = { width: 8, depth: 4.4, y: -3.05 } as const;

export type PlatformModule = { id: string; x: number; z: number; size: number; height: number };

/** Posições determinísticas nas laterais e no fundo da plataforma, longe do centro da tela. */
export function buildModules(count = 12, seed = 20261130): PlatformModule[] {
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const halfW = PLATFORM.width / 2 - 0.5;
  const halfD = PLATFORM.depth / 2 - 0.5;
  return Array.from({ length: count }, (_, index) => {
    // Metade à esquerda, metade à direita; o miolo (|x| < 1,6) fica livre para a tela.
    const side = index % 2 === 0 ? -1 : 1;
    const x = side * (1.6 + random() * (halfW - 1.6));
    const z = -halfD + random() * halfD * 1.6;
    return { id: `module-${index}`, x, z, size: 0.28 + random() * 0.18, height: 0.4 + random() * 1.0 };
  });
}
