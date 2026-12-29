import * as THREE from "three";

import { block, createKeys, createLegends, flat, merged, type StationMaterials } from "./notebook";
import { DESK, KEYBOARD, laptopPoint, MOUSE, NOTEBOOK, PORT } from "./workspace-layout";
import type { Vec3 } from "./chapters/chapters";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const CABLE = 0.013;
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

/** Curva pelos pontos do caminho, sem deixar o cabo afundar no tampo entre um ponto e outro. */
export function cableCurve(points: readonly Vec3[]) {
  const smooth = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, "centripetal");
  const samples = smooth.getPoints(96).map((point) => point.setY(Math.max(point.y, FLOOR)));
  return new THREE.CatmullRomCurve3(samples, false, "centripetal");
}

/** Teclado externo, mouse e os dois cabos, apoiados na mesa. Modelados em código. */
export function createStation(keep: Keep, materials: StationMaterials) {
  const { aluminium, keys, rubber, plastic, metal, legends } = materials;
  const group = new THREE.Group();

  // Teclado: corpo com a frente mais baixa, teclas e legendas.
  const keyboard = new THREE.Group();
  keyboard.position.set(KEYBOARD.x, DESK.y, KEYBOARD.z);
  keyboard.rotation.y = KEYBOARD.yaw;
  const deck = new THREE.Group();
  deck.position.y = KEYBOARD.height / 2 + (KEYBOARD.depth / 2) * Math.sin(KEYBOARD.tilt);
  deck.rotation.x = KEYBOARD.tilt;
  const shell = new THREE.Mesh(keep(flat(KEYBOARD.width, KEYBOARD.depth, KEYBOARD.height - 0.02, 0.06, 0, 0, 0, 0.01)), aluminium);
  const area = { width: KEYBOARD.width - 0.1, depth: KEYBOARD.depth - 0.08 };
  const top = KEYBOARD.height / 2 - 0.01;
  const well = new THREE.Mesh(keep(flat(area.width + 0.02, area.depth + 0.02, 0.004, 0.02, 0, top, 0)), keys);
  const caps = createKeys(keep, plastic, area.width, area.depth);
  caps.position.y = top + 0.012;
  const captions = createLegends(keep, legends, area.width, area.depth);
  captions.position.y = top + 0.0205;
  deck.add(shell, well, caps, captions);
  // Pés traseiros, que dão a inclinação.
  const feet = [-0.7, 0.7].map((x) => block(0.14, 0.045, 0.06, x, 0.022, -KEYBOARD.depth / 2 + 0.06));
  keyboard.add(deck, merged(keep, rubber, feet));

  // Mouse: corpo escuro, com os dois botões e o apoio da mão por cima (os vãos aparecem como frisos)
  // e a rodinha entre os botões. A frente sobe um pouco, para os botões serem vistos da câmera.
  const mouse = new THREE.Group();
  mouse.position.set(MOUSE.x, DESK.y + 0.065, MOUSE.z);
  mouse.rotation.set(MOUSE.pitch, MOUSE.yaw, 0, "YXZ");
  const rise = MOUSE.height - 0.012;
  /** Pedaço da casca: topo achatado, como num mouse, em vez de meia bola. */
  const shellPart = (phi: number, length: number, from: number, to: number, grow: number) => {
    const geometry = keep(new THREE.SphereGeometry(1, 24, 14, phi, length, from, to - from));
    const points = geometry.getAttribute("position");
    for (let i = 0; i < points.count; i++) points.setY(i, Math.sign(points.getY(i)) * Math.abs(points.getY(i)) ** 0.45);
    geometry.computeVertexNormals();
    return geometry.scale((MOUSE.width / 2) * grow, rise * grow, (MOUSE.depth / 2) * grow);
  };
  const body = new THREE.Mesh(shellPart(0, Math.PI * 2, 0, Math.PI / 2, 1), rubber);
  const rim = Math.PI / 2 - 0.16;
  const buttons = [Math.PI + 0.12, Math.PI * 1.5 + 0.17].map((phi) => new THREE.Mesh(shellPart(phi, Math.PI / 2 - 0.29, 0.02, rim, 1.045), plastic));
  const palm = new THREE.Mesh(shellPart(0.07, Math.PI - 0.14, 0, rim, 1.045), plastic);
  const sole = new THREE.Mesh(keep(new THREE.CylinderGeometry(1, 0.94, 0.012, 32)), rubber);
  sole.scale.set(MOUSE.width / 2, 1, MOUSE.depth / 2);
  sole.position.y = -0.006;
  const wheel = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.055, 0.055, 0.042, 20).rotateZ(Math.PI / 2)), metal);
  wheel.position.set(0, rise - 0.002, -0.12);
  mouse.add(body, ...buttons, palm, sole, wheel);

  // Cabos com fio e os plugues encaixados nas portas.
  const paths = cablePaths();
  const tubes = Object.values(paths).map((points) => {
    return new THREE.TubeGeometry(cableCurve(points), 96, CABLE, 6);
  });
  const plug = (side: number, out: number, length: number, tall: number, deep: number) => {
    const [x, y, z] = laptopPoint([side * (NOTEBOOK.width / 2 + out), -NOTEBOOK.thickness / 2, PORT.z]);
    return new THREE.BoxGeometry(length, tall, deep).rotateX(NOTEBOOK.tilt).rotateY(NOTEBOOK.yaw).translate(x, y, z);
  };
  const sides = [PORT.teclado, PORT.mouse];
  group.add(keyboard, mouse);
  group.add(merged(keep, rubber, [...tubes, ...sides.map((side) => plug(side, 0.075, 0.11, 0.055, 0.11))]));
  group.add(merged(keep, metal, sides.map((side) => plug(side, 0.01, 0.022, 0.026, 0.085))));

  const casters = [shell, body];
  for (const part of casters) part.castShadow = true;

  return {
    group,
    setCastShadow(on: boolean) {
      for (const part of casters) part.castShadow = on;
    },
  };
}
