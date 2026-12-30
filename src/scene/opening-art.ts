import { chapters, type Vec3 } from "./chapters/chapters";
import {
  cablePaths,
  DESK,
  KEYBOARD,
  laptopPoint,
  MONITOR,
  MOUSE,
  move,
  NOTEBOOK,
  ROOT_TILT,
  STAND,
  turnX,
  turnY,
} from "./desk-dimensions";
import { poseFor } from "./progress";
import { projectPoint } from "./projection";

/**
 * A mesa em traço, para a tela de abertura: os mesmos números da cena 3D, projetados pela mesma
 * câmera do Hero. No computador o desenho cai exatamente em cima da cena que aparece depois; na
 * versão curta (celular ou sem WebGL) ele é só enquadrado no meio da tela. Sem Three.js.
 */
export type Stroke = {
  id: string;
  d: string;
  /** Contorno fechado que esconde o que fica atrás dele. */
  solid?: boolean;
  /** Trecho do traço total (0 a 1) em que esta linha se desenha. */
  from: number;
  to: number;
};

export type OpeningArt = {
  viewBox: string;
  strokes: Stroke[];
  /** Tela do monitor, que acende no fim. */
  screen: { d: string; center: [number, number]; angle: number; width: number };
  /** Luz da luminária sobre o tampo, que acende junto. */
  light: { cx: number; cy: number; rx: number; ry: number };
};

type Point = [number, number];

