/**
 * Marcos reais do carregamento da cena, para a tela de abertura acompanhar. Sem Three.js: quem lê
 * está no pacote inicial.
 */
export type LoadStage = "scene" | "model" | "models" | "frame" | "failed";

const reached: LoadStage[] = [];

export function markLoaded(stage: LoadStage) {
  // "model" se repete (um por arquivo); os outros marcos valem uma vez.
  if (stage !== "model" && reached.includes(stage)) return;
  reached.push(stage);
}

export const loadedStages = (): readonly LoadStage[] => reached;

/** A abertura ainda cobre a página (atributo posto pelo script do <head>). */
export const isOpening = () => document.documentElement.hasAttribute("data-opening");
