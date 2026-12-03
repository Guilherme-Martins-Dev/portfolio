/**
 * Layout do Digital Workspace (P06 revisada): uma placa de vidro por tecnologia de
 * `src/content/technologies.ts`, agrupadas em colunas por área, numa curva suave voltada para
 * a câmera. Sem Three.js aqui: só números, determinísticos, para poder testar. Roda no servidor
 * (layout): o cliente recebe as placas prontas, sem o Zod nem o resto do conteúdo.
 */
import { technologyAreas, type Technology, type TechnologyArea } from "@/lib/schemas";

import type { Vec3 } from "./chapters/chapters";

/** O que a cena precisa de cada tecnologia (dado serializável, vem do servidor). */
export type WorkspaceTech = Pick<Technology, "id" | "name" | "area" | "logo" | "destaque">;

export type Plate = WorkspaceTech & {
  /** Índice da coluna (área) e posição dentro dela. */
  column: number;
  row: number;
  /** Posição com espaçamento 1 entre colunas; a cena multiplica X pelo `spread` do capítulo. */
  position: Vec3;
  /** Giro em Y para a placa olhar para o centro da curva. */
  rotationY: number;
  /** 1 nas placas comuns; maior nas marcadas como `destaque`. */
  scale: number;
};

export const PLATE_WIDTH = 1.1;
export const PLATE_HEIGHT = 0.72;
export const COLUMN_GAP = 1.75;
export const ROW_GAP = 1.05;
const CURVE = 0.18;
const DESTAQUE_SCALE = 1.2;

/** Só os campos que a cena usa: o resto do conteúdo não vai para o bundle do cliente. */
export function toWorkspaceTech(list: readonly Technology[]): WorkspaceTech[] {
  return list.map(({ id, name, area, logo, destaque }) => ({
    id,
    name,
    area,
    ...(logo ? { logo } : {}),
    ...(destaque ? { destaque } : {}),
  }));
}

export function buildWorkspace(list: readonly WorkspaceTech[]): Plate[] {
  const byArea = new Map<TechnologyArea, WorkspaceTech[]>();
  for (const area of technologyAreas) byArea.set(area, []);
  for (const tech of list) byArea.get(tech.area)?.push(tech);
  const columns = [...byArea.values()].filter((items) => items.length > 0);

  const center = (columns.length - 1) / 2;
  return columns.flatMap((items, column) => {
    const x = (column - center) * COLUMN_GAP;
    const middle = (items.length - 1) / 2;
    // Colunas alternam meio passo na vertical: o conjunto parece uma mesa, não uma tabela.
    const offset = column % 2 === 0 ? 0 : ROW_GAP * 0.35;
    return items.map((tech, row) => ({
      ...tech,
      column,
      row,
      position: [x, (middle - row) * ROW_GAP + offset, -CURVE * x * x] as const,
      rotationY: -x * CURVE * 0.6,
      scale: tech.destaque ? DESTAQUE_SCALE : 1,
    }));
  });
}
