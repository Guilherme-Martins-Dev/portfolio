"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import { projects, technologies } from "@/content";
import { useReducedMotion } from "@/motion/use-reduced-motion";
import { chapters, MOBILE_BREAKPOINT, type CameraPose, type SceneChapter } from "./chapters/chapters";
import { createLoad, DIVE_CHAPTER, diveActive, diveLerpWorld, divePose, loadPending, loadProgress, stepLoad } from "./dive";
import { fadeState, INTRO_FADE_SECONDS, INTRO_MAX_WAIT_MS, INTRO_SECONDS, introState } from "./intro";
import { damp, frameDt, lerp, lerpVec3, lerpWorld, poseFor, segmentState } from "./progress";
import { isOpening, markLoaded } from "./loading-signal";
import { screenImage } from "./screen-texture";
import { projectFocus } from "./project-focus";
import { buttonRects, hitButton, projectScreenFor } from "./project-screen";
import { createQualityGovernor, DPR_STEPS } from "./quality";
import { screenFor } from "./screen-content";
import { sceneScroll } from "./scroll-store";
import { usePausa } from "./usePausa";
import { useScreenPointer } from "./useScreenPointer";
import { useScrollProgress } from "./useScrollProgress";
import { buildWorkspace, sceneTechnologies } from "./workspace-layout";
import { createWorkspaceWorld, type Palette } from "./workspace-world";

declare global {
  interface Window {
    /** Quadros desenhados pela cena; os testes e2e usam para provar que, parada, ela não desenha. */
    __sceneFrames?: number;
    /** DPR atual escolhido pelo governador de qualidade. */
    __sceneDpr?: number;
    /** Capítulo em que a câmera está agora (índice fracionário entre as seções visíveis). */
    __sceneChapter?: number;
    /** Posição Z da câmera; os testes conferem que a entrada só se aproxima. */
    __sceneCameraZ?: number;
    /** Projeto desenhado no monitor; `undefined` fora do mergulho. */
    __sceneProject?: string;
    /** Centro de cada botão da tela, em px da janela, com a cena parada. */
    __sceneButtons?: { x: number; y: number }[];
    /** Só nos testes: monta a cena mesmo sem placa de vídeo e não desiste dela. */
    __forceScene?: boolean;
  }
}

/** Cores dos tokens da marca (globals.css); no claro, o ciano é o de contraste (#007A8C). */
function readPalette(): Palette {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const dark = root.getAttribute("data-theme") === "dark";
  const token = (name: string, fallback: string) => new THREE.Color(css.getPropertyValue(name).trim() || fallback);
  return {
    dark,
    cyan: token(dark ? "--color-cyan-400" : "--color-cyan-700", dark ? "#00e5ff" : "#007a8c"),
    purple: token(dark ? "--color-purple-400" : "--color-purple-600", dark ? "#a66be0" : "#7b2cbf"),
    ink: dark ? new THREE.Color("#ffffff") : token("--color-navy-900", "#111c3d"),
    glass: new THREE.Color(dark ? "#122248" : "#eaf8fb"),
    glassOpacity: dark ? 0.38 : 0.55,
  };
}

/** Capítulos das seções presentes na página; fora da Home, a pose do Hero. */
const activeChapters = (ids: readonly string[]): readonly SceneChapter[] =>
  ids.length > 0 ? chapters.filter((chapter) => ids.includes(chapter.id)) : [chapters[0]];

/** Até esta distância de Projetos (em capítulos) os botões da tela respondem ao mouse. */
const POINTER_RANGE = 0.15;

/** Tempo para a cena aparecer ou sumir ao entrar e sair da Home. */
const FADE_SECONDS = 0.4;

// Mutações de objetos Three.js vindos de hooks ficam em funções fora do componente.
/** A cena inteira esmaece no CSS: mais barato que mexer na opacidade de cada material. */
function setPresence(canvas: HTMLCanvasElement, presence: number) {
  canvas.style.opacity = presence.toFixed(3);
}

function applyCamera(camera: THREE.PerspectiveCamera, from: CameraPose, to: CameraPose, t: number, dolly: number) {
  const [px, py, pz] = lerpVec3(from.position, to.position, t);
  const [tx, ty, tz] = lerpVec3(from.target, to.target, t);
  camera.position.set(px, py, pz + dolly);
  camera.fov = lerp(from.fov, to.fov, t);
  camera.updateProjectionMatrix();
  camera.lookAt(tx, ty, tz);
}

