import { projectTechIds, splitFeaturedProjects } from "@/lib/home-sections";
import { technologyAreas, type Project, type Technology } from "@/lib/schemas";

import type { Vec3 } from "./chapters/chapters";
import { DESK, KEYBOARD, laptopPoint, MOUSE, move, NOTEBOOK, STAND, turnX, turnY } from "./desk-dimensions";

export { DESK, DOCK, KEYBOARD, laptopPoint, MONITOR, MOUSE, NOTEBOOK, PORT, ROOT_TILT, STAND } from "./desk-dimensions";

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

const corners = (xs: readonly number[], ys: readonly number[], zs: readonly number[]): Vec3[] =>
  xs.flatMap((x) => ys.flatMap((y) => zs.map((z): Vec3 => [x, y, z])));

/** Cantos das peças da estação, já inclinadas e giradas: o teste de enquadramento projeta estes pontos. */
export function stationBoxes() {
  const { width, depth, thickness, height, lidY, lidOpen, tilt } = NOTEBOOK;
  const half = width / 2;
  const base = corners([-half, half], [-thickness, 0], [0, depth]);
  const lid = corners([-half, half], [0, height], [0]).map((point) => move(turnX(point, lidOpen - tilt), [0, lidY, 0]));
  const laptop = [...base, ...lid].map(laptopPoint);
  // O suporte apoia a base: a chapa dele fica na mesa, por baixo do notebook.
  const stand = corners([-STAND.width / 2, STAND.width / 2], [0, STAND.height], [STAND.back, STAND.front]).map(([x, y, z]): Vec3 =>
    move(turnY([x, 0, z], NOTEBOOK.yaw), [NOTEBOOK.x, DESK.y + y, 0]),
  );
  const onDesk = (piece: typeof KEYBOARD | typeof MOUSE) =>
    corners([-piece.width / 2, piece.width / 2], [0, piece.height], [-piece.depth / 2, piece.depth / 2]).map((point) =>
      move(turnY(point, piece.yaw), [piece.x, DESK.y, piece.z]),
    );
  return [
    { id: "notebook", points: [...laptop, ...stand] },
    { id: "teclado", points: onDesk(KEYBOARD) },
    { id: "mouse", points: onDesk(MOUSE) },
  ];
}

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
 * usadas nos projetos da Home; empate, quem tem logo e depois a ordem do cadastro. As outras continuam no site, em texto.
 */
export function sceneTechnologies(technologies: readonly Technology[], projects: Project[]): Technology[] {
  const { completed, inProgress } = splitFeaturedProjects(projects);
  const used = [...completed, ...inProgress].flatMap(projectTechIds);
  const weight = ({ id, destaque }: Technology) => (destaque ? Infinity : used.filter((item) => item === id).length);
  const logo = (tech: Technology) => (tech.logo ? 1 : 0);
  return technologies.toSorted((a, b) => (weight(a) === weight(b) ? logo(b) - logo(a) : weight(b) - weight(a))).slice(0, ARC.length);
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
