import * as THREE from "three";

import { roundedSlab } from "./notebook";
import type { Palette } from "./workspace-world";
import { DESK, MONITOR } from "./workspace-layout";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const BEZEL = 0.09;
const DEPTH = 0.1;
/** Perto de 3 px com o monitor em primeiro plano. */
const SCAN_HEIGHT = 0.009;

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

  // Linha que varre a tela ao trocar de projeto.
  const contentHeight = height - 0.12;
  const scan = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(width - 0.12, SCAN_HEIGHT)),
    keep(new THREE.MeshBasicMaterial({ color: "#4fe3f5", toneMapped: false, transparent: true, depthWrite: false })),
  );
  scan.position.z = DEPTH / 2 + 0.008;
  scan.renderOrder = 4;
  scan.visible = false;

  // Haste e pé até a mesa.
  const drop = y - DESK.y;
  const neck = new THREE.Mesh(keep(new THREE.BoxGeometry(0.2, drop - 0.2, 0.08)), body);
  neck.position.set(0, -drop / 2 - 0.1, -0.12);
  const foot = new THREE.Mesh(keep(roundedSlab(1, 0.6, 0.05, 0.12)), body);
  foot.rotation.x = -Math.PI / 2;
  foot.position.set(0, -drop + 0.025, 0);

  group.add(shell, glass, content, scan, neck, foot);

  return {
    group,
    screen,
    /** O plano do conteúdo: recebe o raio do mouse e dá o lugar dos botões na janela. */
    content,

    /** Mostra só a parte de cima do conteúdo (0 a 1), recortando plano e textura juntos. */
    setReveal(reveal: number) {
      content.scale.y = Math.max(reveal, 0.001);
      content.position.y = (contentHeight * (1 - reveal)) / 2;
      screen.map?.repeat.set(1, reveal);
      screen.map?.offset.set(0, 1 - reveal);
      scan.visible = reveal < 1;
      scan.position.y = contentHeight * (0.5 - reveal);
    },

    setPalette(palette: Palette) {
      body.color.set(palette.dark ? "#1c1f26" : "#5c6575");
      display.color.set(palette.dark ? "#070d1f" : "#101a38");
    },

    /** `power`: 0 = tela apagada, 1 = acesa. */
    setLook(glow: number, power: number, contentOpacity: number) {
      screen.opacity = (0.85 + 0.15 * glow) * power * contentOpacity;
    },
  };
}
