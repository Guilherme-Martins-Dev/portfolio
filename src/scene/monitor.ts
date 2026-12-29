import * as THREE from "three";

import { chamferedSlab, createGlass } from "./notebook";
import { PROJECT_COLUMN } from "./project-screen";
import type { Palette } from "./workspace-world";
import { DESK, MONITOR } from "./workspace-layout";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const BEZEL = 0.035;
const DEPTH = 0.05;
const BEVEL = 0.012;

/** Segundo monitor, modelado em código; a tela é um plano sem iluminação, como a do notebook. */
export function createMonitor(keep: Keep) {
  const [x, y, z] = MONITOR.position;
  const { width, height } = MONITOR;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = MONITOR.yaw;

  const body = keep(new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.2 }));
  const metal = keep(new THREE.MeshStandardMaterial({ color: "#9aa0a8", roughness: 0.35, metalness: 0.9 }));
  const display = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }));
  const screen = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, visible: false }));

  const shell = new THREE.Mesh(keep(chamferedSlab(width + BEZEL, height + BEZEL, DEPTH, 0.045, BEVEL)), body);
  // Eletrônica atrás do painel, menor que ele: de frente não aparece, de lado dá a espessura real.
  const back = new THREE.Mesh(keep(chamferedSlab(width * 0.55, height * 0.55, 0.1, 0.08, BEVEL)), body);
  back.position.z = -DEPTH / 2 - 0.045;
  const glass = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.04, height - 0.04)), display);
  glass.position.z = DEPTH / 2 + 0.003;
  const content = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.12, height - 0.12)), screen);
  content.position.z = DEPTH / 2 + 0.006;
  content.renderOrder = 3;

  // Coluna da direita do projeto em foco (motivo e fluxo), num plano próprio: só ela é redesenhada.
  const contentWidth = width - 0.12;
  const contentHeight = height - 0.12;
  const columnMaterial = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, visible: false }));
  const column = new THREE.Mesh(keep(new THREE.PlaneGeometry(contentWidth * PROJECT_COLUMN.w, contentHeight * PROJECT_COLUMN.h)), columnMaterial);
  column.position.set(
    contentWidth * (PROJECT_COLUMN.x + PROJECT_COLUMN.w / 2 - 0.5),
    contentHeight * (0.5 - PROJECT_COLUMN.y - PROJECT_COLUMN.h / 2),
    DEPTH / 2 + 0.007,
  );
  column.renderOrder = 4;

  const reflection = new THREE.Mesh(glass.geometry, createGlass(keep));
  reflection.position.z = DEPTH / 2 + 0.01;
  reflection.renderOrder = 5;

  // Haste e pé até a mesa.
  const drop = y - DESK.y;
  const neck = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.085, 0.1, drop - 0.1, 24)), metal);
  neck.scale.z = 0.45;
  neck.position.set(0, -drop / 2 - 0.05, -0.12);
  const foot = new THREE.Mesh(keep(chamferedSlab(0.95, 0.6, 0.035, 0.27, 0.01, 24)), metal);
  foot.rotation.x = -Math.PI / 2;
  foot.position.set(0, -drop + 0.0175, -0.04);
  for (const part of [shell, back, neck, foot]) part.castShadow = true;

  group.add(shell, back, glass, content, column, reflection, neck, foot);

  return {
    group,
    screen,
    /** O plano do conteúdo: recebe o raio do mouse e dá o lugar dos botões na janela. */
    content,

    /** Plano da coluna do projeto; só existe textura no mergulho. */
    column: columnMaterial,

    setPalette(palette: Palette) {
      body.color.set(palette.dark ? "#15171c" : "#23262d");
      display.color.set(palette.dark ? "#070d1f" : "#101a38");
    },

    /** `power`: 0 = tela apagada, 1 = acesa. */
    setLook(glow: number, power: number) {
      screen.opacity = columnMaterial.opacity = (0.85 + 0.15 * glow) * power;
    },
  };
}
