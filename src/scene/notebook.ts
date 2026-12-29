import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { lerp } from "./progress";
import type { Palette } from "./workspace-world";
import { keyboardKeys, KEYBOARD_UNITS } from "./keyboard-layout";
import { DESK, NOTEBOOK, PORT, STAND } from "./workspace-layout";

type Keep = <T extends { dispose: () => void }>(item: T) => T;

const LID_DEPTH = 0.045;
const BEVEL = 0.012;
const LID_CLOSED = Math.PI / 2;
/** Relativo à base, que já está inclinada no suporte. */
const LID_OPEN = NOTEBOOK.lidOpen - NOTEBOOK.tilt;
const KEY_HEIGHT = 0.014;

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

/** Caixa simples já posta no lugar, para entrar numa geometria única. */
export function block(width: number, height: number, depth: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(width, height, depth).translate(x, y, z);
}

/** Placa de cantos arredondados deitada (largura em x, profundidade em z, espessura em y). */
export function flat(width: number, depth: number, height: number, radius: number, x: number, y: number, z: number, bevel = 0) {
  return chamferedSlab(width, depth, height, radius, bevel, 8).rotateX(-Math.PI / 2).translate(x, y, z);
}

/** Junta peças paradas do mesmo material numa malha só (um desenho). */
export function merged(keep: Keep, material: THREE.Material, parts: THREE.BufferGeometry[]) {
  const flatParts = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const mesh = new THREE.Mesh(keep(mergeGeometries(flatParts)), material);
  for (const part of [...parts, ...flatParts]) part.dispose();
  return mesh;
}

/** As teclas de uma área (`width` x `depth`, centrada em x e z), numa malha instanciada. */
export function createKeys(keep: Keep, material: THREE.Material, width: number, depth: number) {
  const layout = keyboardKeys();
  const unit = { x: width / KEYBOARD_UNITS.width, z: depth / KEYBOARD_UNITS.depth };
  const geometry = keep(new THREE.BoxGeometry(1, KEY_HEIGHT, 1));
  const keys = new THREE.InstancedMesh(geometry, material, layout.length);
  const matrix = new THREE.Matrix4();
  layout.forEach((key, index) => {
    matrix.makeScale((key.w - 0.14) * unit.x, 1, (key.d - 0.14) * unit.z);
    matrix.setPosition(key.x * unit.x - width / 2, 0, key.z * unit.z - depth / 2);
    keys.setMatrixAt(index, matrix);
  });
  keep(keys);
  return keys;
}

/** Legendas das teclas num canvas só, para os dois teclados. */
export function legendTexture() {
  const element = document.createElement("canvas");
  element.width = 1024;
  element.height = Math.round((1024 * KEYBOARD_UNITS.depth) / KEYBOARD_UNITS.width);
  const context = element.getContext("2d");
  if (!context) throw new Error("canvas 2D indisponível");
  const unit = element.width / KEYBOARD_UNITS.width;
  context.fillStyle = "#c9d2ea";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const key of keyboardKeys()) {
    context.font = `500 ${Math.round(unit * (key.label.length > 1 ? 0.3 : 0.44))}px system-ui, sans-serif`;
    context.fillText(key.label, key.x * unit, key.z * unit);
  }
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Plano das legendas, logo acima das teclas. */
export function createLegends(keep: Keep, material: THREE.Material, width: number, depth: number) {
  const plane = new THREE.Mesh(keep(new THREE.PlaneGeometry(width, depth)), material);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = KEY_HEIGHT / 2 + 0.001;
  return plane;
}

/** Materiais da estação: o notebook os cria; teclado, mouse e cabos reaproveitam. */
export function createStationMaterials(keep: Keep) {
  const standard = (parameters: THREE.MeshStandardMaterialParameters) =>
    keep(new THREE.MeshStandardMaterial({ transparent: true, ...parameters }));
  return {
    aluminium: standard({ roughness: 0.38, metalness: 0.75 }),
    metal: standard({ color: "#9aa0a8", roughness: 0.35, metalness: 0.9 }),
    keys: standard({ roughness: 0.8, metalness: 0.1, envMapIntensity: 0.3 }),
    rubber: standard({ color: "#1a1c22", roughness: 0.7, metalness: 0, envMapIntensity: 0.4 }),
    plastic: standard({ roughness: 0.45, metalness: 0.15 }),
    legends: keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, visible: false })),
  };
}

export type StationMaterials = ReturnType<typeof createStationMaterials>;

/**
 * Notebook no suporte e tampo de mesa, modelados em código (sem arquivo de modelo). Corpo opaco e
 * fosco, para ler como objeto físico; a tela é um plano sem iluminação que recebe a textura em
 * `screen.map`.
 */
