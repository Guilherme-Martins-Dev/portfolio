import { projectTechIds, splitFeaturedProjects } from "@/lib/home-sections";
import { technologyAreas, type Project, type Technology } from "@/lib/schemas";

import type { Vec3 } from "./chapters/chapters";

/**
 * Composição do Digital Workspace, só com números (sem Three.js, testável): notebook e monitor
 * sobre a mesa e, ao fundo e acima das telas, uma placa por tecnologia de `technologies.ts`,
 * agrupadas por área. Nada é inventado: placa só existe para uma tecnologia cadastrada, com o
 * logo dela ou, sem logo, o nome.
 */
export type WorkspacePanel = {
  id: string;
  /** Largura e altura em unidades da cena. */
  size: readonly [number, number];
  /** Posição no arco (spread = 1). */
  home: Vec3;
  /** Posição empilhada atrás das telas (spread = 0). */
  stack: Vec3;
  rotation: Vec3;
  techId: string;
  area: Technology["area"];
  logo?: string;
  label?: string;
};

/** Tampo: `y` é a superfície em que os objetos se apoiam. */
export const DESK = { width: 7.4, depth: 3.5, y: -1.22, z: 0.7 } as const;
/** Notebook: a dobradiça fica em (x, hingeY, 0); a tela sobe dela e o teclado avança em +z. */
export const NOTEBOOK = { x: -1.2, yaw: 0.12, width: 3.4, height: 2.15, depth: 2.2, thickness: 0.12, hingeY: -1.1 } as const;
/** Segundo monitor, à direita; `position` é o centro da tela. */
export const MONITOR = { width: 2.5, height: 1.5, position: [1.95, -0.02, -0.15] as Vec3, yaw: -0.24 } as const;
/** No mergulho, as placas do projeto em foco pousam na mesa, entre os cards e o pé do monitor, em miniatura. */
export const DOCK = { x: 1.22, z: -0.3, gap: 0.31, scale: 0.42 } as const;
/** Inclinação do conjunto para o observador, para o teclado e a mesa aparecerem. */
export const ROOT_TILT = 0.06;

const TILE = 0.62;
const TILE_DESTAQUE = 0.78;
/** Sem logo, o nome escrito precisa de placa maior para ser lido. */
const TILE_LABEL = 0.78;

/** Duas alturas alternadas, da esquerda para a direita, acima das telas. */
const ARC: readonly (readonly [number, number])[] = Array.from({ length: 8 }, (_, index) => [
  -3.15 + index * 0.9,
  index % 2 === 0 ? 2.05 : 2.75,
]);
const ARC_Z = -1.2;

/** As placas viram levemente para o centro, como numa mesa de trabalho em arco. */
function facing([x]: Vec3): Vec3 {
  return [0.08, -x * 0.07, 0];
}

function stacked([x, y]: Vec3, order: number): Vec3 {
  return [x * 0.25, y * 0.25, -1.3 - order * 0.06];
}

/** Posição de índice `index`; passando do arco, uma segunda camada atrás e mais aberta. */
function slot(index: number): Vec3 {
  const layer = Math.floor(index / ARC.length);
  const [x, y] = ARC[index % ARC.length];
  const grow = 1 + layer * 0.25;
  return [x * grow, y * grow, ARC_Z - layer * 1.4];
}

/**
 * As tecnologias que ganham placa: no máximo uma camada do arco. Primeiro os destaques, depois as mais
 * usadas nos projetos da Home; empate, a ordem do cadastro. As outras continuam no site, em texto.
 */
export function sceneTechnologies(technologies: readonly Technology[], projects: Project[]): Technology[] {
  const { completed, inProgress } = splitFeaturedProjects(projects);
  const used = [...completed, ...inProgress].flatMap(projectTechIds);
  const weight = ({ id, destaque }: Technology) => (destaque ? Infinity : used.filter((item) => item === id).length);
  return technologies.toSorted((a, b) => (weight(a) === weight(b) ? 0 : weight(b) - weight(a))).slice(0, ARC.length);
}

export function buildWorkspace(items: readonly Technology[]): WorkspacePanel[] {
  const ordered = technologyAreas.flatMap((area) => items.filter((item) => item.area === area));
  return ordered.map((tech, index): WorkspacePanel => {
    // Poucas placas ficam centradas no arco, sem pender para a esquerda.
    const free = Math.max(0, ARC.length - ordered.length);
    const home = slot(index + Math.floor(free / 2));
    const side = tech.destaque ? TILE_DESTAQUE : tech.logo ? TILE : TILE_LABEL;
    return {
      id: `tech-${tech.id}`,
      size: [side, side],
      home,
      stack: stacked(home, index),
      rotation: facing(home),
      techId: tech.id,
      area: tech.area,
      ...(tech.logo ? { logo: tech.logo } : { label: tech.name }),
    };
  });
}
