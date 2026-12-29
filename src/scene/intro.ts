import { clamp01, smootherstep } from "./progress";

/**
 * Entrada da mesa: um relógio linear de 0 a 1 e as fases que saem dele. A mesa emerge do escuro, a
 * câmera se aproxima, a tampa abre, as telas acendem e as placas saem de trás delas. Puro e sem
 * Three.js.
 */
export const INTRO_SECONDS = 1.4;
/** Quem chega fora do Hero (ou rola antes de a mesa aparecer) vê só o esmaecer. */
export const INTRO_FADE_SECONDS = 0.3;
/** Espera máxima pelos modelos; passou disso, a entrada começa com o que há. */
export const INTRO_MAX_WAIT_MS = 1200;

/** Recuo inicial da câmera, em unidades da cena. */
const DOLLY = 1.4;
/** Intervalo entre uma placa e a seguinte: 40 ms, ou menos quando são muitas. */
const TILE_GAP = 0.04 / INTRO_SECONDS;
const TILES_START = 0.6;

export type IntroState = {
  /** Opacidade do canvas. */
  opacity: number;
  /** Quanto a câmera ainda está recuada em Z. */
  dolly: number;
  /** Fração da abertura da tampa. */
  lid: number;
  /** Fração da intensidade das telas e da luminária. */
  power: number;
  /** Fração do caminho da placa `index` (de `count`) até o lugar dela. */
  tile: (index: number, count: number) => number;
};

const phase = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeOutQuint = (t: number) => 1 - (1 - t) ** 5;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

const settledTile = () => 1;

/** Fora da entrada completa: tudo no lugar, só a opacidade muda. */
export const fadeState = (t: number): IntroState => ({ opacity: smootherstep(clamp01(t)), dolly: 0, lid: 1, power: 1, tile: settledTile });

export function introState(t: number): IntroState {
  if (t >= 1) return fadeState(1);
  return {
    opacity: easeOutCubic(phase(t, 0, 0.45)),
    dolly: DOLLY * (1 - easeOutQuint(phase(t, 0, 1))),
    lid: easeInOutCubic(phase(t, 0.15, 0.75)),
    power: easeOutCubic(phase(t, 0.55, 0.85)),
    tile: (index, count) => {
      const gap = Math.min(TILE_GAP, 0.2 / Math.max(1, count - 1));
      const length = 1 - TILES_START - gap * (count - 1);
      const start = TILES_START + gap * index;
      return easeOutCubic(phase(t, start, start + length));
    },
  };
}