export function createNotebook(keep: Keep) {
  const group = new THREE.Group();
  const { width, height, depth, thickness, hingeY, hingeZ, tilt, screenWidth, screenHeight, lidY, lidClosedY } = NOTEBOOK;
  const materials = createStationMaterials(keep);
  const { aluminium, keys, rubber, legends } = materials;

  const desk = keep(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.05, envMapIntensity: 0.25, transparent: true }));
  const display = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }));
  const screen = keep(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, visible: false }));
  const glass = createGlass(keep);
  const lens = keep(new THREE.MeshBasicMaterial({ color: "#2b6f8a", toneMapped: false, transparent: true }));

  // Mesa: tampo fino sob o notebook.
  const top = new THREE.Mesh(keep(roundedSlab(DESK.width, DESK.depth, 0.08, 0.18)), desk);
  top.receiveShadow = true;
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, DESK.y - 0.04, DESK.z);

  // Base: origem na dobradiça, tampo em y = 0, avançando para o observador.
  const laptop = new THREE.Group();
  laptop.position.set(0, hingeY, hingeZ);
  laptop.rotation.x = tilt;
  group.add(laptop);

  const base = new THREE.Mesh(keep(chamferedSlab(width, depth, thickness, 0.1, BEVEL)), aluminium);
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -thickness / 2, depth / 2);
  laptop.add(base);

  const keyArea = { width: 1.9, depth: 0.72, z: 0.52 };
  const keyboard = createKeys(keep, keys, keyArea.width, keyArea.depth);
  keyboard.position.set(0, KEY_HEIGHT / 2, keyArea.z);
  const captions = createLegends(keep, legends, keyArea.width, keyArea.depth);
  captions.position.set(0, KEY_HEIGHT + 0.001, keyArea.z);
  laptop.add(keyboard, captions);

  // Rebaixos escuros: poço do teclado, friso do trackpad, alto-falantes, abertura da tampa e portas.
  const half = width / 2;
  const holes: THREE.BufferGeometry[] = [
    flat(keyArea.width + 0.05, keyArea.depth + 0.04, 0.004, 0.03, 0, 0.001, keyArea.z),
    flat(0.78, 0.48, 0.003, 0.04, 0, 0.001, 1.19),
    flat(0.3, 0.035, 0.004, 0.015, 0, 0, depth - 0.02),
  ];
  for (const x of [-1.03, 1.03]) {
    for (let row = 0; row < 22; row++) {
      for (let column = -1; column <= 1; column++) holes.push(block(0.012, 0.003, 0.012, x + column * 0.028, 0.001, 0.19 + row * 0.031));
    }
  }
  for (const side of [-1, 1]) {
    for (const [z, length] of [[PORT.z, 0.13], [PORT.z + 0.2, 0.08], [PORT.z + 0.33, 0.08]] as const) {
      holes.push(block(0.006, 0.032, length, side * (half + 0.001), -thickness / 2, z));
    }
  }
  laptop.add(merged(keep, keys, holes));
  const trackpad = new THREE.Mesh(keep(flat(0.75, 0.45, 0.003, 0.03, 0, 0.003, 1.19)), aluminium);
  laptop.add(trackpad);

  // Dobradiça inteiriça, que fecha o vão entre a base e a tampa, e pés de borracha.
  const barrel = new THREE.CylinderGeometry(0.03, 0.03, width - 0.3, 20).rotateZ(Math.PI / 2).translate(0, 0.004, 0.008);
  laptop.add(merged(keep, aluminium, [barrel]));
  const feet = [-1.02, 1.02].flatMap((x) => [0.12, depth - 0.07].map((z) => new THREE.CylinderGeometry(0.035, 0.03, 0.022, 16).translate(x, -thickness - 0.009, z)));
  laptop.add(merged(keep, rubber, feet));

  // Tampa: gira em torno da dobradiça, com webcam na moldura de cima.
  const lid = new THREE.Group();
  lid.position.y = lidY;
  const shell = new THREE.Mesh(keep(chamferedSlab(width, height, LID_DEPTH, 0.08, BEVEL)), aluminium);
  shell.position.y = height / 2;
  const front = LID_DEPTH / 2;
  const glassPlane = new THREE.Mesh(keep(new THREE.PlaneGeometry(width - 0.04, height - 0.04)), display);
  glassPlane.position.set(0, height / 2, front + 0.002);
  const content = new THREE.Mesh(keep(new THREE.PlaneGeometry(screenWidth, screenHeight)), screen);
  content.position.set(0, height / 2 - 0.012, front + 0.004);
  content.renderOrder = 3;
  const reflection = new THREE.Mesh(glassPlane.geometry, glass);
  reflection.position.set(0, height / 2, front + 0.006);
  reflection.renderOrder = 4;
  const webcam = new THREE.Mesh(keep(new THREE.CircleGeometry(0.02, 20)), rubber);
  webcam.position.set(0, height - 0.04, front + 0.008);
  const eye = new THREE.Mesh(keep(new THREE.CircleGeometry(0.008, 16)), lens);
  eye.position.set(0, height - 0.04, front + 0.009);
  const led = new THREE.Mesh(keep(new THREE.CircleGeometry(0.006, 12)), lens);
  led.position.set(0.06, height - 0.04, front + 0.008);
  lid.add(shell, glassPlane, content, reflection, webcam, eye, led);
  laptop.add(lid);

  // Suporte: chapa na mesa, braços até a base, travessa e travas que seguram a frente.
  const floor = DESK.y;
  /** Ponto logo abaixo da base, a `z` da dobradiça, em coordenadas do conjunto. */
  const under = (z: number) => {
    const drop = thickness + 0.03;
    return { y: hingeY - z * Math.sin(tilt) - drop * Math.cos(tilt), z: hingeZ + z * Math.cos(tilt) - drop * Math.sin(tilt) };
  };
  /** Barra reta entre dois pontos do plano lateral. */
  const arm = (x: number, from: { y: number; z: number }, to: { y: number; z: number }) => {
    const [dy, dz] = [to.y - from.y, to.z - from.z];
    return new THREE.BoxGeometry(STAND.armWidth, 0.055, Math.hypot(dy, dz))
      .rotateX(-Math.atan2(dy, dz))
      .translate(x, (from.y + to.y) / 2, (from.z + to.z) / 2);
  };
  const plate = under(0.9);
  const stand: THREE.BufferGeometry[] = [
    flat(STAND.width, STAND.front - STAND.back, STAND.height, 0.08, 0, floor + STAND.height / 2, (STAND.front + STAND.back) / 2, 0.008),
    block(STAND.armX * 2, 0.07, 0.05, 0, under(STAND.armFrontZ).y - 0.05, under(STAND.armFrontZ).z - 0.05),
    block(1.7, 0.035, 0.9, 0, 0, 0).rotateX(tilt).translate(0, plate.y, plate.z),
  ];
  for (const x of [-STAND.armX, STAND.armX]) {
    stand.push(arm(x, { y: floor + 0.03, z: STAND.front - 0.06 }, under(STAND.armFrontZ)));
    stand.push(arm(x, { y: floor + 0.03, z: STAND.back + 0.2 }, under(STAND.armBackZ)));
    // Trava na frente da base, segurando o notebook.
    stand.push(block(0.2, 0.15, 0.04, x, -thickness / 2 - 0.015, depth + 0.025).rotateX(tilt).translate(0, hingeY, hingeZ));
  }
  const silver = keep(new THREE.MeshStandardMaterial({ color: "#d3d8e2", roughness: 0.3, metalness: 0.65, transparent: true }));
  const support = merged(keep, silver, stand);
  group.add(support);

  const casters = [base, shell, support];
  for (const part of casters) part.castShadow = true;

  return {
    group,
    screen,
    materials,
    /** Tampo em código: sai de cena quando o modelo da mesa chega. */
    deskTop: top,

    setLid(open: number) {
      lid.rotation.x = lerp(LID_CLOSED, LID_OPEN, open);
      lid.position.y = lerp(lidClosedY, lidY, open);
    },

    setPalette(palette: Palette) {
      aluminium.color.set(palette.dark ? "#666d7c" : "#b4bccb");
      keys.color.set(palette.dark ? "#14161c" : "#2c313c");
      materials.plastic.color.set(palette.dark ? "#2a2e38" : "#3a404d");
      desk.color.set(palette.dark ? "#161c2c" : "#dfe6f2");
      display.color.set(palette.dark ? "#070d1f" : "#101a38");
    },

    /** O material transparente ainda projetaria a sombra inteira enquanto o notebook some. */
    setCastShadow(on: boolean) {
      for (const part of casters) part.castShadow = on;
    },

    /** `power`: 0 = tela apagada, 1 = acesa. `presence`: 0 = fora de cena, 1 = inteiro. */
    setLook(glow: number, power: number, presence: number) {
      group.visible = presence > 0;
      for (const material of [...Object.values(materials), silver, display, lens]) material.opacity = presence;
      glass.opacity = GLASS_OPACITY * presence;
      screen.opacity = (0.85 + 0.15 * glow) * power * presence;
    },
  };
}