/**
 * Digital Workspace + Tech Ecosystem + Interactive Tech Interface (P06 revisada). O mundo 3D
 * vive em `workspace-world.ts`; aqui ficam só o ciclo de vida e o quadro. Câmera e estado do
 * mundo vêm do ledger de capítulos, interpolados pelo scroll. Só desenha quando algo muda
 * (`frameloop="demand"`): scroll, entrada das placas, cursor ou tema. Nada se mexe sozinho.
 */
export function WorkspaceScene({ onLost, route }: { onLost: () => void; route: string }) {
  const { camera, gl, scene, invalidate, size, viewport, setDpr } = useThree();
  const smooth = useRef(sceneScroll.get());
  /** Entrada: espera os modelos (`waiting`), depois corre o relógio inteiro (`full`) ou só o esmaecer (`fade`). */
  const intro = useRef<{ mode: "waiting" | "full" | "fade"; clock: number }>({ mode: "waiting", clock: 0 });
  const modelsReady = useRef(false);
  /** Presença da cena na página: 1 na Home, 0 fora dela (no celular, só no Hero). */
  const fade = useRef(0);
  // O quadro anterior assentou: o próximo vem depois de uma pausa.
  const idle = useRef(false);
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const governor = useMemo(() => createQualityGovernor(viewport.initialDpr), [viewport.initialDpr]);

  // Sistema OU botão "Reduzir efeitos": sem entrada animada, sem parallax, câmera salta.
  const reducedMotion = useReducedMotion();
  useScrollProgress(reducedMotion, route);
  // Aba escondida ou canvas fora da tela: a cena ignora scroll e cursor e não pede quadros.
  const paused = usePausa(gl.domElement, invalidate);

  const world = useMemo(() => createWorkspaceWorld(buildWorkspace(sceneTechnologies(technologies, projects))), []);
  useEffect(() => () => world.dispose(), [world]);
  useEffect(() => markLoaded("scene"), []);
  useEffect(() => world.attachEnvironment(gl, scene), [world, gl, scene]);
  useEffect(() => world.loadFaces(getComputedStyle(document.body).fontFamily || "sans-serif", invalidate), [world, invalidate]);
  // Telas: redesenhadas só quando muda o capítulo ou o idioma.
  const locale = route === "/en" || route.startsWith("/en/") ? "en" : "pt";
  const shown = useRef("");
  useEffect(() => {
    // A fonte do site pode chegar depois do primeiro desenho.
    void document.fonts?.ready.then(() => {
      shown.current = "";
      world.forgetProjects();
      invalidate();
    });
  }, [invalidate, world]);
  useEffect(() => invalidate(), [locale, invalidate]);
  // Modelos 3D: só fora do celular, depois da cena básica.
  const desktop = size.width >= MOBILE_BREAKPOINT;
  useEffect(() => {
    // A entrada só começa com a mesa pronta; modelo lento ou perdido não a segura além do teto.
    const begin = () => {
      modelsReady.current = true;
      markLoaded("models");
      invalidate();
    };
    const timer = window.setTimeout(begin, INTRO_MAX_WAIT_MS);
    const cancel = world.loadModels(
      desktop ? MOBILE_BREAKPOINT : 0,
      () => {
        markLoaded("model");
        invalidate();
      },
      begin,
    );
    return () => {
      window.clearTimeout(timer);
      cancel();
    };
  }, [world, desktop, invalidate]);
  useEffect(() => {
    world.setCompact(!desktop);
    invalidate();
  }, [world, desktop, invalidate]);

  // Tema: cores dos tokens. Reage à troca de tema sem recriar nada.
  useEffect(() => {
    const applyTheme = () => {
      world.setPalette(readPalette());
      invalidate();
    };
    applyTheme();
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => observer.disconnect();
  }, [world, invalidate]);

  // Mergulho em Projetos: o monitor mostra o projeto em foco e responde ao mouse.
  const dive = diveActive(size.width, reducedMotion);
  const load = useRef(createLoad());
  /** Projetos cujo carregamento já tocou nesta visita ao site. */
  const seen = useRef(new Set<string>());
  const drawnProject = useRef("");
  /** Último quadro desenhado da coluna (projeto e andamento), para não subir a textura à toa. */
  const drawnColumn = useRef("");
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const buttonAt = useCallback(
    (clientX: number, clientY: number) => {
      const links = projectFocus.get()?.links ?? [];
      const index = sceneScroll.chapters().indexOf(DIVE_CHAPTER);
      if (links.length === 0 || !sceneScroll.visible() || Math.abs(smooth.current - index) > POINTER_RANGE) return null;
      raycaster.setFromCamera(new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2), camera);
      const point = world.screenUv(raycaster);
      if (!point) return null;
      // Com a tela ainda no projeto anterior (rajada), os botões dela não valem: só a ficha do card em foco.
      if (load.current.shown !== projectFocus.get()?.slug) return 0;
      return hitButton(buttonRects(links.length), point.u, point.v) ?? 0;
    },
    [camera, raycaster, world],
  );
  const hovered = useScreenPointer({ buttonAt, active: dive, paused, invalidate });
  useEffect(
    () =>
      projectFocus.subscribe(() => {
        if (!paused.current && sceneScroll.visible()) invalidate();
      }),
    [invalidate, paused],
  );

  // Parallax leve do cursor, só com mouse e sem movimento reduzido.
  useEffect(() => {
    const target = pointer.current;
    if (reducedMotion || !window.matchMedia("(pointer: fine)").matches) {
      target.tx = 0;
      target.ty = 0;
      return;
    }
    const move = (event: PointerEvent) => {
      if (paused.current || !sceneScroll.visible()) return;
      target.tx = (event.clientX / window.innerWidth) * 2 - 1;
      target.ty = (event.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reducedMotion, invalidate, paused]);

  // O scroll pede um frame; sem scroll, nenhum frame.
  useEffect(
    () =>
      sceneScroll.subscribe(() => {
        // Escondida, a cena não acompanha a rolagem; o último pedido é o que a apaga.
        if (!paused.current && (sceneScroll.visible() || fade.current > 0)) invalidate();
      }),
    [invalidate, paused],
  );

  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);

  useEffect(() => invalidate(), [size.width, size.height, invalidate]);

  useFrame((_, delta) => {
    window.__sceneFrames = (window.__sceneFrames ?? 0) + 1;
    const dt = frameDt(delta, idle.current);

    // O intervalo desde a parada não é custo de quadro.
    const nextDpr = governor.observe(delta * 1000, idle.current);
    if (nextDpr === "give-up") {
      if (!window.__forceScene) onLost();
    } else if (nextDpr !== null) {
      setDpr(nextDpr);
      window.__sceneDpr = nextDpr;
      // No menor DPR, a próxima economia é a sombra real, antes de desistir da cena.
      if (nextDpr === DPR_STEPS.at(-1)) world.dropCastShadow();
    }

    // Fora da Home a cena se apaga e para de desenhar; na volta, já aparece na pose certa.
    const target = sceneScroll.get();
    const visible = sceneScroll.visible();
    if (fade.current === 0) smooth.current = target;
    const step = reducedMotion ? 1 : dt / FADE_SECONDS;
    fade.current = visible ? Math.min(1, fade.current + step) : Math.max(0, fade.current - step);
    if (fade.current === 0 && !visible) {
      setPresence(gl.domElement, 0);
      idle.current = true;
      return;
    }

    // Scroll suavizado (ou direto, com movimento reduzido).
    // Chegando em Projetos a câmera assenta mais depressa: depois de uma rolagem rápida ela ficava deslizando.
    const diving = dive && target === sceneScroll.chapters().indexOf(DIVE_CHAPTER);
    smooth.current = reducedMotion ? target : damp(smooth.current, target, diving ? 9 : 5.2, dt);
    let settled = Math.abs(target - smooth.current) < 0.0005;
    if (settled) smooth.current = target;
    if (fade.current !== (visible ? 1 : 0)) settled = false;

    // Entrada: enquanto espera, a cena é preparada invisível e não pede quadros.
    const entry = intro.current;
    if (entry.mode === "waiting") {
      smooth.current = target;
      if (modelsReady.current) {
        entry.mode = target > 0 || !visible ? "fade" : "full";
        // Atrás da abertura não há entrada: a mesa já nasce na pose que o desenho dela mostra.
        if (isOpening()) {
          entry.clock = 1;
          fade.current = visible ? 1 : 0;
        }
      } else settled = true;
    } else if (entry.clock < 1) {
      entry.clock = Math.min(1, entry.clock + dt / (entry.mode === "full" ? INTRO_SECONDS : INTRO_FADE_SECONDS));
    }
    if (reducedMotion && entry.mode !== "waiting") entry.clock = 1;
    if (entry.mode !== "waiting" && entry.clock < 1) settled = false;
    const enter = entry.mode === "fade" ? fadeState(entry.clock) : introState(entry.clock);

    if (entry.mode !== "waiting" && fade.current === 1) markLoaded("frame");

    const p = pointer.current;
    p.x = damp(p.x, p.tx, 4, dt);
    p.y = damp(p.y, p.ty, 4, dt);
    if (Math.abs(p.x - p.tx) + Math.abs(p.y - p.ty) > 0.001) settled = false;

    window.__sceneChapter = smooth.current;
    const active = activeChapters(sceneScroll.chapters());
    const { a, b, t } = segmentState(smooth.current, active.length);
    const pose = (chapter: SceneChapter) =>
      dive && chapter.id === DIVE_CHAPTER ? divePose(size.width, size.height) : poseFor(chapter, size.width, size.height);
    applyCamera(camera as THREE.PerspectiveCamera, pose(active[a]), pose(active[b]), t, enter.dolly);
    window.__sceneCameraZ = camera.position.z;
    const { id } = active[t < 0.5 ? a : b];
    const focus = dive && id === DIVE_CHAPTER ? projectFocus.get() : null;
    const font = () => getComputedStyle(document.body).fontFamily || "sans-serif";
    const key = `${locale}:${id}:${focus ? "mergulho" : ""}`;
    if (key !== shown.current) {
      shown.current = key;
      world.showScreens(screenFor(id, locale), font());
      load.current = createLoad();
      drawnProject.current = "";
      drawnColumn.current = "";
    }
    if (focus) {
      const now = performance.now();
      const swapped = stepLoad(load.current, focus.slug, now, seen.current);
      const current = load.current.shown;
      // Botão aceso ou link novo redesenham o mesmo projeto na hora, sem carregamento.
      const links = current === focus.slug ? focus.links : null;
      const project = projectScreenFor(current, locale);
      const progress = loadProgress(load.current, now);
      // A captura entra quando o carregamento termina (na revisita, já de início).
      const loaded = project?.image ? screenImage(project.image, invalidate) : null;
      const image = load.current.kind !== "motif" || progress >= 1 ? loaded : null;
      const look = links ? `${current}:${locale}:${hovered.current}:${!!image}:${JSON.stringify(links)}` : drawnProject.current;
      if (project && links && (swapped || look !== drawnProject.current)) {
        drawnProject.current = look;
        world.showProject(look, project, links, hovered.current, font(), image);
      }
      if (project) {
        const t = progress;
        const fading = load.current.kind === "fade";
        // Marcado aqui também: saindo de Projetos, a troca é recriada sem passar por `stepLoad`.
        if (load.current.kind === "motif" && t >= 1) seen.current.add(current);
        const frame = `${current}:${locale}:${load.current.start}:${t}`;
        if (image) {
          world.hideColumn();
          drawnColumn.current = "";
        } else if (frame !== drawnColumn.current) {
          drawnColumn.current = frame;
          // Na revisita o desenho já vem completo e só aparece.
          world.showColumn({ slug: current, flow: project.flow, fontFamily: font(), alpha: fading ? t : 1 }, fading ? 1 : t);
        }
      }
      if (loadPending(load.current, now)) settled = false;
    }
    window.__sceneProject = focus ? load.current.shown : undefined;
    const state = dive ? diveLerpWorld(active[a], active[b], t) : lerpWorld(active[a].world, active[b].world, t);
    setPresence(gl.domElement, state.presence * fade.current * enter.opacity);
    world.update({
      ...state,
      intro: enter,
      pointerX: p.x,
      pointerY: p.y,
    });

    window.__sceneButtons =
      settled && focus
        ? world.buttonPoints(focus.links.length, camera).map(({ x, y }) => ({ x: x * size.width, y: y * size.height }))
        : undefined;

    idle.current = settled || paused.current;
    if (!settled && !paused.current) invalidate();
  });

  return <primitive object={world.root} />;
}
