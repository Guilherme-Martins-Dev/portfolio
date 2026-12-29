import * as THREE from "three";

import type { Vec3, WorldState } from "./chapters/chapters";
import type { IntroState } from "./intro";
import { createMonitor } from "./monitor";
import { createNotebook, legendTexture, roundedSlab } from "./notebook";
import { createStation } from "./station";
import { disposeModel, loadModels, type ModelLoader } from "./models";
import { notebookPresence } from "./dive";
import { damp, lerp, lerpVec3 } from "./progress";
import { buttonRects, type ProjectScreen, type ScreenButton } from "./project-screen";
import type { Screens } from "./screen-content";
import { columnSize, drawColumn, type ColumnScene } from "./project-loaders";
import { editorTexture, panelTexture, PROJECT_WIDTH, projectTexture, toTexture } from "./screen-texture";
import { createCastShadow, createShadows } from "./shadow";
import { createStudio } from "./studio";
import { labelTexture, logoTexture } from "./textures";
import { DESK, DOCK, KEYBOARD, MONITOR, MOUSE, NOTEBOOK, ROOT_TILT, type WorkspacePanel } from "./workspace-layout";

/**
 * O mundo 3D do Digital Workspace, fora do React: dono de todas as geometrias, materiais e
 * texturas, e o único lugar que muta objetos Three.js. O componente só chama `update` no
 * useFrame e `dispose` ao desmontar. Três camadas, uma por direção do documento de P06:
 * - Digital Workspace: mesa, notebook no suporte (`notebook.ts`), teclado, mouse e cabos (`station.ts`), monitor (`monitor.ts`), luz e sombra;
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
  /** Fases da entrada ao montar: tampa, luzes e placas. */
  intro: IntroState;
  /** Segundos desde o quadro anterior: as placas do projeto entram e saem com ele. */
  dt: number;
  /** Cursor normalizado, -1 a 1 (já suavizado). */
  pointerX: number;
  pointerY: number;
};

const TILE_DEPTH = 0.14;
const TILE_BEVEL = 0.03;
const FRONT = TILE_DEPTH / 2 + TILE_BEVEL + 0.004;
/** Cabeça da luminária, de onde sai a luz quente. */
const LAMP_LIGHT = [2.55, 1.3, -0.55] as const;
const LAMP_TARGET = [1.9, DESK.y, 0.5] as const;
/** Luz principal, a única que projeta sombra: alta, do lado da janela do ambiente (`studio.ts`). */
const KEY_LIGHT = [-3.5, 6, 4] as const;

type Slot = {
  panel: WorkspacePanel;
  group: THREE.Group;
  body: THREE.Mesh;
  outline: THREE.LineSegments;
  face: THREE.MeshBasicMaterial;
  /** Tecnologia do projeto em foco: continua visível no mergulho. */
  highlighted: boolean;
  /** 0 a 1: quanto a placa já entrou ao lado do monitor. */
  lit: number;
  seatX: number;
};

/** Tempos das placas do projeto ao lado do monitor, em segundos. */
const TILE_IN = 0.22;
const TILE_OUT = 0.16;
const CACHE_SIZE = 4;
const COMPACT_SCALE = 1.25;
const MONITOR_ASPECT = (MONITOR.width - 0.12) / (MONITOR.height - 0.12);

export type WorkspaceWorld = ReturnType<typeof createWorkspaceWorld>;

