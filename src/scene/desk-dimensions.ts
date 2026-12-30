import type { Vec3 } from "./chapters/chapters";

/**
 * Medidas e posições da mesa, só com números e sem dependências: a cena 3D as usa por
 * `workspace-layout.ts`, e a tela de abertura desenha a mesma mesa a partir delas sem levar o
 * Three.js nem o conteúdo para o pacote inicial.
 */
/** Tampo: `y` é a superfície em que os objetos se apoiam. */
export const DESK = { width: 7.4, depth: 3.5, y: -1.22, z: 0.7 } as const;
/**
 * Notebook sobre o suporte (1 unidade ≈ 19 cm): a dobradiça fica em (x, hingeY, hingeZ); a base avança
 * dela em +z, inclinada `tilt` radianos (a frente mais baixa), e a tela sobe.
 */
export const NOTEBOOK = {
  x: -1.2,
  yaw: 0.12,
  width: 2.2,
  height: 1.44,
  depth: 1.5,
  thickness: 0.09,
  hingeY: -0.48,
  hingeZ: -0.2,
  tilt: 0.21,
  screenWidth: 2.1,
  screenHeight: 1.31,
  /** Eixo da tampa acima do tampo da base, aberta (encostada) e fechada (livre das teclas). */
  lidY: 0.008,
  lidClosedY: 0.035,
  /** Ângulo da tampa aberta em relação à vertical do mundo; negativo, inclinada para trás. */
  lidOpen: -0.14,
} as const;
/** Suporte: chapa apoiada na mesa (`z` em coordenadas do conjunto) e braços até a base, em `x`. */
export const STAND = { width: 1.7, back: -0.05, front: 0.84, height: 0.045, armX: 0.72, armWidth: 0.17, armFrontZ: 1.4, armBackZ: 0.5 } as const;
/** Teclado externo com fio, à frente do suporte. `x` e `z` são o centro. */
export const KEYBOARD = { x: -1.3, z: 2.08, width: 1.7, depth: 0.64, height: 0.065, tilt: 0.05, yaw: 0.05 } as const;
/** Mouse com fio, à direita do teclado. */
export const MOUSE = { x: 0.1, z: 2.1, width: 0.36, depth: 0.58, height: 0.19, yaw: -0.08, pitch: 0.2 } as const;
/** Portas laterais onde os cabos entram, em coordenadas da base: `side` -1 é a esquerda. */
export const PORT = { z: 0.45, teclado: -1, mouse: 1 } as const;

export const turnX = ([x, y, z]: Vec3, angle: number): Vec3 => [x, y * Math.cos(angle) - z * Math.sin(angle), y * Math.sin(angle) + z * Math.cos(angle)];
export const turnY = ([x, y, z]: Vec3, angle: number): Vec3 => [x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle)];
export const move = ([x, y, z]: Vec3, [dx, dy, dz]: Vec3): Vec3 => [x + dx, y + dy, z + dz];

/** Ponto da base do notebook (y = 0 no tampo, z a partir da dobradiça) em coordenadas do conjunto. */
export const laptopPoint = (point: Vec3): Vec3 =>
  move(turnY(move(turnX(point, NOTEBOOK.tilt), [0, NOTEBOOK.hingeY, NOTEBOOK.hingeZ]), NOTEBOOK.yaw), [NOTEBOOK.x, 0, 0]);

/** Segundo monitor, à direita; `position` é o centro da tela. */
export const MONITOR = { width: 2.5, height: 1.5, position: [1.95, -0.02, -0.15] as Vec3, yaw: -0.24 } as const;
/** No mergulho, as placas do projeto em foco pousam na mesa, entre os cards e o pé do monitor, em miniatura. */
export const DOCK = { x: 1.28, z: -0.3, gap: 0.34, scale: 0.42 } as const;
/** Inclinação do conjunto para o observador, para o teclado e a mesa aparecerem. */
export const ROOT_TILT = 0.06;

export const CABLE = 0.013;
const FLOOR = DESK.y + CABLE;

const turned = (x: number, z: number, piece: { x: number; z: number; yaw: number }): [number, number] => [
  piece.x + x * Math.cos(piece.yaw) + z * Math.sin(piece.yaw),
  piece.z + z * Math.cos(piece.yaw) - x * Math.sin(piece.yaw),
];

/** Caminho de cada cabo: da porta do notebook, pela mesa, até a parte de trás da peça. */
export function cablePaths(): Record<"teclado" | "mouse", Vec3[]> {
  const port = (side: number, out: number, drop = 0): Vec3 =>
    laptopPoint([side * (NOTEBOOK.width / 2 + out), -NOTEBOOK.thickness / 2 - drop, PORT.z]);
  const desk = (x: number, z: number): Vec3 => [x, FLOOR, z];
  const [kx, kz] = turned(-0.55, -KEYBOARD.depth / 2, KEYBOARD);
  const [mx, mz] = turned(0, -MOUSE.depth / 2 + 0.02, MOUSE);
  return {
    teclado: [port(PORT.teclado, 0.1), port(PORT.teclado, 0.22, 0.04), desk(-2.58, 0.42), desk(-2.56, 0.9), desk(-2.34, 1.24), desk(kx - 0.06, kz - 0.14), [kx, DESK.y + 0.05, kz]],
    mouse: [port(PORT.mouse, 0.1), port(PORT.mouse, 0.22, 0.04), desk(0.27, 0.28), desk(0.34, 0.75), desk(0.17, 1.22), desk(mx, mz - 0.1), [mx, DESK.y + 0.06, mz]],
  };
}
