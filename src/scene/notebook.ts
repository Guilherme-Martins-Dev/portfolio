import * as THREE from "three";

import { lerp } from "./progress";
import type { Palette } from "./workspace-world";
import { DESK, NOTEBOOK } from "./workspace-layout";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const LID_DEPTH = 0.09;
const BEVEL = 0.015;
const LID_CLOSED = Math.PI / 2 - 0.03;
const LID_OPEN = -0.14;
const KEY_COLUMNS = 13;
const KEY_ROWS = 5;

/** Retângulo de cantos arredondados no plano XY, extrudado e centrado na origem. O chanfro soma-se às medidas. */
export function roundedSlab(width: number, height: number, depth: number, radius: number, bevel = 0, curveSegments = 6) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** Peça com chanfro cujas medidas finais são as pedidas. */
export const chamferedSlab = (width: number, height: number, depth: number, radius: number, bevel: number, curveSegments = 12) =>
  roundedSlab(width - 2 * bevel, height - 2 * bevel, depth - 2 * bevel, radius, bevel, curveSegments);

/** Força do reflexo: aparece no canto da tela sem atrapalhar o texto. */
const GLASS_OPACITY = 0.3;

/** Vidro de tela: só o reflexo do ambiente, somado por cima. O preto não apaga nada do que está atrás. */
export function createGlass(keep: Keep) {
  const glass = keep(
    new THREE.MeshStandardMaterial({
      color: "#000000",
      roughness: 0.12,
      metalness: 0,
      transparent: true,
      opacity: GLASS_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  // As luzes da cena ficam perto da tela e virariam pontos brancos sobre o texto: valem só os painéis do ambiente.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      "reflectedLight.directSpecular = vec3(0.0);\n#include <lights_fragment_end>",
    );
  };
  return glass;
}

/**
 * Notebook e tampo de mesa, modelados em código (sem arquivo de modelo). Corpo opaco e fosco, para ler
 * como objeto físico; a tela é um plano sem iluminação que recebe a textura em `screen.map`.
 */
export function createNotebook(keep: Keep) {
  const group = new THREE.Group();
  const { width, height, depth, thickness, hingeY } = NOTEBOOK;

  const body = keep(new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.75, transparent: true }));
  const keys = keep(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1, envMapIntensity: 0.3, transparent: true }));
  const desk = keep(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.05, envMapIntensity: 0.25, transparent: true }));
  const display = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }));
  const screen = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, visible: false }));
  const glass = createGlass(keep);

  // Mesa: tampo fino sob o notebook.
  const top = new THREE.Mesh(keep(roundedSlab(DESK.width, DESK.depth, 0.08, 0.18)), desk);
  top.receiveShadow = true;
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, DESK.y - 0.04, DESK.z);

  // Base: avança da dobradiça (z = 0) para o observador.
  const base = new THREE.Mesh(keep(chamferedSlab(width, depth, thickness, 0.12, BEVEL)), body);
  base.castShadow = true;
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, hingeY - thickness / 2, depth / 2);
  group.add(base);

  const keyWidth = (width - 0.4) / KEY_COLUMNS;
  const keyDepth = 0.2;
  const keyGeometry = keep(roundedSlab(keyWidth * 0.84, keyDepth * 0.8, 0.025, 0.03, 0, 4));
  keyGeometry.rotateX(-Math.PI / 2);
  const keyboard = new THREE.InstancedMesh(keyGeometry, keys, KEY_COLUMNS * KEY_ROWS);
  const matrix = new THREE.Matrix4();
  for (let row = 0; row < KEY_ROWS; row++) {
    for (let column = 0; column < KEY_COLUMNS; column++) {
      matrix.setPosition((column - (KEY_COLUMNS - 1) / 2) * keyWidth, hingeY + 0.012, 0.3 + row * keyDepth);
      keyboard.setMatrixAt(row * KEY_COLUMNS + column, matrix);
    }
  }
  keep(keyboard);
  group.add(keyboard);

  const trackpad = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.15, 0.65)), keys);
  trackpad.rotation.x = -Math.PI / 2;
  trackpad.position.set(0, hingeY + 0.003, depth - 0.45);
  group.add(trackpad);

  // Tampa: gira em torno da dobradiça.
  const lid = new THREE.Group();
  lid.position.y = hingeY;
  const shell = new THREE.Mesh(keep(chamferedSlab(width, height, LID_DEPTH, 0.12, BEVEL)), body);
  shell.castShadow = true;
  shell.position.y = height / 2;
  const glassPlane = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.18, height - 0.18)), display);
  glassPlane.position.set(0, height / 2, LID_DEPTH / 2 + 0.003);
  const content = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.26, height - 0.26)), screen);
  content.position.set(0, height / 2, LID_DEPTH / 2 + 0.006);
  content.renderOrder = 3;
  const reflection = new THREE.Mesh(glassPlane.geometry, glass);
  reflection.position.set(0, height / 2, LID_DEPTH / 2 + 0.009);
  reflection.renderOrder = 4;
  lid.add(shell, glassPlane, content, reflection);
  group.add(lid);

  return {
    group,
    screen,
    /** Tampo em código: sai de cena quando o modelo da mesa chega. */
    deskTop: top,

    setLid(open: number) {
      lid.rotation.x = lerp(LID_CLOSED, LID_OPEN, open);
    },

    setPalette(palette: Palette) {
      body.color.set(palette.dark ? "#666d7c" : "#b4bccb");
      keys.color.set(palette.dark ? "#14161c" : "#3c4350");
      desk.color.set(palette.dark ? "#161c2c" : "#dfe6f2");
      display.color.set(palette.dark ? "#070d1f" : "#101a38");
    },

    /** O material transparente ainda projetaria a sombra inteira enquanto o notebook some. */
    setCastShadow(on: boolean) {
      base.castShadow = on;
      shell.castShadow = on;
    },

    /** `power`: 0 = tela apagada, 1 = acesa. `presence`: 0 = fora de cena, 1 = inteiro. */
    setLook(glow: number, power: number, presence: number) {
      group.visible = presence > 0;
      for (const material of [body, keys, display]) material.opacity = presence;
      glass.opacity = GLASS_OPACITY * presence;
      screen.opacity = (0.85 + 0.15 * glow) * power * presence;
    },
  };
}

