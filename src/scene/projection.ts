import type { CameraPose, Vec3 } from "./chapters/chapters";

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
};

/**
 * Onde um ponto do mundo cai na tela, em coordenadas normalizadas (-1 a 1), para uma pose da
 * câmera. `turn` e `tilt` são a rotação do conjunto (ordem XYZ do Three.js: Y e depois X).
 * Serve para os testes conferirem o enquadramento sem abrir o WebGL.
 */
export function projectPoint(point: Vec3, pose: CameraPose, aspect: number, turn = 0, tilt = 0): { x: number; y: number } {
  const [px, py, pz] = point;
  const turned: Vec3 = [px * Math.cos(turn) + pz * Math.sin(turn), py, -px * Math.sin(turn) + pz * Math.cos(turn)];
  const world: Vec3 = [turned[0], turned[1] * Math.cos(tilt) - turned[2] * Math.sin(tilt), turned[1] * Math.sin(tilt) + turned[2] * Math.cos(tilt)];
  const forward = unit(sub(pose.target, pose.position));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const relative = sub(world, pose.position);
  const half = Math.tan((pose.fov * Math.PI) / 360) * dot(relative, forward);
  return { x: dot(relative, right) / (half * aspect), y: dot(relative, up) / half };
}
