import type { LoadStage } from "@/scene/loading-signal";

/** O traço nunca se completa antes disto: com tudo em cache ele ainda é visto. */
export const DRAW_MIN_MS = 900;
/** A partir daqui o desenho termina mesmo sem a cena, para caber no teto. */
export const DRAW_FORCE_MS = 2800;
/** Tela do monitor acesa, com o nome, antes de dissolver. */
export const POWER_MS = 450;
/** Duração da dissolução (a mesma do CSS de `.opening`). */
export const LEAVE_MS = 550;
/** O traço não salta: um desenho inteiro leva ao menos isto. */
const FULL_STROKE_MS = 700;

/** Quanto do carregamento real já aconteceu, de 0 a 1. */
export function loadedFraction(stages: readonly LoadStage[], fonts: boolean): number {
  if (stages.includes("frame") || stages.includes("failed")) return 1;
  const models = stages.includes("models") ? 3 : Math.min(3, stages.filter((stage) => stage === "model").length);
  return 0.1 + (fonts ? 0.1 : 0) + (stages.includes("scene") ? 0.35 : 0) + models * 0.12;
}

/** Próximo valor do traço: segue o carregamento, com o ritmo mínimo e o prazo. Nunca volta. */
export function nextDrawn(drawn: number, loaded: number, elapsed: number, dt: number): number {
  const target = elapsed >= DRAW_FORCE_MS ? 1 : loaded;
  const goal = Math.min(target, elapsed / DRAW_MIN_MS);
  const step = dt / (elapsed >= DRAW_FORCE_MS ? FULL_STROKE_MS / 3 : FULL_STROKE_MS);
  return Math.max(drawn, Math.min(goal, drawn + step));
}
