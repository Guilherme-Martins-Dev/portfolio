"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import { useReducedMotion } from "@/motion/use-reduced-motion";
import { chapters, type CameraPose, type WorldState } from "./chapters/chapters";
import { pointerToOffset } from "./parallax";
import { loadLogo, paintPlate, TEXTURE_HEIGHT, TEXTURE_WIDTH } from "./plate-texture";
import { damp, lerp, lerpVec3, lerpWorld, poseFor, segmentState } from "./progress";
import { createQualityGovernor } from "./quality";
import { sceneScroll } from "./scroll-store";
import { usePausa } from "./usePausa";
import { useScrollProgress } from "./useScrollProgress";
import { PLATE_HEIGHT, PLATE_WIDTH, type Plate } from "./workspace-data";

declare global {
  interface Window {
    /** Quadros desenhados pela cena; os testes e2e usam para provar que, parada, ela não desenha. */
    __sceneFrames?: number;
    /** DPR atual escolhido pelo governador de qualidade. */
    __sceneDpr?: number;
  }
}

type Palette = { dark: boolean; edge: string; accent: string; glass: string; ink: string; font: string };

/** Cores dos tokens da marca (globals.css): ciano e roxo de texto validados para cada tema (D11). */
function readPalette(): Palette {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const dark = root.getAttribute("data-theme") === "dark";
  const token = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    dark,
    edge: dark ? token("--color-cyan-400", "#00e5ff") : token("--color-cyan-700", "#007a8c"),
    accent: dark ? token("--color-purple-400", "#a66be0") : token("--color-purple-600", "#7b2cbf"),
    glass: dark ? token("--color-cyan-400", "#00e5ff") : token("--color-navy-700", "#2a3a6e"),
    ink: dark ? token("--foreground", "#e6edf7") : token("--color-navy-950", "#0b132b"),
    font: `${token("--font-geist-mono", "")}, ui-monospace, monospace`.replace(/^, /, ""),
  };
}

/** Recursos 3D compartilhados por todas as placas: 2 geometrias e 3 materiais. */
function createShared() {
  const plane = new THREE.PlaneGeometry(PLATE_WIDTH, PLATE_HEIGHT);
  const edges = new THREE.EdgesGeometry(plane);
  const common = { transparent: true, depthWrite: false } as const;
  return {
    plane,
    edges,
    glass: new THREE.MeshBasicMaterial({ ...common, side: THREE.DoubleSide }),
    edge: new THREE.LineBasicMaterial(common),
    accent: new THREE.LineBasicMaterial(common),
  };
}
type Shared = ReturnType<typeof createShared>;

/** Arte de cada placa: um canvas 2D como textura, com material próprio. */
function createLabels(plates: readonly Plate[]) {
  return plates.map(() => {
    // Tamanho final antes de criar a textura: o WebGL2 aloca a textura imutável no 1º upload.
    const canvas = document.createElement("canvas");
    canvas.width = TEXTURE_WIDTH;
    canvas.height = TEXTURE_HEIGHT;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
    return { canvas, texture, material };
  });
}
type Labels = ReturnType<typeof createLabels>;

// As escritas nos materiais e objetos ficam fora do componente: são mutações imperativas do mundo
// Three.js, feitas em efeitos e no useFrame, nunca durante o render.
function applyPalette(shared: Shared, palette: Palette) {
  shared.glass.color.set(palette.glass);
  shared.edge.color.set(palette.edge);
  shared.accent.color.set(palette.accent);
  // Escuro: brilho aditivo sobre o azul-marinho. Claro: mistura normal, senão as placas somem no branco.
  const blending = palette.dark ? THREE.AdditiveBlending : THREE.NormalBlending;
  for (const material of [shared.glass, shared.edge, shared.accent]) {
    material.blending = blending;
    material.needsUpdate = true;
  }
}

async function paintLabels(labels: Labels, plates: readonly Plate[], palette: Palette, isCurrent: () => boolean) {
  await document.fonts?.ready;
  const logos = await Promise.all(plates.map((plate) => (plate.logo ? loadLogo(plate.logo) : null)));
  if (!isCurrent()) return;
  labels.forEach((label, index) => {
    paintPlate(label.canvas, { name: plates[index].name, logo: logos[index], color: palette.ink, font: palette.font });
    label.texture.needsUpdate = true;
  });
}

function applyWorld(
  shared: Shared,
  labels: Labels,
  desk: THREE.Group | null,
  nodes: (THREE.Group | null)[],
  plates: readonly Plate[],
  world: WorldState,
  value: number,
  dark: boolean,
) {
  const glow = world.glow * (dark ? 1 : 0.85);
  shared.glass.opacity = (dark ? 0.07 : 0.06) * glow;
  shared.edge.opacity = 0.55 * glow;
  shared.accent.opacity = 0.8 * glow;
  for (const label of labels) label.material.opacity = 0.9 * glow;

  if (desk) {
    desk.rotation.x = world.tilt;
    desk.rotation.y = value * 0.08;
  }
  plates.forEach((plate, index) => {
    const node = nodes[index];
    if (!node) return;
    const [x, y, z] = plate.position;
    node.position.set(x * world.spread, y, z * world.spread);
    node.rotation.y = plate.rotationY * world.spread;
  });
}

