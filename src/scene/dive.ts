import type { CameraPose, SceneChapter, Vec3, WorldState } from "./chapters/chapters";
import { clamp01, lerp, lerpWorld } from "./progress";
import { MONITOR, ROOT_TILT } from "./workspace-layout";

/**
 * Mergulho em Projetos: a câmera entra no monitor, que mostra o projeto em foco. Aqui ficam as
 * contas, sem Three.js: quando vale, a pose, o mundo e a troca de projeto na tela.
 */
export const DIVE_CHAPTER = "projects";
/** Mesma largura da variante `dive` do CSS (globals.css). */
export const DIVE_BREAKPOINT = 1024;

export const diveActive = (width: number, reducedMotion: boolean) => width >= DIVE_BREAKPOINT && !reducedMotion;

/** Índice do centro mais próximo de `y`; -1 se não houver nenhum. */
export const nearestIndex = (centers: readonly number[], y: number) =>
  centers.reduce((best, center, index) => (best === -1 || Math.abs(center - y) < Math.abs(centers[best] - y) ? index : best), -1);

/**
 * Altura da página que está sendo lida: anda do primeiro ao último card enquanto a câmera está parada em
 * Projetos (de `stop` a `leave`). Com cards juntos, o meio da janela pularia os das pontas.
 */
export const readingLine = (first: number, last: number, stop: number, leave: number, scrollY: number) =>
  lerp(first, last, leave > stop ? clamp01((scrollY - stop) / (leave - stop)) : 0);

const FOV = 40;
/** Fração da largura da janela que o monitor ocupa, e quanto o centro dele fica à direita do meio. */
const MONITOR_SHARE = 0.44;
const MONITOR_OFFSET = 0.215;
/** Em janela muito larga e baixa, quem limita é a altura. */
const MAX_HEIGHT_SHARE = 0.72;

const tilt = ([x, y, z]: Vec3): Vec3 => [
  x,
  y * Math.cos(ROOT_TILT) - z * Math.sin(ROOT_TILT),
  y * Math.sin(ROOT_TILT) + z * Math.cos(ROOT_TILT),
];
const add = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Câmera de frente para o monitor, com ele na metade direita, em qualquer proporção de janela. */
export function divePose(width: number, height: number): CameraPose {
  const aspect = width / height;
  const center = tilt(MONITOR.position);
  const normal = tilt([Math.sin(MONITOR.yaw), 0, Math.cos(MONITOR.yaw)]);
  const right = tilt([Math.cos(MONITOR.yaw), 0, -Math.sin(MONITOR.yaw)]);
  const visibleWidth = Math.max(MONITOR.width / MONITOR_SHARE, (MONITOR.height * aspect) / MAX_HEIGHT_SHARE);
  const distance = visibleWidth / (2 * Math.tan((FOV * Math.PI) / 360) * aspect);
  const target = add(center, right, -MONITOR_OFFSET * visibleWidth);
  return { position: add(target, normal, distance), target, fov: FOV };
}

/** O notebook fecha e some: aberto ou fechado, ele ficaria gigante atrás dos cards. */
const DIVE_WORLD: Partial<WorldState> = { presence: 1, turn: 0, spread: 1, glow: 0.9, lid: 0, focus: 1 };

const diveWorld = (chapter: SceneChapter): WorldState =>
  chapter.id === DIVE_CHAPTER ? { ...chapter.world, ...DIVE_WORLD } : chapter.world;

/**
 * Mundo entre dois capítulos vizinhos, com o mergulho. A tampa sai da frente antes de a câmera chegar
 * ao monitor e só volta a abrir depois que ela se afastou.
 */
export function diveLerpWorld(a: SceneChapter, b: SceneChapter, t: number): WorldState {
  const from = diveWorld(a);
  const to = diveWorld(b);
  const world = lerpWorld(from, to, t);
  if (b.id === DIVE_CHAPTER) world.lid = lerp(from.lid, to.lid, clamp01(t / 0.6));
  else if (a.id === DIVE_CHAPTER) world.lid = lerp(from.lid, to.lid, clamp01((t - 0.4) / 0.6));
  return world;
}

/** Quanto do notebook ainda aparece: some enquanto a tampa fecha, antes de virar uma placa atrás do card. */
export const notebookPresence = (focus: number) => 1 - clamp01((focus - 0.25) / 0.25);

/** Motivo de carregamento, na primeira visita ao projeto; revisita só esmaece a coluna. */
export const MOTIF_MS = 700;
export const REVISIT_MS = 180;
/** Trocas mais próximas que isto são rajada: a tela fica no último projeto completo. */
export const BURST_MS = 200;
/** Parada este tempo no mesmo card, a rajada acabou e ele entra. */
export const SETTLE_MS = 150;

/**
 * Troca de projeto na tela. O texto do projeto entra completo no quadro da troca; só a coluna da direita
 * (motivo, fluxo) se anima. Os tempos vêm do relógio, não da soma dos quadros: com a cena sob demanda,
 * o intervalo depois de uma pausa não conta como `dt`.
 */
export type ScreenLoad = {
  /** O projeto do card em foco e o que está desenhado na tela. */
  wanted: string;
  shown: string;
  changedAt: number;
  start: number;
  kind: "motif" | "fade" | "still";
};

export const createLoad = (): ScreenLoad => ({ wanted: "", shown: "", changedAt: -Infinity, start: 0, kind: "still" });

const duration = ({ kind }: ScreenLoad) => (kind === "motif" ? MOTIF_MS : kind === "fade" ? REVISIT_MS : 0);

/** Andamento da coluna, de 0 a 1. */
export const loadProgress = (load: ScreenLoad, now: number) =>
  load.kind === "still" ? 1 : clamp01((now - load.start) / duration(load));

/**
 * Avança a troca e devolve `true` quando é hora de desenhar `wanted` (que passa a ser `shown`). `seen`
 * guarda os projetos cujo motivo terminou; interrompido no meio, ele toca de novo na próxima visita.
 */
export function stepLoad(load: ScreenLoad, wanted: string, now: number, seen: Set<string>): boolean {
  if (load.kind === "motif" && loadProgress(load, now) >= 1) seen.add(load.shown);
  let commit = false;
  if (wanted !== load.wanted) {
    commit = load.shown === "" || now - load.changedAt >= BURST_MS;
    load.wanted = wanted;
    load.changedAt = now;
    // Rajada: o motivo que estava tocando para no desenho final.
    if (!commit) load.kind = "still";
  } else commit = wanted !== load.shown && now - load.changedAt >= SETTLE_MS;
  if (!commit || wanted === load.shown) return false;
  load.shown = wanted;
  load.start = now;
  load.kind = seen.has(wanted) ? "fade" : "motif";
  return true;
}

/** Há o que animar ou esperar: a cena precisa de mais um quadro. */
export const loadPending = (load: ScreenLoad, now: number) => load.wanted !== load.shown || loadProgress(load, now) < 1;
