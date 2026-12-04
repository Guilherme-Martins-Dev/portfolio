import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import type { WorldState } from "./chapters/chapters";
import { lerpVec3 } from "./progress";
import { dashboardTexture, interfaceTexture, labelTexture, logoTexture, type DashboardVariant } from "./textures";
import { buildModules, PLATFORM, type WorkspacePanel } from "./workspace-layout";

/**
 * O mundo 3D do Digital Workspace, fora do React: dono de todas as geometrias, materiais e
 * texturas, e o único lugar que muta objetos Three.js. O componente só chama `update` no
 * useFrame e `dispose` ao desmontar. Três camadas, uma por direção do documento de P06:
 * - Digital Workspace: tela central de vidro e janelas de interface em volta;
 * - Tech Ecosystem: placas 3D grossas, chanfradas, com o logo oficial (ou o nome) de cada tecnologia;
 * - Interactive Tech Interface: plataforma com grade e módulos que sobem e descem com o scroll.
 */
export type Palette = {
  dark: boolean;
  cyan: THREE.Color;
  purple: THREE.Color;
  /** Cor dos logos e nomes. */
  ink: THREE.Color;
  glass: THREE.Color;
  glassOpacity: number;
};

export type FrameInput = WorldState & {
  /** Entrada das placas ao montar, 0 → 1 (já suavizada). */
  enter: number;
  /** Cursor normalizado, -1 a 1 (já suavizado). */
  pointerX: number;
  pointerY: number;
};

const THIN = 0.05;
const TILE_DEPTH = 0.2;
const TILE_BEVEL = 0.035;
const DASHBOARDS: readonly DashboardVariant[] = ["bars", "line", "ring"];

function roundedShape(width: number, height: number) {
  const radius = Math.min(width, height) * 0.09;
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
  return shape;
}