function applyCamera(
  camera: THREE.PerspectiveCamera,
  from: CameraPose,
  to: CameraPose,
  t: number,
  offset: { x: number; y: number },
) {
  const [px, py, pz] = lerpVec3(from.position, to.position, t);
  const [tx, ty, tz] = lerpVec3(from.target, to.target, t);
  camera.position.set(px + offset.x, py + offset.y, pz);
  camera.fov = lerp(from.fov, to.fov, t);
  camera.updateProjectionMatrix();
  camera.lookAt(tx, ty, tz);
}

/**
 * Digital Workspace (P06 revisada): placas de vidro com os logos das tecnologias, agrupadas por
 * área. Câmera e estado da mesa vêm do ledger de capítulos, interpolados pelo scroll; o cursor
 * dá um parallax leve. Só desenha quando algo muda (`frameloop="demand"`) e pausa fora da tela.
 */
export function WorkspaceScene({ onLost, route, plates }: { onLost: () => void; route: string; plates: Plate[] }) {
  const { camera, gl, invalidate, size, viewport, setDpr } = useThree();
  const desk = useRef<THREE.Group>(null);
  const nodes = useRef<(THREE.Group | null)[]>([]);
  const smooth = useRef(sceneScroll.get());
  const pointer = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const dark = useRef(true);

  // Qualidade adaptativa: baixa o DPR se os quadros desenhados durante o scroll ficarem lentos.
  const governor = useMemo(() => createQualityGovernor(viewport.initialDpr), [viewport.initialDpr]);

  // Sistema OU botão "Reduzir efeitos": a cena salta para o capítulo, sem deslizar nem parallax.
  const reducedMotion = useReducedMotion();
  useScrollProgress(reducedMotion, route);
  const paused = usePausa(gl.domElement, invalidate);

  const shared = useMemo(() => createShared(), []);
  const labels = useMemo(() => createLabels(plates), [plates]);

  useEffect(
    () => () => {
      shared.plane.dispose();
      shared.edges.dispose();
      shared.glass.dispose();
      shared.edge.dispose();
      shared.accent.dispose();
    },
    [shared],
  );
  useEffect(
    () => () => {
      for (const label of labels) {
        label.texture.dispose();
        label.material.dispose();
      }
    },
    [labels],
  );

  // Tema: cores dos tokens, mistura e arte das placas. Reage à troca de tema.
  useEffect(() => {
    let version = 0;
    const applyTheme = () => {
      const current = ++version;
      const palette = readPalette();
      dark.current = palette.dark;
      applyPalette(shared, palette);
      invalidate();
      void paintLabels(labels, plates, palette, () => current === version).then(() => invalidate());
    };
    applyTheme();
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => {
      version = -1;
      observer.disconnect();
    };
  }, [invalidate, labels, plates, shared]);

  // O scroll pede um frame; sem scroll (ou pausada), nenhum frame.
  useEffect(
    () =>
      sceneScroll.subscribe(() => {
        if (!paused.current) invalidate();
      }),
    [invalidate, paused],
  );

  // Parallax do cursor: só com mouse/trackpad e sem movimento reduzido.
  useEffect(() => {
    const state = pointer.current;
    state.targetX = 0;
    state.targetY = 0;
    if (reducedMotion || !window.matchMedia("(pointer: fine)").matches) {
      invalidate();
      return;
    }
    const onMove = (event: PointerEvent) => {
      if (paused.current || event.pointerType === "touch") return;
      [state.targetX, state.targetY] = pointerToOffset(event.clientX, event.clientY, window.innerWidth, window.innerHeight);
      invalidate();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion, invalidate, paused]);

  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);

  useEffect(() => {
    invalidate();
  }, [size.width, size.height, invalidate]);

  useFrame((_, delta) => {
    window.__sceneFrames = (window.__sceneFrames ?? 0) + 1;

    const nextDpr = governor.observe(delta * 1000);
    if (nextDpr !== null) {
      setDpr(nextDpr);
      window.__sceneDpr = nextDpr;
    }

    const dt = Math.min(delta, 1 / 30);
    const target = sceneScroll.get();
    smooth.current = reducedMotion ? target : damp(smooth.current, target, 5.2, dt);
    const scrollSettled = Math.abs(target - smooth.current) < 0.0005;
    if (scrollSettled) smooth.current = target;
    const value = smooth.current;

    const p = pointer.current;
    p.x = reducedMotion ? p.targetX : damp(p.x, p.targetX, 4, dt);
    p.y = reducedMotion ? p.targetY : damp(p.y, p.targetY, 4, dt);
    const pointerSettled = Math.abs(p.targetX - p.x) < 0.001 && Math.abs(p.targetY - p.y) < 0.001;
    if (pointerSettled) {
      p.x = p.targetX;
      p.y = p.targetY;
    }

    const { a, b, t } = segmentState(value, chapters.length);
    const from = poseFor(chapters[a], size.width);
    const to = poseFor(chapters[b], size.width);
    applyCamera(camera as THREE.PerspectiveCamera, from, to, t, p);
    applyWorld(shared, labels, desk.current, nodes.current, plates, lerpWorld(chapters[a].world, chapters[b].world, t), value, dark.current);

    if (!paused.current && !(scrollSettled && pointerSettled)) invalidate();
  });

  return (
    <group ref={desk}>
      {plates.map((plate, index) => (
        <group
          key={plate.id}
          ref={(node) => {
            nodes.current[index] = node;
          }}
          scale={plate.scale}
        >
          <mesh geometry={shared.plane} material={shared.glass} />
          <lineSegments geometry={shared.edges} material={plate.destaque ? shared.accent : shared.edge} />
          <mesh geometry={shared.plane} material={labels[index].material} position-z={0.002} />
        </group>
      ))}
    </group>
  );
}
