import * as THREE from "three";

import { roundedSlab } from "./notebook";
import type { Palette } from "./workspace-world";
import { DESK, MONITOR } from "./workspace-layout";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const BEZEL = 0.09;
const DEPTH = 0.1;
const WHITE = new THREE.Color("#ffffff");

/** Segundo monitor, modelado em código; a tela é um plano sem iluminação, como a do notebook. */
export function createMonitor(keep: Keep) {
  const [x, y, z] = MONITOR.position;
  const { width, height } = MONITOR;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = MONITOR.yaw;

  const body = keep(new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.6, envMapIntensity: 0.7, transparent: true }));
  const display = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }));
  const screen = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, visible: false }));

  const shell = new THREE.Mesh(keep(roundedSlab(width + BEZEL, height + BEZEL, DEPTH, 0.06)), body);
  const glass = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.04, height - 0.04)), display);
  glass.position.z = DEPTH / 2 + 0.003;
  const content = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.12, height - 0.12)), screen);
  content.position.z = DEPTH / 2 + 0.006;
  content.renderOrder = 3;

  // Haste e pé até a mesa.
  const drop = y - DESK.y;
  const neck = new THREE.Mesh(keep(new THREE.BoxGeometry(0.2, drop - 0.2, 0.08)), body);
  neck.position.set(0, -drop / 2 - 0.1, -0.12);
  const foot = new THREE.Mesh(keep(roundedSlab(1, 0.6, 0.05, 0.12)), body);
  foot.rotation.x = -Math.PI / 2;
  foot.position.set(0, -drop + 0.025, 0);

  group.add(shell, glass, content, neck, foot);

  return {
    group,
    screen,

    setPalette(palette: Palette) {
      body.color.set(palette.dark ? "#1c1f26" : "#b4bac5");
      display.color.set(palette.dark ? "#070d1f" : "#101a38");
    },

    setLook(tint: THREE.Color, glow: number, opacity: number) {
      for (const material of [body, display]) material.opacity = opacity;
      screen.color.copy(tint).lerp(WHITE, 0.35);
      screen.opacity = (0.6 + 0.35 * glow) * opacity;
    },
  };
}