/** Vidro fino (tela, janelas) ou bloco grosso e chanfrado (tecnologia), centrado na origem. */
function slabGeometry(width: number, height: number, thick: boolean) {
  const depth = thick ? TILE_DEPTH : THIN;
  const geometry = new THREE.ExtrudeGeometry(roundedShape(width, height), {
    depth,
    bevelEnabled: thick,
    bevelThickness: TILE_BEVEL,
    bevelSize: TILE_BEVEL,
    bevelSegments: 3,
    curveSegments: 6,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function frontOf(thick: boolean) {
  return (thick ? TILE_DEPTH / 2 + TILE_BEVEL : THIN / 2) + 0.004;
}

function gridGeometry(width: number, depth: number, step: number) {
  const points: number[] = [];
  for (let x = -width / 2; x <= width / 2 + 1e-6; x += step) points.push(x, 0, -depth / 2, x, 0, depth / 2);
  for (let z = -depth / 2; z <= depth / 2 + 1e-6; z += step) points.push(-width / 2, 0, z, width / 2, 0, z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

type Slot = {
  panel: WorkspacePanel;
  group: THREE.Group;
  face?: THREE.MeshBasicMaterial;
};

type Module = { mesh: THREE.Mesh; edges: THREE.LineSegments; height: number };

export type WorkspaceWorld = ReturnType<typeof createWorkspaceWorld>;

export function createWorkspaceWorld(panels: readonly WorkspacePanel[]) {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  // Materiais compartilhados. Vidro fino translúcido; blocos das tecnologias mais densos e com
  // verniz (clearcoat), para lerem como objetos físicos, não como adesivos.
  const glass = keep(
    new THREE.MeshPhysicalMaterial({
      transparent: true,
      depthWrite: false,
      roughness: 0.16,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.1,
      side: THREE.DoubleSide,
    }),
  );
  const block = keep(
    new THREE.MeshPhysicalMaterial({
      transparent: true,
      roughness: 0.22,
      metalness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
      sheen: 0.4,
    }),
  );
  const edge = keep(new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  const grid = keep(new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  const tint = new THREE.Color();

  root.add(new THREE.AmbientLight(0xffffff, 0.45));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(3, 5, 6);
  root.add(key);

  // --- Digital Workspace + Tech Ecosystem: placas ---
  const geometries = new Map<string, { body: THREE.BufferGeometry; edges: THREE.EdgesGeometry }>();
  const slots: Slot[] = panels.map((panel) => {
    const thick = panel.kind === "tech";
    const cacheKey = `${panel.size.join("x")}-${thick}`;
    let shared = geometries.get(cacheKey);
    if (!shared) {
      const body = keep(slabGeometry(...panel.size, thick));
      shared = { body, edges: keep(new THREE.EdgesGeometry(body, 40)) };
      geometries.set(cacheKey, shared);
    }

    const group = new THREE.Group();
    group.position.set(...panel.stack);
    group.rotation.set(...panel.rotation);

    const body = new THREE.Mesh(shared.body, thick ? block : glass);
    body.renderOrder = 1;
    const outline = new THREE.LineSegments(shared.edges, edge);
    outline.renderOrder = 2;
    group.add(body, outline);

    const [width, height] = panel.size;
    const faceSize: [number, number] = thick ? [width * 0.62, width * 0.62] : [width * 0.94, height * 0.94];
    const plane = keep(new THREE.PlaneGeometry(...faceSize));
    const face = keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, visible: false }));
    const faceMesh = new THREE.Mesh(plane, face);
    faceMesh.position.z = frontOf(thick);
    faceMesh.renderOrder = 3;
    group.add(faceMesh);

    root.add(group);
    return { panel, group, face };
  });

  // --- Interactive Tech Interface: plataforma e módulos ---
  const platform = new THREE.Group();
  platform.position.y = PLATFORM.y;
  const base = new THREE.Mesh(keep(slabGeometry(PLATFORM.width, PLATFORM.depth, false)), glass);
  base.rotation.x = -Math.PI / 2;
  base.renderOrder = 0;
  const baseEdges = new THREE.LineSegments(keep(new THREE.EdgesGeometry(base.geometry, 40)), edge);
  baseEdges.rotation.x = -Math.PI / 2;
  const lines = new THREE.LineSegments(keep(gridGeometry(PLATFORM.width - 0.4, PLATFORM.depth - 0.4, 0.5)), grid);
  lines.position.y = THIN / 2 + 0.002;
  platform.add(base, baseEdges, lines);

  const cube = keep(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const cubeEdges = keep(new THREE.EdgesGeometry(cube));
  const modules: Module[] = buildModules().map((item) => {
    const mesh = new THREE.Mesh(cube, block);
    mesh.position.set(item.x, THIN / 2, item.z);
    mesh.scale.set(item.size, item.height, item.size);
    const edges = new THREE.LineSegments(cubeEdges, edge);
    edges.position.copy(mesh.position);
    edges.scale.copy(mesh.scale);
    platform.add(mesh, edges);
    return { mesh, edges, height: item.height };
  });
  root.add(platform);

  let palette: Palette | null = null;
  let disposed = false;

  return {
    root,

    /** Reflexos: um ambiente de estúdio gerado uma vez (PMREM), sem arquivo HDR. */
    attachEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
      const generator = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      const environment = generator.fromScene(room, 0.04).texture;
      scene.environment = environment;
      room.dispose();
      generator.dispose();
      return () => {
        if (scene.environment === environment) scene.environment = null;
        environment.dispose();
      };
    },

    /** Desenha as faces: logos (assíncronos), nomes e telas. `onReady` pede um quadro. */
    loadFaces(fontFamily: string, onReady: () => void) {
      let dashboard = 0;
      slots.forEach(({ panel, face }, index) => {
        if (!face) return;
        const attach = (texture: THREE.Texture) => {
          if (disposed) return texture.dispose();
          face.map = keep(texture);
          face.visible = true;
          face.needsUpdate = true;
          onReady();
        };
        if (panel.logo) logoTexture(panel.logo).then(attach, () => undefined); // Sem o logo, fica o bloco.
        else if (panel.label) attach(labelTexture(panel.label, fontFamily));
        else if (panel.kind === "screen") attach(interfaceTexture(index + 1, true));
        else attach(dashboardTexture(DASHBOARDS[dashboard++ % DASHBOARDS.length], index + 1));
      });
    },

    setPalette(next: Palette) {
      palette = next;
      glass.color.copy(next.glass);
      block.color.copy(next.glass);
      block.sheenColor.copy(next.cyan);
      for (const { panel, face } of slots) if (face && panel.kind === "tech") face.color.copy(next.ink);
    },

    update(input: FrameInput) {
      const spread = input.spread * input.enter;
      for (const { panel, group } of slots) group.position.set(...lerpVec3(panel.stack, panel.home, spread));

      root.rotation.y = input.turn + input.pointerX * 0.12;
      root.rotation.x = input.pointerY * 0.06;

      const lift = (0.12 + 0.88 * input.build) * input.enter;
      for (const item of modules) {
        const height = Math.max(0.02, item.height * lift);
        item.mesh.scale.y = height;
        item.edges.scale.y = height;
      }

      if (!palette) return;
      tint.copy(palette.cyan).lerp(palette.purple, input.hue);
      edge.color.copy(tint);
      edge.opacity = (palette.dark ? 0.35 + 0.6 * input.glow : 0.3 + 0.5 * input.glow) * input.enter;
      grid.color.copy(tint);
      grid.opacity = (palette.dark ? 0.18 : 0.22) * input.enter;
      glass.opacity = palette.glassOpacity * input.enter;
      block.opacity = Math.min(1, palette.glassOpacity + 0.3) * input.enter;
      for (const { panel, face } of slots) {
        if (!face) continue;
        if (panel.kind !== "tech") face.color.copy(tint);
        face.opacity = (panel.kind === "tech" ? 0.75 + 0.25 * input.glow : 0.25 + 0.4 * input.glow) * input.enter;
      }
    },

    dispose() {
      disposed = true;
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