const n = (value: number) => Math.round(value * 10) / 10;
const line = (points: readonly Point[], close = false) =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}${close ? "Z" : ""}`;

/** Curva suave (Catmull-Rom) pelos pontos já projetados. */
function curve(points: readonly Point[]) {
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d;
}

/** Retângulo deitado, na altura `y`. */
const flat = (cx: number, cz: number, width: number, depth: number, y: number, yaw = 0): Vec3[] =>
  (
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  ).map(([sx, sz]) => move(turnY([(sx * width) / 2, 0, (sz * depth) / 2], yaw), [cx, y, cz]));

const ring = (cx: number, cy: number, cz: number, rx: number, rz: number, yaw = 0): Vec3[] =>
  Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return move(turnY([Math.cos(a) * rx, 0, Math.sin(a) * rz], yaw), [cx, cy, cz]);
  });

export function openingArt(width: number, height: number, aligned: boolean): OpeningArt {
  const hero = chapters[0];
  const [w, h] = aligned ? [width, height] : [1600, 900];
  const pose = poseFor(hero, w, h);
  const to2d = (point: Vec3): Point => {
    const { x, y } = projectPoint(point, pose, w / h, hero.world.turn, ROOT_TILT);
    return [((x + 1) / 2) * w, ((1 - y) / 2) * h];
  };
  const strokes: Stroke[] = [];
  const bounds: Point[] = [];
  const add = (id: string, from: number, to: number, points: readonly Vec3[], options: { close?: boolean; smooth?: boolean; solid?: boolean } = {}) => {
    const flatPoints = points.map(to2d);
    bounds.push(...flatPoints);
    strokes.push({ id, from, to, solid: options.solid, d: options.smooth ? curve(flatPoints) : line(flatPoints, options.close) });
  };

  // Mesa: tampo e a espessura da frente.
  const top = flat(0, DESK.z, DESK.width, DESK.depth, DESK.y);
  add("mesa", 0, 0.22, top, { close: true });
  const [, , right, left] = top;
  add("mesa-frente", 0.08, 0.24, [left, move(left, [0, -0.14, 0]), move(right, [0, -0.14, 0]), right]);

  // Luminária (modelo na cena; aqui, o contorno). Vem antes do monitor no documento, que passa na frente dela.
  const lampBase: Vec3 = [3.2, DESK.y, -0.75];
  const head: Vec3 = [2.55, DESK.y + 2.5, -0.6];
  add("luminaria-base", 0.78, 0.86, ring(lampBase[0], DESK.y, lampBase[2], 0.36, 0.36), { smooth: true });
  add("luminaria-braco", 0.82, 0.95, [move(lampBase, [0, 0.08, 0]), [3.5, DESK.y + 1.55, -0.85], [3.05, DESK.y + 2.75, -0.7], head]);
  const shade: Vec3[] = [move(head, [-0.42, -0.42, 0.1]), move(head, [-0.1, 0.1, 0]), move(head, [0.16, -0.02, 0]), move(head, [0.14, -0.55, 0.1])];
  add("luminaria-cupula", 0.9, 1, shade, { close: true });
  // Monitor: moldura, tela, haste e pé.
  const [mx, my, mz] = MONITOR.position;
  const onMonitor = (x: number, y: number, z = 0.03): Vec3 => move(turnY([x, y, z], MONITOR.yaw), [mx, my, mz]);
  const rect = (hw: number, hh: number) => [onMonitor(-hw, hh), onMonitor(hw, hh), onMonitor(hw, -hh), onMonitor(-hw, -hh)];
  const shell = rect((MONITOR.width + 0.035) / 2, (MONITOR.height + 0.035) / 2);
  const glass = rect((MONITOR.width - 0.12) / 2, (MONITOR.height - 0.12) / 2);
  const bottom = -MONITOR.height / 2;
  const drop = DESK.y - my;
  add("monitor-pe", 0.14, 0.26, [-1, 1, 1, -1].map((sx, i) => onMonitor(sx * 0.475, drop, (i < 2 ? -0.3 : 0.3) - 0.04)), { close: true });
  add("monitor-haste", 0.2, 0.3, [onMonitor(-0.085, bottom, -0.1), onMonitor(-0.085, drop, -0.1), onMonitor(0.085, drop, -0.1), onMonitor(0.085, bottom, -0.1)]);
  add("monitor", 0.24, 0.42, shell, { close: true, solid: true });
  add("monitor-tela", 0.3, 0.44, glass, { close: true });

  // Suporte e notebook.
  const onStand = ([x, , z]: Vec3, y: number): Vec3 => move(turnY([x, 0, z], NOTEBOOK.yaw), [NOTEBOOK.x, DESK.y + y, 0]);
  add("suporte", 0.34, 0.46, flat(0, (STAND.back + STAND.front) / 2, STAND.width, STAND.front - STAND.back, 0).map((p) => onStand(p, STAND.height)), { close: true });
  for (const side of [-1, 1]) {
    add(`suporte-braco${side}`, 0.4, 0.5, [onStand([side * STAND.armX, 0, STAND.armBackZ], STAND.height), laptopPoint([side * STAND.armX, -NOTEBOOK.thickness, STAND.armFrontZ])]);
  }
  const { depth, lidY, lidOpen, tilt, thickness } = NOTEBOOK;
  const half = NOTEBOOK.width / 2;
  const base = (x: number, y: number, z: number) => laptopPoint([x, y, z]);
  add("notebook", 0.46, 0.6, [base(-half, 0, 0), base(half, 0, 0), base(half, 0, depth), base(-half, 0, depth)], { close: true, solid: true });
  add("notebook-borda", 0.54, 0.62, [base(-half, 0, depth), base(-half, -thickness, depth), base(half, -thickness, depth), base(half, 0, depth)]);
  for (const [i, z] of [0.2, 0.38, 0.56, 0.74].entries()) add(`notebook-teclas${i}`, 0.56 + i * 0.015, 0.66 + i * 0.015, [base(-0.9, 0, z), base(0.9, 0, z)]);
  add("notebook-trackpad", 0.62, 0.68, [base(-0.36, 0, 0.92), base(0.36, 0, 0.92), base(0.36, 0, 1.36), base(-0.36, 0, 1.36)], { close: true });
  const onLid = (x: number, y: number) => laptopPoint(move(turnX([x, y, 0], lidOpen - tilt), [0, lidY, 0]));
  const lid = (hw: number, from: number, to_: number) => [onLid(-hw, from), onLid(-hw, to_), onLid(hw, to_), onLid(hw, from)];
  add("notebook-tampa", 0.52, 0.66, lid(half, 0, NOTEBOOK.height), { close: true, solid: true });
  add("notebook-tela", 0.58, 0.7, lid(NOTEBOOK.screenWidth / 2, 0.07, NOTEBOOK.screenHeight + 0.04), { close: true });

  // Teclado e mouse.
  const keys = (x: number, z: number): Vec3 => move(turnY([x, 0, z], KEYBOARD.yaw), [KEYBOARD.x, DESK.y + KEYBOARD.height, KEYBOARD.z]);
  add("teclado", 0.62, 0.74, flat(KEYBOARD.x, KEYBOARD.z, KEYBOARD.width, KEYBOARD.depth, DESK.y + KEYBOARD.height, KEYBOARD.yaw), { close: true });
  for (const [i, z] of [-0.16, -0.04, 0.08, 0.2].entries()) add(`teclado-fileira${i}`, 0.66 + i * 0.015, 0.76 + i * 0.015, [keys(-0.76, z), keys(0.76, z)]);
  const mouseY = DESK.y + MOUSE.height;
  add("mouse-base", 0.68, 0.78, ring(MOUSE.x, DESK.y, MOUSE.z, MOUSE.width / 2, MOUSE.depth / 2, MOUSE.yaw), { smooth: true });
  add("mouse", 0.7, 0.8, ring(MOUSE.x, mouseY - 0.05, MOUSE.z, MOUSE.width * 0.38, MOUSE.depth * 0.4, MOUSE.yaw), { smooth: true });
  add("mouse-rodinha", 0.76, 0.82, [
    [MOUSE.x, mouseY, MOUSE.z - 0.17],
    [MOUSE.x, mouseY, MOUSE.z - 0.04],
  ]);

  // Cabos: saem do notebook e levam o traço até as peças.
  const cables = cablePaths();
  add("cabo-teclado", 0.72, 0.9, cables.teclado, { smooth: true });
  add("cabo-mouse", 0.74, 0.92, cables.mouse, { smooth: true });

  // Planta.
  const pot = (x: number, y: number): Vec3 => [-3.4 + x, DESK.y + y, 0.25];
  add("vaso", 0.82, 0.92, [pot(-0.17, 0.34), pot(-0.12, 0), pot(0.12, 0), pot(0.17, 0.34)], { close: true });
  add("folha-1", 0.88, 0.98, [pot(0, 0.34), pot(-0.2, 0.62), pot(-0.3, 0.86)], { smooth: true });
  add("folha-2", 0.9, 1, [pot(0, 0.34), pot(0.05, 0.66), pot(0.02, 0.92)], { smooth: true });
  add("folha-3", 0.92, 1, [pot(0, 0.34), pot(0.22, 0.56), pot(0.36, 0.7)], { smooth: true });

  const screen = glass.map(to2d);
  const [a, b, c, e] = screen;
  const spot = ring(2.3, DESK.y, 0.35, 1.25, 0.85).map(to2d);
  const [left2, right2] = [Math.min(...spot.map(([x]) => x)), Math.max(...spot.map(([x]) => x))];
  const [top2, bottom2] = [Math.min(...spot.map(([, y]) => y)), Math.max(...spot.map(([, y]) => y))];
  const light = { cx: n((left2 + right2) / 2), cy: n((top2 + bottom2) / 2), rx: n((right2 - left2) / 2), ry: n((bottom2 - top2) / 2) };

  let viewBox = `0 0 ${width} ${height}`;
  if (!aligned) {
    const xs = bounds.map(([x]) => x);
    const ys = bounds.map(([, y]) => y);
    const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
    const pad = 40;
    viewBox = [minX - pad, minY - pad, Math.max(...xs) - minX + pad * 2, Math.max(...ys) - minY + pad * 2].map(n).join(" ");
  }

  return {
    viewBox,
    strokes,
    screen: {
      d: line(screen, true),
      center: [n((a[0] + b[0] + c[0] + e[0]) / 4), n((a[1] + b[1] + c[1] + e[1]) / 4)],
      angle: n((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI),
      width: n(Math.hypot(b[0] - a[0], b[1] - a[1])),
    },
    light,
  };
}