export function createWorkspaceWorld(panels: readonly WorkspacePanel[]) {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  // Blocos foscos e baratos de compilar, para as tecnologias lerem como objetos.
  const block = keep(new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, metalness: 0.15, envMapIntensity: 0.55 }));
  const edge = keep(new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  // Irmãos dos dois acima, para as placas fora do projeto em foco se apagarem no mergulho.
  const blockAside = keep(block.clone());
  const edgeAside = keep(edge.clone());
  const tint = new THREE.Color();

  // Luz: ambiente e principal do tema, quente da luminária, contraluz ciano e roxo e o brilho das telas.
  const ambient = new THREE.AmbientLight(0xffffff, 0.4);
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(...KEY_LIGHT);
  key.target.position.set(0, DESK.y, 0);
  const lamp = new THREE.SpotLight("#ffb46a", 0, 9, 1.05, 0.8, 1.6);
  lamp.position.set(...LAMP_LIGHT);
  lamp.target.position.set(...LAMP_TARGET);
  const rimCyan = new THREE.DirectionalLight("#00e5ff", 0);
  rimCyan.position.set(-6, 2, -4);
  const rimPurple = new THREE.DirectionalLight("#a66be0", 0);
  rimPurple.position.set(6, 1, -3);
  const screens = new THREE.PointLight("#6fd8ff", 0, 4.5, 1.8);
  screens.position.set(0, -0.2, 1.1);
  root.add(ambient, key, key.target, lamp, lamp.target, rimCyan, rimPurple, screens);

  // --- Tech Ecosystem: placas ao fundo ---
  const geometries = new Map<string, { body: THREE.BufferGeometry; edges: THREE.EdgesGeometry }>();
  const slots: Slot[] = panels.map((panel) => {
    const [width, height] = panel.size;
    const cacheKey = panel.size.join("x");
    let shared = geometries.get(cacheKey);
    if (!shared) {
      const body = keep(roundedSlab(width, height, TILE_DEPTH, Math.min(width, height) * 0.12, TILE_BEVEL));
      shared = { body, edges: keep(new THREE.EdgesGeometry(body, 40)) };
      geometries.set(cacheKey, shared);
    }

    const group = new THREE.Group();
    group.position.set(...panel.stack);
    group.rotation.set(...panel.rotation);

    const body = new THREE.Mesh(shared.body, block);
    body.renderOrder = 1;
    const outline = new THREE.LineSegments(shared.edges, edge);
    outline.renderOrder = 2;
    group.add(body, outline);

    // O nome escrito ocupa mais da placa que o logo, para continuar legível.
    const side = width * (panel.logo ? 0.62 : 0.96);
    const plane = keep(new THREE.PlaneGeometry(side, side));
    const face = keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, visible: false }));
    const faceMesh = new THREE.Mesh(plane, face);
    faceMesh.position.z = FRONT;
    faceMesh.renderOrder = 3;
    group.add(faceMesh);

    root.add(group);
    return { panel, group, body, outline, face, highlighted: false, lit: 0, seatX: DOCK.x };
  });

  // --- Digital Workspace: mesa, notebook, monitor e sombras ---
  const notebook = createNotebook(keep);
  notebook.group.position.x = NOTEBOOK.x;
  notebook.group.rotation.y = NOTEBOOK.yaw;
  const station = createStation(keep, notebook.materials);
  const monitor = createMonitor(keep);
  // Manchas de contato: as três primeiras somem junto com a estação.
  const shadows = createShadows(keep, [
    { x: NOTEBOOK.x, y: DESK.y, z: NOTEBOOK.hingeZ + NOTEBOOK.depth / 2, width: NOTEBOOK.width * 1.15, depth: NOTEBOOK.depth * 1.2 },
    { x: KEYBOARD.x, y: DESK.y, z: KEYBOARD.z, width: KEYBOARD.width * 1.25, depth: KEYBOARD.depth * 1.6 },
    { x: MOUSE.x, y: DESK.y, z: MOUSE.z, width: MOUSE.width * 1.8, depth: MOUSE.depth * 1.5 },
    { x: MONITOR.position[0], y: DESK.y, z: MONITOR.position[2], width: 1.7, depth: 1.1 },
    { x: 3.1, y: DESK.y, z: -0.7, width: 0.9, depth: 0.9 },
    { x: -3.4, y: DESK.y, z: 0.25, width: 0.8, depth: 0.8 },
  ]);
  root.add(notebook.deskTop, notebook.group, station.group, monitor.group, shadows.group);

  // Sombra real das peças sobre a mesa; some se a máquina não acompanhar.
  const cast = createCastShadow(key, root);

  let palette: Palette | null = null;
  let stage: THREE.Scene | null = null;
  const reflect = () => {
    if (stage && palette) stage.environmentIntensity = palette.dark ? 0.8 : 1;
  };
  const cache = new Map<string, THREE.CanvasTexture>();
  const cached = (map: THREE.Texture | null) => [...cache.values()].some((texture) => texture === map);
  let column: { context: CanvasRenderingContext2D; texture: THREE.CanvasTexture; size: { w: number; h: number } } | null = null;
  const swapMap = (material: THREE.MeshBasicMaterial, texture: THREE.Texture) => {
    if (!cached(material.map)) material.map?.dispose();
    material.map = texture;
    material.visible = true;
    material.needsUpdate = true;
  };
  let disposed = false;
  let isCompact = false;
  // Intensidades do tema, antes de a entrada acender as luzes.
  let lampPower = 0;
  let screensPower = 0;

  return {
    root,

    /** Reflexos: um ambiente de estúdio gerado uma vez (PMREM), sem arquivo HDR. */
    attachEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
      const generator = new THREE.PMREMGenerator(renderer);
      const studio = createStudio();
      const environment = generator.fromScene(studio.scene, 0.04).texture;
      scene.environment = environment;
      stage = scene;
      cast.attach(renderer);
      reflect();
      studio.dispose();
      generator.dispose();
      return () => {
        if (scene.environment === environment) scene.environment = null;
        environment.dispose();
      };
    },

    /** Escreve o conteúdo nas duas telas; a textura anterior é liberada na troca. */
    showScreens({ notebook: code, monitor: panel }: Screens, fontFamily: string) {
      if (disposed) return;
      swapMap(notebook.screen, editorTexture(code, NOTEBOOK.screenWidth / NOTEBOOK.screenHeight));
      swapMap(monitor.screen, panelTexture(panel, MONITOR_ASPECT, fontFamily));
      monitor.column.visible = false;
    },

    /**
     * Mergulho: o projeto em foco no monitor, com um botão por link do card. As últimas telas ficam em
     * cache (projeto, idioma, botão aceso e links), para ir e voltar não desenhar nem subir textura.
     */
    showProject(key: string, project: ProjectScreen, buttons: readonly ScreenButton[], hovered: number | null, fontFamily: string) {
      if (disposed) return;
      const texture = cache.get(key) ?? projectTexture(project, buttons, hovered, MONITOR_ASPECT, fontFamily);
      cache.delete(key);
      cache.set(key, texture);
      if (monitor.screen.map !== texture) {
        if (!cached(monitor.screen.map)) monitor.screen.map?.dispose();
        monitor.screen.map = texture;
        monitor.screen.visible = true;
        monitor.screen.needsUpdate = true;
      }
      for (const [old, stale] of cache) {
        if (cache.size <= CACHE_SIZE) break;
        cache.delete(old);
        stale.dispose();
      }
      for (const slot of slots) slot.highlighted = project.techIds.includes(slot.panel.techId);
    },

    /** Coluna da direita no instante `t` do carregamento; o canvas nasce no primeiro mergulho. */
    showColumn(scene: ColumnScene, t: number) {
      if (disposed) return;
      if (!column) {
        const element = document.createElement("canvas");
        const size = columnSize(PROJECT_WIDTH, MONITOR_ASPECT);
        element.width = size.w;
        element.height = size.h;
        const context = element.getContext("2d");
        if (!context) return;
        const texture = keep(toTexture(element));
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        column = { context, texture, size };
      }
      drawColumn(column.context, column.size, scene, t);
      column.texture.needsUpdate = true;
      if (monitor.column.map !== column.texture) {
        monitor.column.map = column.texture;
        monitor.column.needsUpdate = true;
      }
      monitor.column.visible = true;
    },

    /** Telas em cache deixam de valer (a fonte do site chegou). */
    forgetProjects() {
      for (const texture of cache.values()) texture.dispose();
      cache.clear();
    },

    /** Ponto do monitor atingido pelo raio, em frações da tela (origem no alto, à esquerda). */
    screenUv(raycaster: THREE.Raycaster) {
      const uv = raycaster.intersectObject(monitor.content, false)[0]?.uv;
      return uv ? { u: uv.x, v: 1 - uv.y } : null;
    },

    /** Centro de cada botão da tela, em frações da janela. */
    buttonPoints(count: number, camera: THREE.Camera) {
      return buttonRects(count).map(({ x, y, w, h }) => {
        const point = new THREE.Vector3((x + w / 2 - 0.5) * (MONITOR.width - 0.12), (0.5 - y - h / 2) * (MONITOR.height - 0.12), 0);
        monitor.content.localToWorld(point).project(camera);
        return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
      });
    },

    /** Desenha as faces das placas: logos (assíncronos) e nomes. `onReady` pede um quadro. */
    loadFaces(fontFamily: string, onReady: () => void) {
      // Legendas das teclas: detalhe fino, desenhado quando a página estiver ociosa.
      const legends = () => {
        if (disposed || notebook.materials.legends.map) return;
        notebook.materials.legends.map = keep(legendTexture());
        notebook.materials.legends.visible = true;
        notebook.materials.legends.needsUpdate = true;
        onReady();
      };
      // O Safari não tem `requestIdleCallback`.
      if (window.requestIdleCallback) window.requestIdleCallback(legends, { timeout: 2000 });
      else window.setTimeout(legends, 500);
      const attachTo = (material: THREE.MeshBasicMaterial) => (texture: THREE.Texture) => {
        if (disposed) return texture.dispose();
        material.map = keep(texture);
        material.visible = true;
        material.needsUpdate = true;
        onReady();
      };
      for (const { panel, face } of slots) {
        const attach = attachTo(face);
        if (panel.logo) logoTexture(panel.logo).then(attach, () => undefined); // Sem o logo, fica o bloco.
        else if (panel.label) attach(labelTexture(panel.label, fontFamily));
      }
    },

    /** No celular: só o notebook no suporte, centrado e maior, sobre o tampo em código. */
    setCompact(compact: boolean) {
      const scale = compact ? COMPACT_SCALE : 1;
      notebook.group.position.set(compact ? 0 : NOTEBOOK.x, DESK.y * (1 - scale), 0);
      notebook.group.rotation.y = compact ? 0 : NOTEBOOK.yaw;
      notebook.group.scale.setScalar(scale);
      isCompact = compact;
      station.group.visible = !compact;
      monitor.group.visible = !compact;
      shadows.group.visible = !compact;
      cast.refresh();
    },

    /** Desliga a sombra real, a mais cara das luzes; ficam as manchas de contato. */
    dropCastShadow() {
      cast.drop();
    },

    /** Mesa, luminária e planta (nada no celular). Devolve o cancelamento do que ainda não chegou. */
    loadModels(width: number, onReady: () => void, onSettled: () => void, load?: ModelLoader) {
      return loadModels(
        width,
        (id, object) => {
          if (disposed || root.getObjectByName(id)) return disposeModel(object);
          object.name = id;
          object.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            child.castShadow = true;
            child.receiveShadow = id === "desk";
          });
          root.add(object);
          disposables.push({ dispose: () => disposeModel(object) });
          if (id === "desk") notebook.deskTop.visible = false;
          cast.refresh();
          onReady();
        },
        onSettled,
        load,
      );
    },

    setPalette(next: Palette) {
      palette = next;
      block.color.copy(next.glass);
      blockAside.color.copy(next.glass);
      notebook.setPalette(next);
      monitor.setPalette(next);
      // No claro, luz de dia vinda de um lado: o ambiente fica baixo para as peças terem contraste.
      ambient.intensity = next.dark ? 0.22 : 0.3;
      key.intensity = next.dark ? 0.8 : 2.4;
      key.color.set(next.dark ? "#b9c8ff" : "#fff6ea");
      lampPower = next.dark ? 14 : 7;
      rimCyan.intensity = next.dark ? 0.45 : 0.15;
      rimPurple.intensity = next.dark ? 0.45 : 0.15;
      screensPower = next.dark ? 3 : 1;
      reflect();
      for (const { face } of slots) face.color.copy(next.ink);
    },

    /** Aplica o estado do quadro. Devolve `true` enquanto uma placa ainda entra, sai ou troca de lugar. */
    update(input: FrameInput) {
      const { intro, dt } = input;
      const aside = 1 - input.focus;
      let seats = 0;
      let moving = false;
      slots.forEach((slot, index) => {
        const { panel, group, body, outline, highlighted } = slot;
        const seatX = highlighted ? DOCK.x - DOCK.gap * seats++ : slot.seatX;
        // Fora do mergulho não há troca a animar: a placa já nasce no lugar.
        const settle = input.focus === 0;
        slot.seatX = settle || slot.lit === 0 ? seatX : damp(slot.seatX, seatX, 14, dt);
        if (Math.abs(slot.seatX - seatX) < 0.002) slot.seatX = seatX;
        const goal = highlighted ? 1 : 0;
        const step = dt / (highlighted ? TILE_IN : TILE_OUT);
        slot.lit = settle ? goal : goal > slot.lit ? Math.min(1, slot.lit + step) : Math.max(0, slot.lit - step);
        if (slot.lit !== goal || slot.seatX !== seatX) moving = true;

        const kept = slot.lit > 0;
        const out = intro.tile(index, slots.length);
        // Antes de sair, a placa não existe: a pilha apareceria atrás da tampa ainda fechada.
        group.visible = out > 0 && (kept || aside > 0);
        body.material = kept ? block : blockAside;
        outline.material = kept ? edge : edgeAside;
        const place = lerpVec3(panel.stack, panel.home, input.spread * out);
        const dock = kept ? input.focus : 0;
        const seat: Vec3 = [slot.seatX, DESK.y + (panel.size[1] * DOCK.scale) / 2, DOCK.z];
        group.position.set(...lerpVec3(place, seat, dock));
        group.scale.setScalar(lerp(1, DOCK.scale * slot.lit, dock));
      });
      lamp.intensity = lampPower * intro.power;
      screens.intensity = screensPower * intro.power;

      root.rotation.y = input.turn + input.pointerX * 0.12 * aside;
      root.rotation.x = ROOT_TILT + input.pointerY * 0.04 * aside;
      notebook.setLid(input.lid * intro.lid);

      if (!palette) return;
      tint.copy(palette.cyan).lerp(palette.purple, input.hue);
      edge.color.copy(tint);
      edge.opacity = palette.dark ? 0.35 + 0.6 * input.glow : 0.3 + 0.5 * input.glow;
      edgeAside.color.copy(tint);
      edgeAside.opacity = edge.opacity * aside;
      const laptop = notebookPresence(input.focus);
      notebook.setLook(input.glow, intro.power, laptop);
      station.group.visible = laptop > 0 && !isCompact;
      monitor.setLook(input.glow, intro.power);
      // Com a sombra real, as manchas são só o contato com a mesa.
      const shade = (palette.dark ? 0.6 : 0.42) * (cast.active() ? 0.5 : 1);
      shadows.setOpacity((index) => (index < 3 ? shade * laptop : shade));
      cast.update(`${(input.lid * intro.lid).toFixed(3)}:${laptop > 0.5}`);
      notebook.setCastShadow(laptop > 0.5);
      station.setCastShadow(laptop > 0.5);
      block.opacity = Math.min(1, palette.glassOpacity + 0.3);
      blockAside.opacity = block.opacity * aside;
      for (const { face, lit } of slots) face.opacity = (0.7 + 0.25 * input.glow) * (lit > 0 ? 1 : aside);
      return moving;
    },

    dispose() {
      disposed = true;
      for (const screen of [notebook.screen, monitor.screen]) if (!cached(screen.map)) screen.map?.dispose();
      this.forgetProjects();
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
