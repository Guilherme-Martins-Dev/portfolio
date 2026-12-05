import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import type { WorldState } from "./chapters/chapters";
import { createNotebook, roundedSlab } from "./notebook";
import { disposeModel, loadModels, type ModelLoader } from "./models";
import { lerpVec3 } from "./progress";
import { dashboardTexture, interfaceTexture, labelTexture, logoTexture, type DashboardVariant } from "./textures";
import { ROOT_TILT, type WorkspacePanel } from "./workspace-layout";

/**
 * O mundo 3D do Digital Workspace, fora do React: dono de todas as geometrias, materiais e
 * texturas, e o único lugar que muta objetos Three.js. O componente só chama `update` no
 * useFrame e `dispose` ao desmontar. Três camadas, uma por direção do documento de P06:
 * - Digital Workspace: notebook sobre a mesa (`notebook.ts`) e janelas de interface em volta;
 * - Tech Ecosystem: placas 3D grossas, chanfradas, com o logo oficial (ou o nome) de cada tecnologia;
 * - Interactive Tech Interface: a tampa e as placas respondem ao scroll.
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

/** Vidro fino (janelas) ou bloco grosso e chanfrado (tecnologia), centrado na origem. */
function slabGeometry(width: number, height: number, thick: boolean) {
  const radius = Math.min(width, height) * 0.09;
  return roundedSlab(width, height, thick ? TILE_DEPTH : THIN, radius, thick ? TILE_BEVEL : 0);
}

function frontOf(thick: boolean) {
  return (thick ? TILE_DEPTH / 2 + TILE_BEVEL : THIN / 2) + 0.004;
}

type Slot = {
  panel: WorkspacePanel;
  group: THREE.Group;
  face?: THREE.MeshBasicMaterial;
};

export type WorkspaceWorld = ReturnType<typeof createWorkspaceWorld>;

export function createWorkspaceWorld(panels: readonly WorkspacePanel[]) {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  // Materiais compartilhados, todos foscos e baratos de compilar: vidro fino translúcido nas
  // janelas; blocos mais densos nas tecnologias, para lerem como objetos, não como adesivos.
  const glass = keep(
    new THREE.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      metalness: 0,
      envMapIntensity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const block = keep(new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, metalness: 0.15, envMapIntensity: 0.55 }));
  const edge = keep(new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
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

  // --- Digital Workspace: notebook e mesa ---
  const notebook = createNotebook(keep);
  root.add(notebook.group);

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
      const attachTo = (material: THREE.MeshBasicMaterial) => (texture: THREE.Texture) => {
        if (disposed) return texture.dispose();
        material.map = keep(texture);
        material.visible = true;
        material.needsUpdate = true;
        onReady();
      };
      attachTo(notebook.screen)(interfaceTexture(1, true));
      slots.forEach(({ panel, face }, index) => {
        if (!face) return;
        const attach = attachTo(face);
        if (panel.logo) logoTexture(panel.logo).then(attach, () => undefined); // Sem o logo, fica o bloco.
        else if (panel.label) attach(labelTexture(panel.label, fontFamily));
        else attach(dashboardTexture(DASHBOARDS[dashboard++ % DASHBOARDS.length], index + 1));
      });
    },

    /** Mesa, luminária e planta (nada no celular). Devolve o cancelamento do que ainda não chegou. */
    loadModels(width: number, onReady: () => void, load?: ModelLoader) {
      return loadModels(
        width,
        (id, object) => {
          if (disposed || root.getObjectByName(id)) return disposeModel(object);
          object.name = id;
          root.add(object);
          disposables.push({ dispose: () => disposeModel(object) });
          if (id === "desk") notebook.deskTop.visible = false;
          onReady();
        },
        load,
      );
    },

    setPalette(next: Palette) {
      palette = next;
      glass.color.copy(next.glass);
      block.color.copy(next.glass);
      notebook.setPalette(next);
      for (const { panel, face } of slots) if (face && panel.kind === "tech") face.color.copy(next.ink);
    },

    update(input: FrameInput) {
      const spread = input.spread * input.enter;
      for (const { panel, group } of slots) group.position.set(...lerpVec3(panel.stack, panel.home, spread));

      root.rotation.y = input.turn + input.pointerX * 0.12;
      root.rotation.x = ROOT_TILT + input.pointerY * 0.04;
      notebook.setLid(input.lid * input.enter);


      if (!palette) return;
      tint.copy(palette.cyan).lerp(palette.purple, input.hue);
      edge.color.copy(tint);
      edge.opacity = (palette.dark ? 0.35 + 0.6 * input.glow : 0.3 + 0.5 * input.glow) * input.enter;
      notebook.setLook(tint, input.glow, input.enter);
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
